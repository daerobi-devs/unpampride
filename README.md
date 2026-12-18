# UNPAM PRIDE

Platform kolaborasi akademik dan relasi lintas jurusan gratis untuk seluruh mahasiswa Universitas Pamulang (10 fakultas, 25+ program studi, 4 lokasi kampus, dan pola kelas Reguler A, B, maupun C).

## Fitur Utama

- **Discover Matchmaking** — Rekomendasi partner belajar dan proyek berbasis Weighted Scoring & Cosine Similarity (topik, jadwal luang, kampus, dan trust score) dengan tampilan Collectible Student Card.
- **Campus Connect** — Direktori mahasiswa lintas fakultas dengan filter cepat, kartu profil ber-avatar karakter (44 pilihan), hobi ber-ikon (39 stiker termasuk olahraga), status relasi pintar, dan ice-breaker otomatis.
- **Study Pods** — Kelompok belajar lintas jurusan dengan kebijakan Instant Join, kapasitas fleksibel (2–100 anggota), preview detail, dan fitur keluar pod.
- **Project & Lomba Hub** — Pembentukan tim multi-role untuk PKM, kompetisi, tugas besar, dan portofolio lengkap dengan panel review pelamar.
- **Real-Time Messages** — WebSocket chat tanpa perlu sebar nomor WhatsApp:
  - Lampiran foto (JPG/PNG/WebP maks 5 MB) dan dokumen (PDF, DOC/DOCX, PPT/PPTX, XLS/XLSX, TXT, CSV, ZIP, RAR maks 15 MB) dengan validasi server-side.
  - Multi-select ala WhatsApp (salin banyak & hapus banyak, mendukung long-press di ponsel).
  - Cari pesan di dalam chat, klik quote reply untuk lompat ke pesan asli, mention `@nama`, draft tersimpan per room, tab **Link** otomatis di Info Room, dan status kirim dengan retry.
- **Profil & Verifikasi KTM** — Editor profil terstruktur per tab dengan Live Preview Collectible Card, pemilih avatar, hobi, topik, jadwal luang, serta verifikasi KTM opsional (foto otomatis dihapus setelah ditinjau admin).

## Stack Teknologi

- **Frontend:** Next.js 15 (App Router, Turbopack), TypeScript, Tailwind CSS v4, Lucide React
- **Backend:** FastAPI, Python 3.14, WebSocket, NumPy (matchmaking), bcrypt & JWT
- **Database & Storage:** PostgreSQL (`db_unpampride`) & S3-compatible MinIO via Daeroom Cloud API

## Struktur Proyek

```text
unpampride/
├── backend/
│   ├── app/
│   │   ├── core/        # Konfigurasi & keamanan JWT/RBAC
│   │   ├── routers/     # Auth, Discovery, Rooms, Chat, Admin
│   │   ├── schemas/     # Model validasi Pydantic
│   │   └── services/    # Klien Daeroom Cloud & engine matchmaking
│   ├── tests/           # Unit & smoke tests (pytest)
│   └── .env.example
├── frontend/
│   ├── public/
│   │   ├── avatars/     # 44 aset karakter avatar mahasiswa
│   │   ├── brand/       # Logo perisai & maskot Pride
│   │   └── hobbies/     # 39 ikon stiker hobi & olahraga
│   ├── src/
│   │   ├── app/         # Halaman Next.js (landing, login, onboarding, workspace)
│   │   ├── components/  # UI, layout, chat, discover, brand
│   │   └── lib/         # API client, auth context, catalog helpers, types
│   └── .env.example
└── docs/
```

## Menjalankan di Lokal

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Lengkapi nilai environment di backend/.env
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Frontend (Next.js)

```powershell
cd frontend
npm install
Copy-Item .env.example .env.local
# Lengkapi nilai environment di frontend/.env.local
npm run dev
```

Buka `http://localhost:3000` di browser.

## Catatan Keamanan

- File `.env` dan `.env.local` tidak pernah di-commit ke repositori.
- Semua query database menggunakan parameterized SQL (`$1, $2`).
- Upload gambar dan dokumen divalidasi ekstensi, ukuran, dan magic header bytes di server.
