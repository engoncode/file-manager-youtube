import os
import shutil
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_file
from flask_cors import CORS
from werkzeug.utils import secure_filename

load_dotenv()

ROOT_MEDIA_DIR = Path(os.getenv("ROOT_MEDIA_DIR", "./storage")).expanduser().resolve()
ROOT_MEDIA_DIR.mkdir(parents=True, exist_ok=True)

AUDIO_EXTENSIONS = {".mp3", ".wav", ".flac", ".ogg", ".m4a"}
VIDEO_EXTENSIONS = {".mp4", ".webm", ".mkv", ".mov"}
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp"}
STATE_DIR = ROOT_MEDIA_DIR / ".media-vault"
ALLOWED_ORIGINS = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")

app = Flask(__name__)
CORS(app, origins=[origin.strip() for origin in ALLOWED_ORIGINS if origin.strip()])


def api_error(message, status):
    return jsonify({"error": message}), status


@app.errorhandler(404)
def not_found(_error):
    return api_error("Resource not found.", 404)


@app.errorhandler(500)
def internal_error(error):
    app.logger.exception("Unhandled server error: %s", error)
    return api_error("Internal server error.", 500)


def safe_resolve_path(relative_path):
    if relative_path is None:
        relative_path = ""
    relative_path = str(relative_path).replace("\\", "/")
    candidate = (ROOT_MEDIA_DIR / relative_path).resolve()
    try:
        candidate.relative_to(ROOT_MEDIA_DIR)
    except ValueError:
        raise PermissionError("Path is outside the configured media directory.")
    if candidate == STATE_DIR or STATE_DIR in candidate.parents:
        raise PermissionError("The application data directory is private.")
    return candidate


