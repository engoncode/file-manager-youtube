import os
import shutil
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
    return candidate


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
    return "other"


def relative_path(path):
    return path.relative_to(ROOT_MEDIA_DIR).as_posix()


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
        for entry in directory.iterdir():
            if search and search not in entry.name.lower():
                continue
            stat = entry.stat()
            items.append({
                "name": entry.name,
                "path": relative_path(entry),
                "type": item_type(entry),
                "size": stat.st_size if entry.is_file() else 0,
                "modified_at": datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(),
            })
        items.sort(key=lambda item: (item["type"] != "folder", item["name"].lower()))
        return jsonify(items)
    except OSError as error:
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
    if destination.exists():
        return api_error("An item with this name already exists.", 409)
    try:
        os.rename(source, destination)
    except OSError as error:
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
def delete_item():
    relative = request.args.get("path")
    try:
        target = safe_resolve_path(relative)
    except PermissionError as error:
        return api_error(str(error), 403)
    if target == ROOT_MEDIA_DIR:
        return api_error("The media root cannot be deleted.", 403)
    if not target.exists():
        return api_error("Item not found.", 404)
    try:
        if target.is_dir():
            shutil.rmtree(target)
        else:
            target.unlink()
    except OSError as error:
        app.logger.exception("Could not delete item")
        return api_error(str(error), 500)
    return jsonify({"deleted": True, "path": relative})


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
    if item_type(target) not in {"audio", "video"}:
        return api_error("Only audio and video files can be streamed.", 400)
    return send_file(target, conditional=True, as_attachment=False)


if __name__ == "__main__":
    app.run(
        host=os.getenv("HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "5000")),
        debug=False,
    )
