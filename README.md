# Media Vault

File manager and media player with a React/Vite frontend and Flask backend.

## Frontend

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

## Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
python3 app.py
```

The backend listens on `http://127.0.0.1:5000`. Set `ROOT_MEDIA_DIR` in `backend/.env` to a directory that should be exposed by the API.

Restart the backend after updating its code. The frontend and backend must both be updated: moving an item to Trash uses the new `POST /api/trash` endpoint and will fail safely with older backends.

Music and Videos list matching files recursively under `ROOT_MEDIA_DIR`. JPG, JPEG, PNG, GIF, and WebP files can be previewed; thumbnails load the original images. TXT files can be uploaded and previewed as UTF-8 text. TXT preview requires the updated backend. Use an item's menu to add or remove a favorite, or move it to Trash. Trash items can be restored to their original location; restoration reports a conflict if that location is occupied or its parent no longer exists. Items can also be permanently deleted individually from Trash after confirmation; this cannot be undone.

The All Files home page sorts items by filesystem modification time, newest first. A folder's modification time reflects changes to its directory entries, not necessarily edits inside existing files or subfolders. Folder labels count supported audio files directly inside each folder, excluding subfolders and symbolic links. If a folder cannot be read, its count is shown as unavailable. Updated frontend and backend code are both required for the counts.

Favorites and Trash are shared across clients and stored in the reserved `.media-vault` directory inside `ROOT_MEDIA_DIR`. The backend user needs write access to this directory and the media files. Include `.media-vault` when backing up the library; do not modify it manually. Moving a large folder to Trash keeps its data on disk and does not free storage.

The storage indicator reports filesystem usage for the disk containing `ROOT_MEDIA_DIR`, including other applications' files and Trash. It refreshes after file actions and every minute; it is not the size of the media folder or a user quota.

Select items using their checkboxes (Shift-click selects a range) to move, download as a ZIP, add to Favorites, or move to Trash. The ZIP preserves paths relative to the media root, including folder contents; folders containing symbolic links are rejected. Move rejects name conflicts and updates favorite paths. In Trash, select items to restore or permanently delete them, or use Empty Trash to delete all items, including those hidden by search. Bulk operations report individual failures; successful operations are not rolled back. Permanent deletion cannot be undone. The frontend and backend must both be updated for moving and ZIP downloads.

## Deploy ke server Linux Deepin

Deepin berbasis Debian. Contoh berikut menjalankan frontend melalui Nginx dan API Flask dengan Gunicorn yang hanya listen di localhost.

1. Pastikan Node.js versi yang didukung Vite (20.19+ atau 22.12+) tersedia, lalu build frontend:

   ```bash
   npm ci
   npm run build
   ```

2. Salin hasil `dist/` ke `/var/www/media-vault/dist`. Siapkan Python 3 dan Nginx:

   ```bash
   sudo apt update
   sudo apt install nginx python3 python3-venv
   sudo useradd --system --home /opt/media-vault --shell /usr/sbin/nologin media-vault
   sudo install -d -o media-vault -g media-vault /srv/media-vault/storage
   sudo install -d -o root -g root /var/www/media-vault/dist
   ```

3. Di direktori `backend`, buat virtualenv, pasang dependency, dan konfigurasi:

   ```bash
   python3 -m venv .venv
   .venv/bin/pip install -r requirements.txt
   cp .env.example .env
   ```

   Letakkan proyek di `/opt/media-vault` dan pastikan user service dapat membaca kode/virtualenv. Salin isi `dist/` hasil build ke `/var/www/media-vault/dist`. Edit `backend/.env` agar `ROOT_MEDIA_DIR=/srv/media-vault/storage`. User `media-vault` perlu izin baca/tulis pada folder storage. `HOST=127.0.0.1` sengaja membatasi API ke mesin server.

4. Sesuaikan path dan user pada `deploy/media-vault.service.example`, pasang sebagai `/etc/systemd/system/media-vault.service`, lalu jalankan:

   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now media-vault
   sudo systemctl status media-vault
   ```

5. Sesuaikan `root` di `deploy/media-vault.nginx.conf.example` dengan lokasi `dist/`, pasang konfigurasi di `/etc/nginx/sites-available/media-vault`, aktifkan site, lalu cek dan reload Nginx:

   ```bash
   sudo ln -s /etc/nginx/sites-available/media-vault /etc/nginx/sites-enabled/media-vault
   sudo nginx -t
   sudo systemctl reload nginx
   ```

Nginx meneruskan `/api/` ke Gunicorn pada localhost. Untuk penggunaan di luar jaringan tepercaya, pasang HTTPS dan autentikasi/akses VPN di depan aplikasi terlebih dahulu. API saat ini belum memiliki autentikasi dan dapat mengubah atau menghapus file di `ROOT_MEDIA_DIR`; jangan mengeksposnya langsung ke internet.

## API client example

The shared Axios client is in `src/api/api.js`. It supports:

- `GET /api/files?path=&search=`
- `GET /api/storage`
- `PATCH /api/rename`
- `POST /api/move` and `POST /api/download` (ZIP archive)
- `POST /api/folders`
- `POST /api/upload`
- `POST /api/trash` and `POST /api/trash/<id>/restore`
- `DELETE /api/trash/<id>` (permanently deletes a trash item)
- `GET /api/trash`, `GET /api/favorites`, and `PUT /api/favorites`
- `DELETE /api/files?path=` (also moves the item to Trash)
- `GET /api/stream?path=`
# file-manager-youtube