@contextmanager
def open_store():
    if STATE_DIR.is_symlink() or (STATE_DIR / "trash").is_symlink() or (STATE_DIR / "vault.sqlite3").is_symlink():
        raise OSError("Application data directories cannot be symbolic links.")
    STATE_DIR.mkdir(exist_ok=True)
    (STATE_DIR / "trash").mkdir(exist_ok=True)
    connection = sqlite3.connect(STATE_DIR / "vault.sqlite3", timeout=30)
    try:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS favorites (path TEXT PRIMARY KEY);
            CREATE TABLE IF NOT EXISTS trash (id TEXT PRIMARY KEY, path TEXT NOT NULL, deleted_at TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS trash_favorites (trash_id TEXT NOT NULL, path TEXT NOT NULL);
        """)
        with connection:
            yield connection
    finally:
        connection.close()


def serialize_item(entry):
    stat = entry.stat()
    return {
        "name": entry.name,
        "path": relative_path(entry),
        "type": item_type(entry),
        "size": stat.st_size if entry.is_file() else 0,
        "modified_at": datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
    }


def update_favorite_paths(connection, old_path, new_path):
    rows = connection.execute(
        "SELECT path FROM favorites WHERE path = ? OR substr(path, 1, ?) = ?",
        (old_path, len(old_path) + 1, old_path + "/"),
    ).fetchall()
    for (path,) in rows:
        connection.execute("DELETE FROM favorites WHERE path = ?", (path,))
        connection.execute("INSERT INTO favorites (path) VALUES (?)", (new_path + path[len(old_path):],))


def valid_name(name):
    if not isinstance(name, str):
        return False
    name = name.strip()
    return bool(name) and name not in {".", ".."} and "/" not in name and "\\" not in name


def item_type(path):
    if path.is_dir():
        return "folder"
    suffix = path.suffix.lower()
    if suffix in AUDIO_EXTENSIONS:
        return "audio"
    if suffix in VIDEO_EXTENSIONS:
        return "video"
    if suffix in IMAGE_EXTENSIONS:
        return "image"
    return "other"


def relative_path(path):
    return path.relative_to(ROOT_MEDIA_DIR).as_posix()


@app.get("/api/storage")
def storage_usage():
    try:
        usage = shutil.disk_usage(ROOT_MEDIA_DIR)
        return jsonify({"total": usage.total, "used": usage.used, "free": usage.free})
    except OSError:
        app.logger.exception("Could not read disk usage")
        return api_error("Could not read storage usage.", 500)


@app.get("/api/files")
def list_files():
    relative = request.args.get("path", "")
    search = request.args.get("search", "").strip().lower()
    try:
        directory = safe_resolve_path(relative)
    except PermissionError as error:
        return api_error(str(error), 403)
    if not directory.exists():
        return api_error("Directory not found.", 404)
    if not directory.is_dir():
        return api_error("Requested path is not a directory.", 400)

    try:
        items = []
        media_type = request.args.get("type")
        if media_type and media_type not in {"audio", "video"}:
            return api_error("Invalid media type.", 400)
        if media_type:
            def walk_error(error):
                raise error
            entries = []
            for root, dirs, files in os.walk(ROOT_MEDIA_DIR, followlinks=False, onerror=walk_error):
                dirs[:] = [name for name in dirs if not (Path(root) / name).is_symlink() and (Path(root) / name) != STATE_DIR]
                entries.extend(Path(root) / name for name in files)
        else:
            entries = directory.iterdir()
        for entry in entries:
            if entry == STATE_DIR or entry.is_symlink():
                continue
            if media_type and item_type(entry) != media_type:
                continue
            if search and search not in entry.name.lower():
                continue
            items.append(serialize_item(entry))
        with open_store() as store:
            favorites = {row[0] for row in store.execute("SELECT path FROM favorites")}
        for item in items:
            item["favorite"] = item["path"] in favorites
        items.sort(key=lambda item: (item["type"] != "folder", item["name"].lower()))
        return jsonify(items)
    except (OSError, sqlite3.Error) as error:
        app.logger.exception("Could not list directory")
        return api_error(str(error), 500)


@app.post("/api/folders")
def create_folder():
    body = request.get_json(silent=True) or {}
    parent_path = body.get("parent_path", "")
    name = body.get("name")
    if not valid_name(name):
        return api_error("Folder name is invalid.", 400)
    name = name.strip()

    try:
        parent = safe_resolve_path(parent_path)
    except PermissionError as error:
        return api_error(str(error), 403)
    if not parent.exists():
        return api_error("Parent directory not found.", 404)
    if not parent.is_dir():
        return api_error("Parent path is not a directory.", 400)

    destination = parent / name
    if destination == STATE_DIR:
        return api_error("This name is reserved.", 400)
    if destination.exists():
        return api_error("An item with this name already exists.", 409)
    try:
        destination.mkdir()
    except OSError as error:
        app.logger.exception("Could not create folder")
        return api_error(str(error), 500)
    return jsonify({
        "name": destination.name,
        "path": relative_path(destination),
        "type": "folder",
    }), 201


@app.patch("/api/rename")
def rename_item():
    body = request.get_json(silent=True) or {}
    old_path = body.get("old_path")
    new_name = body.get("new_name")
    if not valid_name(new_name):
        return api_error("New name is invalid.", 400)
    new_name = new_name.strip()

    try:
        source = safe_resolve_path(old_path)
    except PermissionError as error:
        return api_error(str(error), 403)
    if source == ROOT_MEDIA_DIR:
        return api_error("The media root cannot be renamed.", 403)
    if not source.exists():
        return api_error("Item not found.", 404)

    if source.is_file():
        old_suffix = source.suffix
        new_suffix = Path(new_name).suffix
        if old_suffix and not new_suffix:
            new_name += old_suffix

    destination = source.parent / new_name
    if destination == STATE_DIR:
        return api_error("This name is reserved.", 400)
    if destination.exists():
        return api_error("An item with this name already exists.", 409)
    try:
        with open_store() as store:
            store.execute("BEGIN IMMEDIATE")
            update_favorite_paths(store, relative_path(source), relative_path(destination))
            os.rename(source, destination)
            try:
                store.commit()
            except Exception:
                os.rename(destination, source)
                raise
    except (OSError, sqlite3.Error) as error:
        app.logger.exception("Could not rename item")
        return api_error(str(error), 500)
    return jsonify({
        "name": destination.name,
        "path": relative_path(destination),
        "type": item_type(destination),
    })


@app.post("/api/upload")
def upload_file():
    uploaded = request.files.get("file")
    if uploaded is None or not uploaded.filename:
        return api_error("No file was uploaded.", 400)
    target_path = request.form.get("path", "")
    try:
        destination_dir = safe_resolve_path(target_path)
    except PermissionError as error:
        return api_error(str(error), 403)
    if not destination_dir.exists():
        return api_error("Destination directory not found.", 404)
    if not destination_dir.is_dir():
        return api_error("Destination path is not a directory.", 400)

    filename = secure_filename(uploaded.filename)
    if not filename:
        return api_error("Uploaded filename is invalid.", 400)
    destination = destination_dir / filename
    if destination.exists():
        return api_error("An item with this name already exists.", 409)
    try:
        uploaded.save(destination)
    except OSError as error:
        app.logger.exception("Could not upload file")
        return api_error(str(error), 500)
    return jsonify({
        "name": destination.name,
        "path": relative_path(destination),
        "type": item_type(destination),
        "size": destination.stat().st_size,
    }), 201


@app.delete("/api/files")
@app.post("/api/trash")
def delete_item():
    relative = (request.get_json(silent=True) or {}).get("path") if request.method == "POST" else request.args.get("path")
    try:
        target = safe_resolve_path(relative)
    except PermissionError as error:
        return api_error(str(error), 403)
    if target == ROOT_MEDIA_DIR:
        return api_error("The media root cannot be deleted.", 403)
    if not target.exists():
        return api_error("Item not found.", 404)
    trash_id = uuid.uuid4().hex
    try:
        with open_store() as store:
            store.execute("BEGIN IMMEDIATE")
            original = relative_path(target)
            store.execute("INSERT INTO trash VALUES (?, ?, ?)", (trash_id, original, datetime.now(timezone.utc).isoformat()))
            store.execute(
                "INSERT INTO trash_favorites SELECT ?, path FROM favorites WHERE path = ? OR substr(path, 1, ?) = ?",
                (trash_id, original, len(original) + 1, original + "/"),
            )
            store.execute("DELETE FROM favorites WHERE path = ? OR substr(path, 1, ?) = ?", (original, len(original) + 1, original + "/"))
            destination = STATE_DIR / "trash" / trash_id
            os.rename(target, destination)
            try:
                store.commit()
            except Exception:
                os.rename(destination, target)
                raise
    except (OSError, sqlite3.Error) as error:
        app.logger.exception("Could not move item to trash")
        return api_error(str(error), 500)
    return jsonify({"trashed": True, "path": relative})


@app.get("/api/favorites")
def list_favorites():
    try:
        with open_store() as store:
            paths = [row[0] for row in store.execute("SELECT path FROM favorites ORDER BY path")]
        items = []
        for path in paths:
            try:
                target = safe_resolve_path(path)
                if target.exists():
                    items.append({**serialize_item(target), "favorite": True})
            except PermissionError:
                app.logger.warning("Ignoring inaccessible favorite: %s", path)
        return jsonify(items)
    except (OSError, sqlite3.Error) as error:
        app.logger.exception("Could not list favorites")
        return api_error(str(error), 500)


@app.put("/api/favorites")
def set_favorite():
    body = request.get_json(silent=True) or {}
    if not isinstance(body.get("favorite"), bool) or not body.get("path"):
        return api_error("A path and favorite status are required.", 400)
    try:
        target = safe_resolve_path(body["path"])
        if not target.exists():
            return api_error("Item not found.", 404)
        if target == ROOT_MEDIA_DIR:
            return api_error("The media root cannot be favorited.", 400)
        with open_store() as store:
            if body["favorite"]:
                store.execute("INSERT OR IGNORE INTO favorites VALUES (?)", (relative_path(target),))
            else:
                store.execute("DELETE FROM favorites WHERE path = ?", (relative_path(target),))
        return jsonify({"favorite": body["favorite"]})
    except PermissionError as error:
        return api_error(str(error), 403)
    except (OSError, sqlite3.Error) as error:
        app.logger.exception("Could not update favorite")
        return api_error(str(error), 500)


@app.get("/api/trash")
def list_trash():
    try:
        with open_store() as store:
            rows = store.execute("SELECT id, path, deleted_at FROM trash ORDER BY deleted_at DESC").fetchall()
        items = []
        for trash_id, path, deleted_at in rows:
            target = STATE_DIR / "trash" / trash_id
            if not target.exists():
                raise OSError(f"Trash item is missing: {trash_id}")
            stat = target.stat()
            original = Path(path)
            kind = "folder" if target.is_dir() else item_type(original)
            items.append({"id": trash_id, "name": original.name, "path": path, "type": kind, "size": stat.st_size if target.is_file() else 0, "modified_at": deleted_at})
        return jsonify(items)
    except (OSError, sqlite3.Error) as error:
        app.logger.exception("Could not list trash")
        return api_error(str(error), 500)


@app.post("/api/trash/<trash_id>/restore")
def restore_item(trash_id):
    try:
        with open_store() as store:
            store.execute("BEGIN IMMEDIATE")
            row = store.execute("SELECT path FROM trash WHERE id = ?", (trash_id,)).fetchone()
            if not row:
                return api_error("Trash item not found.", 404)
            destination = safe_resolve_path(row[0])
            if os.path.lexists(destination):
                return api_error("An item already exists at the original location.", 409)
            if not destination.parent.is_dir():
                return api_error("The original folder no longer exists.", 409)
            source = STATE_DIR / "trash" / trash_id
            if not source.exists():
                return api_error("Trash item data not found.", 404)
            store.execute("INSERT OR IGNORE INTO favorites SELECT path FROM trash_favorites WHERE trash_id = ?", (trash_id,))
            store.execute("DELETE FROM trash_favorites WHERE trash_id = ?", (trash_id,))
            store.execute("DELETE FROM trash WHERE id = ?", (trash_id,))
            os.rename(source, destination)
            try:
                store.commit()
            except Exception:
                os.rename(destination, source)
                raise
        return jsonify({"restored": True, "path": row[0]})
    except PermissionError as error:
        return api_error(str(error), 403)
    except (OSError, sqlite3.Error) as error:
        app.logger.exception("Could not restore item")
        return api_error(str(error), 500)


@app.delete("/api/trash/<trash_id>")
def permanently_delete_item(trash_id):
    try:
        if uuid.UUID(hex=trash_id).hex != trash_id:
            return api_error("Trash item not found.", 404)
    except ValueError:
        return api_error("Trash item not found.", 404)
    try:
        with open_store() as store:
            store.execute("BEGIN IMMEDIATE")
            row = store.execute("SELECT id FROM trash WHERE id = ?", (trash_id,)).fetchone()
            if not row:
                return api_error("Trash item not found.", 404)
            target = STATE_DIR / "trash" / trash_id
            if target.is_symlink():
                return api_error("Trash item cannot be a symbolic link.", 403)
            if not target.exists():
                return api_error("Trash item data not found.", 404)
            if target.is_dir():
                shutil.rmtree(target)
            else:
                target.unlink()
            store.execute("DELETE FROM trash_favorites WHERE trash_id = ?", (trash_id,))
            store.execute("DELETE FROM trash WHERE id = ?", (trash_id,))
        return jsonify({"deleted": True})
    except (OSError, sqlite3.Error):
        app.logger.exception("Could not permanently delete trash item")
        return api_error("Could not permanently delete item. Some folder contents may already have been deleted.", 500)


@app.get("/api/stream")
def stream_file():
    relative = request.args.get("path")
    if not relative:
        return api_error("A file path is required.", 400)
    try:
        target = safe_resolve_path(relative)
    except PermissionError as error:
        return api_error(str(error), 403)
    if not target.exists():
        return api_error("File not found.", 404)
    if not target.is_file():
        return api_error("Requested path is not a file.", 400)
    if target.suffix.lower() == ".txt":
        response = send_file(target, mimetype="text/plain; charset=utf-8", conditional=True, as_attachment=False)
        response.headers["X-Content-Type-Options"] = "nosniff"
        return response
    if item_type(target) not in {"audio", "video", "image"}:
        return api_error("Only audio, video, image, and TXT files can be streamed.", 400)
    return send_file(target, conditional=True, as_attachment=False)


if __name__ == "__main__":
    app.run(
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "5000")),
        debug=False,
    )
