Buatkan aplikasi web **File Manager & Media Player** modern dengan gaya desain **clean minimalist SaaS** (seperti Linear, Vercel, atau Notion).

### 1. Tech Stack & Setup
- **Framework:** React (Vite)
- **Styling:** Tailwind CSS
- **Icons:** Lucide React (`lucide-react`)
- **Typography:** Font **Montserrat** (import dari Google Fonts di `index.html` dengan weight 400, 500, 600, 700, dan atur sebagai default sans font di `tailwind.config.js` / `index.css`).

### 2. Desain & Estetika (SaaS Clean Minimalist)
- **Warna:** Latar belakang putih bersih / off-white (`#FAFAFA` / `#FFFFFF`) dengan border tipis dan halus (`border-slate-200`). Teks utama `slate-900` dan teks sekunder `slate-500`. Gunakan satu warna aksen yang elegan (misalnya `slate-900` atau `indigo-600`) untuk tombol utama dan status aktif.
- **Layout:** Hindari tampilan yang ramai, hindari bayangan (shadow) berlebihan, dan **jangan gunakan emoji** di dalam UI. Gunakan ruang kosong (whitespace) yang lega agar terasa rapi dan profesional.
- **Responsif:** Nyaman digunakan di layar desktop maupun tablet.

### 3. Struktur Layout & Fitur Utama
1. **Sidebar Kiri (Fixed):**
   - Logo / Nama aplikasi sederhana di bagian atas.
   - Navigasi cepat: *All Files*, *Music*, *Videos*, *Favorites*, dan *Trash*.
   - Indikator kapasitas penyimpanan (storage usage bar minimalis) di bagian bawah sidebar.
2. **Top Header Bar:**
   - **Breadcrumb Navigation** yang interaktif (contoh: `Home > Media > Music`).
   - Kolom pencarian (*Search files & folders...*).
   - Toggle tampilan antara **Grid View** dan **List View**.
   - Tombol aksi utama: *New Folder* dan *Upload*.
3. **Area Utama (File Explorer):**
   - Menampilkan daftar **Folder** dan **File** (audio `.mp3/.wav` dan video `.mp4/.webm`).
   - **Fitur Rename Folder & File:** Setiap folder/file memiliki tombol titik tiga (dropdown menu) atau aksi klik kanan / double-click yang memunculkan opsi **Rename**. Saat rename aktif, tampilkan input inline langsung di nama folder/file tersebut (tekan `Enter` untuk simpan, `Esc` untuk batal) atau modal konfirmasi yang rapi.
   - Validasi sederhana agar nama folder/file tidak boleh kosong atau duplikat di direktori yang sama.
4. **Integrated Media Player:**
   - **Audio Player (Persistent Bottom Bar):** Saat file musik diklik, munculkan sticky bar tipis di bagian bawah layar berisi judul lagu, kontrol *Play/Pause*, *Next/Previous*, *Progress Bar (seekable)*, durasi, dan pengatur *Volume*. Audio tetap bisa diputar sambil menjelajah folder lain.
   - **Video Player (Modal / Lightbox):** Saat file video diklik, buka modal player minimalis dengan latar belakang gelap yang halus, kontrol playback lengkap (play/pause, timeline, volume, fullscreen), serta tombol tutup (`Esc`).

### 4. Arsitektur Data & Kode
- Pisahkan kode menjadi komponen yang rapi dan modular (`Sidebar`, `Header`, `FileGrid`, `FileList`, `AudioPlayerBar`, `VideoPlayerModal`, `RenameModal`).
- Gunakan **mock data** yang realistis dalam bentuk state React (atau struktur tree folder bersarang) dengan beberapa contoh folder, file musik dummy (URL audio publik/placeholder atau data lokal yang bisa di-play), dan file video dummy agar semua fitur bisa langsung dites secara interaktif.
- Tambahkan juga opsi **Upload file lokal** menggunakan `URL.createObjectURL()` sehingga saya bisa langsung menguji memutar file MP3 dan MP4 asli dari komputer saya.

Berikan struktur folder proyek, konfigurasi `index.html` & Tailwind untuk font Montserrat, lalu implementasi lengkap semua komponennya.



