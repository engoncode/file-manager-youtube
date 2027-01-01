import os
import io
import tempfile
import unittest
import zipfile
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import app as backend


class MediaVaultTest(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.old_root, self.old_state = backend.ROOT_MEDIA_DIR, backend.STATE_DIR
        backend.ROOT_MEDIA_DIR = Path(self.temp.name).resolve()
        backend.STATE_DIR = backend.ROOT_MEDIA_DIR / ".media-vault"
        self.root = backend.ROOT_MEDIA_DIR
        self.client = backend.app.test_client()
        (self.root / "album").mkdir()
        (self.root / "album" / "song.mp3").write_bytes(b"audio")
        (self.root / "album" / "photo.JPG").write_bytes(b"image")
        (self.root / "video.mp4").write_bytes(b"video")

    def tearDown(self):
        backend.ROOT_MEDIA_DIR, backend.STATE_DIR = self.old_root, self.old_state
        self.temp.cleanup()

    def test_storage_reports_media_filesystem_usage(self):
        usage = SimpleNamespace(total=10000, used=6200, free=3600)
        with patch.object(backend.shutil, "disk_usage", return_value=usage) as disk_usage:
            response = self.client.get("/api/storage")
        disk_usage.assert_called_once_with(self.root)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json(), {"total": 10000, "used": 6200, "free": 3600})

    def test_storage_reports_disk_errors(self):
        with patch.object(backend.shutil, "disk_usage", side_effect=OSError("unavailable")):
            with self.assertLogs(backend.app.logger, level="ERROR"):
                response = self.client.get("/api/storage")
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.get_json(), {"error": "Could not read storage usage."})

    def test_recursive_media_and_image_stream(self):
        music = self.client.get("/api/files?type=audio").get_json()
        self.assertEqual([item["path"] for item in music], ["album/song.mp3"])
        videos = self.client.get("/api/files?type=video").get_json()
        self.assertEqual([item["path"] for item in videos], ["video.mp4"])
        files = self.client.get("/api/files?path=album").get_json()
        self.assertEqual(next(item for item in files if item["name"] == "photo.JPG")["type"], "image")
        response = self.client.get("/api/stream?path=album/photo.JPG")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data, b"image")
        response.close()
        response = self.client.get("/api/stream?path=album/song.mp3", headers={"Range": "bytes=0-1"})
        self.assertEqual(response.status_code, 206)
        self.assertEqual(response.data, b"au")
        response.close()

    def test_folder_music_count_includes_only_direct_regular_audio_files(self):
        album = self.root / "album"
        (album / "other.WAV").write_bytes(b"audio")
        (album / "nested").mkdir()
        (album / "nested" / "hidden.mp3").write_bytes(b"audio")
        (album / "fake.mp3").mkdir()
        os.symlink(album / "song.mp3", album / "link.mp3")
        (self.root / "empty").mkdir()
        items = self.client.get("/api/files").get_json()
        self.assertEqual(next(item for item in items if item["name"] == "album")["music_count"], 2)
        self.assertEqual(next(item for item in items if item["name"] == "empty")["music_count"], 0)
        self.client.put("/api/favorites", json={"path": "album", "favorite": True})
        self.assertEqual(self.client.get("/api/favorites").get_json()[0]["music_count"], 2)
        (album / "song.mp3").unlink()
        self.assertEqual(self.client.get("/api/favorites").get_json()[0]["music_count"], 1)

    def test_folder_music_count_reports_unavailable_without_hiding_other_items(self):
        scandir = os.scandir

        def guarded_scandir(path):
            if Path(path) == self.root / "album":
                raise PermissionError("denied")
            return scandir(path)

        with patch.object(backend.os, "scandir", side_effect=guarded_scandir):
            with self.assertLogs(backend.app.logger, level="WARNING"):
                response = self.client.get("/api/files")
        self.assertEqual(response.status_code, 200)
        items = response.get_json()
        self.assertIsNone(next(item for item in items if item["name"] == "album")["music_count"])
        self.assertIn("video.mp4", [item["name"] for item in items])

    def test_txt_stream_and_restricted_other_files(self):
        (self.root / "album" / "notes.TXT").write_text("Halo\nDunia ☀", encoding="utf-8")
        (self.root / "album" / "other.html").write_text("<script>bad</script>", encoding="utf-8")
        response = self.client.get("/api/stream?path=album/notes.TXT")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data.decode("utf-8"), "Halo\nDunia ☀")
        self.assertEqual(response.mimetype, "text/plain")
        self.assertEqual(response.headers["X-Content-Type-Options"], "nosniff")
        response.close()
        self.assertEqual(self.client.get("/api/stream?path=album/other.html").status_code, 400)
        self.assertEqual(self.client.get("/api/stream?path=../notes.txt").status_code, 403)
        self.assertEqual(self.client.get("/api/stream?path=album/missing.txt").status_code, 404)

    def test_move_folder_preserves_nested_favorites_and_rejects_conflicts(self):
        (self.root / "destination").mkdir()
        self.client.put("/api/favorites", json={"path": "album/song.mp3", "favorite": True})
        response = self.client.post("/api/move", json={"path": "album", "destination": "destination"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.get_json()["path"], "destination/album")
        self.assertEqual(self.client.get("/api/favorites").get_json()[0]["path"], "destination/album/song.mp3")
        (self.root / "album").mkdir()
        self.assertEqual(self.client.post("/api/move", json={"path": "album", "destination": "destination"}).status_code, 409)
        self.assertTrue((self.root / "album").is_dir())
        self.assertEqual(self.client.post("/api/move", json={"path": "destination", "destination": "destination/album"}).status_code, 400)
        self.assertEqual(self.client.post("/api/move", json={"path": "album", "destination": "../outside"}).status_code, 403)
        self.assertEqual(self.client.post("/api/move", json={"path": ".media-vault", "destination": ""}).status_code, 403)
        self.assertEqual(self.client.post("/api/move", json={"path": "", "destination": ""}).status_code, 400)
        self.assertEqual(self.client.post("/api/move", json=["invalid"]).status_code, 400)

    def test_download_zip_preserves_paths_and_deduplicates_nested_selection(self):
        (self.root / "album" / "empty").mkdir()
        response = self.client.post("/api/download", json={"paths": ["album", "album/song.mp3", "video.mp4"]})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.mimetype, "application/zip")
        self.assertIn("attachment", response.headers["Content-Disposition"])
        with zipfile.ZipFile(io.BytesIO(response.data)) as archive:
            self.assertEqual(archive.namelist().count("album/song.mp3"), 1)
            self.assertEqual(archive.read("album/song.mp3"), b"audio")
            self.assertEqual(archive.read("video.mp4"), b"video")
            self.assertIn("album/empty/", archive.namelist())
        response.close()
        self.assertEqual(self.client.post("/api/download", json={"paths": ["../outside"]}).status_code, 403)
        self.assertEqual(self.client.post("/api/download", json={"paths": [".media-vault"]}).status_code, 403)
        self.assertEqual(self.client.post("/api/download", json={"paths": ["missing"]}).status_code, 404)
        self.assertEqual(self.client.post("/api/download", json={"paths": []}).status_code, 400)
        self.assertEqual(self.client.post("/api/download", json=["invalid"]).status_code, 400)

    def test_download_rejects_nested_symlinks(self):
        os.symlink(self.root / "video.mp4", self.root / "album" / "link.mp4")
        response = self.client.post("/api/download", json={"paths": ["album"]})
        self.assertEqual(response.status_code, 400)
        self.assertIn("symbolic links", response.get_json()["error"])

    def test_folder_rename_trash_and_restore_preserve_favorites(self):
        self.assertEqual(self.client.put("/api/favorites", json={"path": "album/song.mp3", "favorite": True}).status_code, 200)
        self.assertEqual(self.client.patch("/api/rename", json={"old_path": "album", "new_name": "renamed"}).status_code, 200)
        self.assertEqual(self.client.get("/api/favorites").get_json()[0]["path"], "renamed/song.mp3")
        self.assertEqual(self.client.post("/api/trash", json={"path": "renamed"}).status_code, 200)
        self.assertFalse((self.root / "renamed").exists())
        self.assertEqual(self.client.get("/api/favorites").get_json(), [])
        trash = self.client.get("/api/trash").get_json()
        self.assertEqual(trash[0]["path"], "renamed")
        self.assertEqual(self.client.post(f"/api/trash/{trash[0]['id']}/restore").status_code, 200)
        self.assertTrue((self.root / "renamed" / "song.mp3").exists())
        self.assertEqual(self.client.get("/api/favorites").get_json()[0]["path"], "renamed/song.mp3")

    def test_restore_conflict_keeps_trashed_data(self):
        self.client.delete("/api/files?path=video.mp4")
        item = self.client.get("/api/trash").get_json()[0]
        (self.root / "video.mp4").write_bytes(b"replacement")
        self.assertEqual(self.client.post(f"/api/trash/{item['id']}/restore").status_code, 409)
        self.assertEqual((self.root / "video.mp4").read_bytes(), b"replacement")
        self.assertEqual(len(self.client.get("/api/trash").get_json()), 1)

    def test_multiple_items_with_same_original_path_are_kept(self):
        self.client.post("/api/trash", json={"path": "video.mp4"})
        (self.root / "video.mp4").write_bytes(b"second video")
        self.client.post("/api/trash", json={"path": "video.mp4"})
        items = self.client.get("/api/trash").get_json()
        self.assertEqual(len(items), 2)
        self.assertNotEqual(items[0]["id"], items[1]["id"])
        self.assertEqual(self.client.post(f"/api/trash/{items[0]['id']}/restore").status_code, 200)
        self.assertEqual(self.client.post(f"/api/trash/{items[1]['id']}/restore").status_code, 409)

    def test_permanent_delete_removes_only_selected_item_and_favorites(self):
        self.client.put("/api/favorites", json={"path": "album/song.mp3", "favorite": True})
        self.client.post("/api/trash", json={"path": "album"})
        self.client.post("/api/trash", json={"path": "video.mp4"})
        items = self.client.get("/api/trash").get_json()
        folder = next(item for item in items if item["path"] == "album")
        video = next(item for item in items if item["path"] == "video.mp4")
        target = backend.STATE_DIR / "trash" / folder["id"]
        self.assertEqual(self.client.delete(f"/api/trash/{folder['id']}").status_code, 200)
        self.assertFalse(target.exists())
        self.assertEqual([item["id"] for item in self.client.get("/api/trash").get_json()], [video["id"]])
        self.assertEqual(self.client.post(f"/api/trash/{folder['id']}/restore").status_code, 404)
        with backend.open_store() as store:
            self.assertEqual(store.execute("SELECT COUNT(*) FROM trash_favorites WHERE trash_id = ?", (folder["id"],)).fetchone()[0], 0)
        self.assertEqual(self.client.delete(f"/api/trash/{folder['id']}").status_code, 404)

    def test_permanent_delete_file_and_invalid_id(self):
        self.client.post("/api/trash", json={"path": "video.mp4"})
        item = self.client.get("/api/trash").get_json()[0]
        self.assertEqual(self.client.delete("/api/trash/not-an-id").status_code, 404)
        self.assertEqual(self.client.delete(f"/api/trash/{item['id']}").status_code, 200)
        self.assertFalse((backend.STATE_DIR / "trash" / item["id"]).exists())
        self.assertEqual(self.client.get("/api/trash").get_json(), [])

    def test_permanent_delete_failure_keeps_trash_record(self):
        self.client.post("/api/trash", json={"path": "album"})
        item = self.client.get("/api/trash").get_json()[0]
        with patch.object(backend.shutil, "rmtree", side_effect=PermissionError("denied")):
            response = self.client.delete(f"/api/trash/{item['id']}")
        self.assertEqual(response.status_code, 500)
        self.assertIn("may already have been deleted", response.get_json()["error"])
        self.assertEqual(self.client.get("/api/trash").get_json()[0]["id"], item["id"])
        self.assertTrue((backend.STATE_DIR / "trash" / item["id"] / "song.mp3").exists())

    def test_internal_directory_and_symlink_are_not_exposed(self):
        self.client.get("/api/files")
        self.assertNotIn(".media-vault", [item["name"] for item in self.client.get("/api/files").get_json()])
        self.assertEqual(self.client.get("/api/files?path=.media-vault").status_code, 403)
        self.assertEqual(self.client.get("/api/stream?path=.media-vault/vault.sqlite3").status_code, 403)
        self.assertEqual(self.client.post("/api/folders", json={"parent_path": "", "name": ".media-vault"}).status_code, 400)
        os.symlink(self.root / ".media-vault", self.root / "alias")
        self.assertEqual(self.client.get("/api/files?path=alias").status_code, 403)
        self.assertNotIn("alias", [item["name"] for item in self.client.get("/api/files").get_json()])


if __name__ == "__main__":
    unittest.main()
