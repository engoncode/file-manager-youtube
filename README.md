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
- `PATCH /api/rename`
- `POST /api/folders`
- `POST /api/upload`
- `DELETE /api/files?path=`
- `GET /api/stream?path=`
# file-manager-youtube