Buatkan backend REST API sederhana menggunakan **Python Flask** untuk mendukung aplikasi web **File Manager & Media Player** (React + Vite) agar bisa membaca folder asli, membuat folder, me-rename folder/file, mengunggah file, dan melakukan streaming audio/video langsung dari direktori lokal/server.

### 1. Tech Stack & Konfigurasi
- **Framework:** Python Flask (`flask`)
- **CORS:** `flask-cors` (aktifkan CORS untuk frontend Vite, misalnya `http://localhost:5173`, atauizinkan origin yang dikonfigurasi lewat environment variable).
- **Konfigurasi:** Gunakan file `.env` atau variabel konfigurasi `ROOT_MEDIA_DIR` untuk menentukan path direktori utama yang boleh diakses aplikasi (misalnya `./storage`). Buat folder tersebut otomatis jika belum ada.
- **Keamanan Path (Wajib):** Buat fungsi helper `safe_resolve_path(relative_path)` untuk mencegah *Path Traversal Attack* (seperti `../../etc/passwd`). Pastikan setiap operasi file/folder selalu berada di dalam `ROOT_MEDIA_DIR`.

### 2. Daftar Endpoint REST API
1. **`GET /api/files?path=<relative_path>&search=<keyword>`**
   - Membaca isi direktori sesuai parameter `path` (default ke root `""`).
   - Mengembalikan JSON daftar folder dan file dengan informasi: `name`, `path` (relatif terhadap root), `type` (`"folder"`, `"audio"`, `"video"`, `"other"`), `size` (bytes), dan `modified_at` (ISO timestamp).
   - Filter berdasarkan ekstensi media yang didukung untuk tipe `audio` (`.mp3`, `.wav`, `.flac`, `.ogg`, `.m4a`) dan `video` (`.mp4`, `.webm`, `.mkv`, `.mov`).
   - Jika parameter `search` diisi, filter hasil yang mengandung kata kunci (case-insensitive).

2. **`POST /api/folders`**
   - Body JSON: `{ "parent_path": "relative/dir", "name": "Nama Folder Baru" }`
   - Membuat folder baru di dalam `parent_path`.
   - Validasi: nama tidak boleh kosong, tidak boleh mengandung karakter terlarang (`/` atau `\`), dan tidak boleh duplikat.

3. **`PATCH /api/rename`**
   - Body JSON: `{ "old_path": "relative/path/item", "new_name": "Nama Baru" }`
   - Mengganti nama folder atau file secara permanen di sistem file (`os.rename`).
   - Jika yang di-rename adalah file, pertahankan ekstensinya jika pengguna tidak menuliskan ulang ekstensi.
   - Validasi: pastikan `old_path` ada, `new_name` valid, dan tidak bentrok dengan nama file/folder lain yang sudah ada di direktori yang sama.

4. **`POST /api/upload`**
   - Menerima `multipart/form-data` dengan field `file` dan `path` (folder tujuan).
   - Menyimpan file yang diunggah ke direktori tujuan dengan aman (`werkzeug.utils.secure_filename`).

5. **`DELETE /api/files?path=<relative_path>`**
   - Menghapus file atau folder (gunakan `shutil.rmtree` untuk folder) dengan validasi agar `ROOT_MEDIA_DIR` itu sendiri tidak bisa dihapus.

6. **`GET /api/stream?path=<relative_path>`**
   - Melakukan streaming file audio atau video ke browser.
   - **Wajib mendukung HTTP Range Requests (`Accept-Ranges: bytes`, status `206 Partial Content`)** atau gunakan `send_file(..., conditional=True)` di Flask agar timeline/progress bar di pemutar musik dan video HTML5 bisa di-*seek* (maju/mundur) dengan lancar tanpa mendownload seluruh file terlebih dahulu.

### 3. Output yang Diminta
- Struktur folder backend (`app.py`, `requirements.txt`, `.env.example`).
- Kode lengkap `app.py` yang bersih, modular, dan memiliki penanganan error JSON yang rapi (400, 403, 404, 409, 500).
- Petunjuk singkat cara menjalankan server (`pip install -r requirements.txt` dan `python3 app.py`).
- Contoh singkat fungsi `fetch` di sisi React (`api.js`) untuk memanggil endpoint `GET /api/files`, `PATCH /api/rename`, dan URL streaming untuk tag `<audio>` / `<video>`.