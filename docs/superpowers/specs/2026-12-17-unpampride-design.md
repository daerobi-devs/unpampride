# UNPAM Pride — Platform Peer-Learning, Project Hub & Campus Connect (Design Doc)

**Date:** 2026-12-17  
**Owner:** Daerobi  
**Target Directory:** `D:\unpampride`  
**Infrastructure:** Daeroom Cloud (`unpampride`, DB `db_unpampride`, S3 `unpampride-assets`)  
**Status:** Ready for User Approval (Builder Check Completed)

---

## 1. Intent & The Why

Berangkat dari proposal Metode Penelitian (*Perancangan Platform Peer-Learning Matchmaking untuk Memfasilitasi Kolaborasi Akademik Mahasiswa Menggunakan Pendekatan User-Centered Design*), proyek ini dikembangkan dari sekadar konsep tugas 1 program studi menjadi **platform web nyata yang dibuka gratis untuk seluruh mahasiswa Universitas Pamulang (UNPAM) lintas jurusan**.

Masalah nyata yang diselesaikan:
1. **Fragmentasi skala raksasa:** UNPAM memiliki 10 fakultas dan 25+ program studi yang tersebar di beberapa kampus (Pusat, Viktor, Witana Harja, Serang) serta 3 pola kelas (Reguler A, Reguler B malam/karyawan, Reguler C akhir pekan). Mahasiswa kesulitan mencari teman belajar, tim lomba/proyek lintas jurusan, maupun teman satu frekuensi di luar rombongan kelasnya.
2. **Pencarian manual di WA/Telegram tidak terstruktur:** Tidak ada parameter kecocokan topik, skill yang dikuasai/dibutuhkan, maupun slot waktu luang.
3. **Ketergantungan pasif pada AI generatif:** Mahasiswa cenderung langsung meminta jawaban instan ke AI tanpa ruang dialektika dan diskusi kritis bersama rekan sebaya.

Platform ini dirancang sekaligus bisa dipakai secara nyata oleh mahasiswa UNPAM secara gratis (**public product**) dan tetap memenuhi seluruh kaidah teknis & evaluasi proposal Metopen (Matchmaking *Weighted Scoring + Cosine Similarity*, manajemen sesi, peer-review, dan dashboard monitoring mitra/organisasi kemahasiswaan).

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Melayani seluruh **10 fakultas & 25+ prodi UNPAM** tanpa hambatan *cold-start* melalui taksonomi topik berlapis (Fakultas -> Prodi -> Topik Umum Lintas Jurusan).
- Menyediakan **3 mode kolaborasi dalam 1 profil terpadu**:
  1. **Study Match & Study Pod:** Pencocokan 1-on-1 dan kelompok belajar kecil (2–5 orang).
  2. **Project & Lomba Hub:** Pembentukan tim lintas jurusan untuk proyek, tugas besar, PKM, KP, atau lomba.
  3. **Campus Connect:** Koneksi pertemanan lintas jurusan berdasarkan minat, lokasi kampus, dan jam luang.
- Onboarding cepat (< 15 detik) dengan **Google Login** (+ NIM, Kampus, Prodi) dan **Badge Verified Opsional** (verifikasi KTM atau email kampus).
- Komunikasi aman di dalam platform melalui **Real-time Chat built-in** yang mendukung **kirim gambar** (catatan, soal, wireframe), agenda/icebreaker otomatis, dan integrasi link Google Meet atau titik ketemu kampus—tanpa membocorkan nomor WA pribadi.
- Menyediakan **Dashboard Monitoring Mitra/Admin** untuk melihat statistik topik paling dicari dan keterlibatan mahasiswa (selaras dengan kebutuhan proposal Metopen).

### Non-Goals
- Bukan pengganti sistem akademik resmi UNPAM (`my.unpam.ac.id`, LMS Mentari, KRS, atau presensi resmi).
- Bukan sistem monetisasi berbayar (platform ini gratis untuk mahasiswa).
- Tidak membangun layanan video conference sendiri (integrasi cukup berupa tautan Google Meet/Zoom/Discord eksternal).
- Tidak memaksa validasi ketat ke API internal UNPAM (karena tidak ada API publik resmi UNPAM).

### Anti-Goals (Kegagalan Produk Meskipun Secara Teknis Jalan)
- **Menjadi aplikasi kencan / swipe:** Tidak ada mekanisme *swipe* foto wajah ala dating app; pencocokan selalu berbasis topik, skill, minat akademik/proyek, dan jadwal.
- **Halaman kosong (*Zero Match*) pada prodi kecil:** Jika belum ada pasangan 1-on-1 di prodi yang sama, sistem harus tetap menampilkan Study Pod terbuka, Project Hub, atau rekomendasi topik lintas jurusan.
- **Ghosting pasca-match:** Chat baru tidak boleh terbuka dalam keadaan kosong tanpa arah; sistem wajib menyediakan *icebreaker* / template agenda otomatis dan tombol *graceful cancel/reschedule*.
- **Pelanggaran privasi & spam:** Nomor HP/WA tidak pernah dipaksa tampil; fitur *Report* & *Block* wajib aktif sejak v1.
- **UI klise AI / Emoji:** Dilarang menggunakan Unicode emoji di seluruh UI dan kode; wajib ikon vektor resmi (Lucide React) dan layout dashboard Sidebar Navigation yang bersih.

---

## 3. Constraints

- **Lokasi Proyek:** `D:\unpampride`
- **Infrastruktur Wajib (Daeroom Cloud):**
  - Project slug: `unpampride` (`id: 721ac137-8eeb-47d2-a139-afe45fcdfff5`)
  - Database: PostgreSQL `db_unpampride` diakses via Daeroom Cloud API (`DAEROOM_URL/v1/query` & `/v1/rest`) atau Direct TCP saat dibutuhkan migrasi.
  - Object Storage: MinIO S3 bucket `unpampride-assets` diakses via `DAEROOM_URL/v1/storage/upload` dan optimasi media via `DAEROOM_URL/v1/storage/media`.
  - **Dilarang keras** menyentuh database `buatin_nexus_db`.
  - **Keamanan Kredensial:** `DAEROOM_API_KEY` dan kredensial server hanya hidup di `.env` backend/server, tidak pernah diekspos ke browser client. Semua query SQL wajib parameterized (`$1, $2`).
- **Standar UI/UX:**
  - Zero Unicode Emoji di seluruh UI, teks, dan kode.
  - Ikon menggunakan `lucide-react`.
  - Navigasi utama menggunakan **Left Sidebar Navigation** (collapsible di mobile/desktop) + Top Header (breadcrumb/search/notifikasi).
- **Cakupan Akademik UNPAM (Seed Data Awal):**
  - 10 Fakultas: FEB, FT, FIKOM, FKIP, FH, FS (Sastra), FAI, FKD (Komunikasi & Desain), FMIPA, Pascasarjana (S2) beserta 25+ prodi resminya.
  - 4 Lokasi Kampus: Pusat, Viktor, Witana Harja, Serang (+ opsi Online).
  - 3 Tipe Kelas: Reguler A, Reguler B (Malam/Karyawan), Reguler C (Akhir Pekan).

---

## 4. Approaches Considered & Chosen

| Pendekatan | Ringkasan Arsitektur | Tradeoff | Status |
| :--- | :--- | :--- | :--- |
| **1. Unified Fullstack TypeScript** | Next.js + Node.js/Socket.io + PostgreSQL + S3 dalam 1 bahasa TS | Cepat untuk solo dev, tapi kurang ideal jika ke depan ingin ekspansi ML/NLP Python | Ditolak |
| **2. Decoupled Client-Server (Next.js + Python FastAPI + Daeroom Cloud)** | Frontend Next.js (App Router + Tailwind) terpisah penuh dari Backend Python FastAPI (REST + WebSocket + Matchmaking Engine), terhubung ke Daeroom Cloud (`db_unpampride` & `unpampride-assets`) | Manage 2 runtime (Node + Python), tetapi arsitektur Client-Server sangat bersih, selaras proposal, tanpa limit free-tier BaaS eksternal, dan siap ekspansi AI/ML Python (`numpy`/`scikit-learn`/`pgvector`) | **Dipilih User** |
| **3. BaaS Eksternal (Supabase)** | Next.js langsung ke Supabase Auth/Realtime/Storage | Sangat cepat di awal, tapi rawan mentok kuota free tier saat trafik mahasiswa UNPAM naik | Ditolak |

---

## 5. System Architecture & Design Decisions

### 5.1 Struktur Direktori (`D:\unpampride`) *(Designer Call)*
Monorepo sederhana dengan pemisahan tegas antara frontend dan backend:
- `D:\unpampride\frontend\` — Next.js (App Router, TypeScript, Tailwind CSS, Lucide React).
- `D:\unpampride\backend\` — Python 3.11+ FastAPI (`app/api`, `app/core`, `app/services/matchmaking.py`, `app/services/daeroom.py`, `app/ws/chat.py`, `sql/schema.sql`, `sql/seed_unpam.sql`).
- `D:\unpampride\docs\superpowers\specs\` — Dokumen desain & perencanaan.

### 5.2 Integrasi Daeroom Cloud *(User Constraint + Designer Call)*
- **Persistence & Atomicity *(Designer Call)*:** Backend FastAPI menjadi satu-satunya komponen yang memegang `DAEROOM_API_KEY` dan memanggil `POST https://apiv1.daeroom.my.id/v1/query` dengan parameterized SQL (`$1, $2`) agar dev lokal maupun produksi jalan tanpa perlu TCP tunnel. Operasi multi-tabel yang harus atomik (seperti terima match -> buat room + tambah anggota + insert pesan icebreaker) dieksekusi dalam satu statement PostgreSQL CTE (`WITH ... INSERT ... RETURNING`).
- **Media & Private KTM Handling *(Decided by User + Designer Call)*:**
  - Upload gambar chat & avatar melalui `POST https://apiv1.daeroom.my.id/v1/storage/upload` ke bucket `unpampride-assets`, dan dirender di frontend melalui URL optimasi `daeroomMedia`: `https://apiv1.daeroom.my.id/v1/storage/media?bucket=unpampride-assets&path=<path>&w=800&q=80&format=auto`.
  - Foto bukti KTM disimpan di path acak berbasis UUID (`ktm-pending/{uuid}.{ext}`) yang tidak pernah diekspos ke profil publik, hanya ditampilkan ke `mitra_admin` saat antrean review, dan **otomatis dihapus dari S3 segera setelah status disetujui atau ditolak** demi privasi mahasiswa.

### 5.3 Autentikasi & Onboarding *(Decided by User + Designer Call)*
- **Unified Auth Source of Truth *(Designer Call)*:** FastAPI mengelola autentikasi secara terpusat langsung pada tabel `db_unpampride.users` (tidak menduplikasi ke `public.daeroom_auth_users`) agar linking antara Google OAuth dan email/password selalu konsisten.
  - **Primary Auth:** Google OAuth 2.0 (terminasi di FastAPI callback) -> otomatis arahkan ke Onboarding 1 layar jika profil belum lengkap.
  - **Fallback Auth:** Email + Password lokal (`bcrypt`/`argon2` hash di `users.password_hash`) untuk kemudahan dev lokal & pengguna tanpa Google login.
- **Session:** FastAPI menerbitkan 1 JWT Bearer token terpadu (berisi `user_id`, `role` [`student` | `mitra_admin`], `is_verified`) yang dipakai seragam untuk REST API dan koneksi WebSocket.
- **Onboarding Minimal (15 Detik):**
  - Nama Lengkap, NIM (validasi format angka NIM UNPAM), Fakultas & Prodi (dropdown dari seed UNPAM), Lokasi Kampus Utama, Kelas (Reg A / B / C), Mode Aktif (Study / Project / Connect), minimal 1 Topik/Skill yang Dikuasai atau Dicari, dan Slot Waktu Luang.
- **Optional Verified Badge (v1 — KTM Only) *(Decided by User)*:**
  - Di v1, verifikasi mahasiswa dilakukan melalui **upload foto KTM** di halaman Profil yang direview oleh `mitra_admin` (dengan auto-delete file KTM setelah review selesai). Jalur OTP email kampus (`@unpam.ac.id`) ditunda ke v2.

### 5.4 Alur 3 Mode Kolaborasi & Matchmaking Engine (`backend/app/services/matchmaking.py`) *(Decided by User + Designer Call)*
- **Study Pod (Instant Join):** Mahasiswa bisa membuat Study Pod terbuka (2–5 orang) atau langsung klik **Gabung** (*instant join*) selama kuota `max_members` belum penuh.
- **Project & Lomba Hub (Request to Join + Multi-Role):** Pembuat proyek dapat mendefinisikan **banyak role/skill yang dibutuhkan** sekaligus (misal: *"1 UI/UX [DKV] + 1 Backend [TI] + 1 Bisnis [Manajemen]"*). Kandidat yang berminat mengajukan **Request to Join** (memilih role target + pesan singkat) untuk disetujui oleh pembuat proyek (`created_by`).
- **Campus Connect & 1-on-1 Study Match:** Pengiriman `match_request` 1-on-1 yang membuka room chat pribadi begitu diterima.

Mesin pencocokan menggabungkan **Weighted Scoring** dan **Cosine Similarity** (menggunakan `numpy`) pada 4 dimensi:

$$Score(u, v) = 0.40 \cdot S_{\text{topic}}(u, v) + 0.25 \cdot S_{\text{schedule}}(u, v) + 0.20 \cdot S_{\text{context}}(u, v) + 0.15 \cdot S_{\text{trust}}(v)$$

1. **$S_{\text{topic}}$ (Bobot 40%):** Cosine similarity antara vektor topik/skill user `u` dan kandidat `v` (atau vektor gabungan `room_topics` / `project_roles` yang masih terbuka pada Study Pod & Project Hub). Mendukung *Peer Parity* (sama-sama belajar X) maupun *Complementary* (user butuh X $\leftrightarrow$ kandidat menguasai X).
2. **$S_{\text{schedule}}$ (Bobot 25%):** Rasio irisan slot waktu luang (`day_of_week` + blok waktu Pagi/Siang/Sore/Malam).
3. **$S_{\text{context}}$ (Bobot 20%):** Kecocokan mode aktif (Study/Project/Connect), preferensi Online vs Offline, dan kesamaan lokasi kampus (Pusat/Viktor/Witana Harja/Serang).
4. **$S_{\text{trust}}$ (Bobot 15%):** Bonus untuk akun *Verified UNPAM*, rata-rata skor *Peer-Review*, dan reliabilitas kehadiran.

**Anti-Cold-Start Fallback:** Jika skor kandidat 1-on-1 di bawah ambang batas (`< 0.35`) atau prodi masih sepi, API otomatis menyertakan rekomendasi **Open Study Pods**, **Open Project Teams**, dan kandidat dari **Topik Umum Lintas Jurusan**.

### 5.5 Real-Time Chat & Image Upload *(Decided by User + Designer Call)*
- **Transport & Topology *(Designer Call)*:** FastAPI WebSocket (`/ws/rooms/{room_id}?token=<jwt>`) dijalankan pada **single async Uvicorn worker** di v1 dengan *in-memory room connection manager* yang dipersistensi ke PostgreSQL (`db_unpampride`). Arsitektur ini menjaga validasi keanggotaan room (`room_members`) & status `user_blocks` tetap ketat di server dan mampu menangani ribuan koneksi WebSocket konkuren tanpa kompleksitas Redis di v1 (Redis Pub/Sub disiapkan sebagai jalur scale-up horizontal jika kelak multi-replica).
- **Pengiriman Gambar:** User memilih gambar (JPG/PNG/WebP, maks 5 MB) -> frontend POST `multipart/form-data` ke `POST /api/rooms/{room_id}/upload-image` -> FastAPI validasi MIME & ukuran -> upload ke Daeroom Storage (`unpampride-assets/chat/{room_id}/{uuid}.{ext}`) -> simpan row pesan di `messages` dengan `image_path` -> broadcast event WebSocket ke seluruh anggota room.
- **Anti-Ghosting & Icebreaker Otomatis:** Setiap room baru otomatis memiliki 1 pesan sistem awal berisi **ringkasan kesamaan topik/tujuan** dan **3 prompt pembuka / template agenda 45 menit** yang bisa langsung diklik untuk memulai sesi.

### 5.6 Manajemen Sesi, Peer-Review & Safety
- **Session Scheduler:** Di dalam room chat, anggota bisa membuat jadwal sesi belajar/diskusi (Judul, Waktu, Mode: Link Google Meet / Lokasi Kampus seperti "Perpus Viktor Lt. 2").
- **Graceful Cancel / Reschedule:** Tombol resmi *"Tunda / Berhalangan Hadir"* dengan alasan singkat agar user tidak menghilang (*ghosting*).
- **Peer-Review Pasca-Sesi:** Rating 1–5 bintang + tag singkat (*"Penjelasannya enak"*, *"Tepat waktu"*, *"Komunikatif"*) yang masuk ke perhitungan $S_{\text{trust}}$.
- **Safety:** Fitur **Block User** (langsung memutus akses chat dan menyembunyikan dari hasil matchmaking) dan **Report User/Room** (masuk ke antrean moderasi Admin/Mitra).

### 5.7 Skema Basis Data Inti (`db_unpampride`) *(Designer Call)*
Tabel utama yang akan dibuat melalui migrasi SQL:
1. `faculties` (`id`, `code`, `name`) & `majors` (`id`, `faculty_id`, `degree`, `name`) — pre-seeded 10 fakultas & 25+ prodi UNPAM.
2. `users` (`id`, `email`, `password_hash`, `google_id`, `full_name`, `nim`, `major_id`, `campus`, `class_type`, `semester`, `bio`, `avatar_path`, `active_modes`, `is_verified`, `role`, `reliability_score`, `created_at`).
3. `topics` (`id`, `name`, `category`, `major_id` nullable untuk topik lintas jurusan) & `user_topics` (`user_id`, `topic_id`, `relation_type` [`seeking` | `offering` | `interest`], `proficiency_level` 1–5).
4. `availability_slots` (`id`, `user_id`, `day_of_week`, `time_block` [`pagi` | `siang` | `sore` | `malam`], `mode_pref` [`online` | `offline` | `hybrid`]).
5. `rooms` (`id`, `type` [`direct` | `study_pod` | `project_team`], `title`, `description`, `campus`, `max_members`, `join_policy` [`instant` | `approval`], `status`, `created_by`, `created_at`), `room_topics` (`room_id`, `topic_id`), `project_roles` (`id`, `room_id`, `role_name`, `topic_id`, `quota`, `filled_count`), `room_members` (`room_id`, `user_id`, `role_label`, `member_role` [`owner` | `member`], `joined_at`), & `room_join_requests` (`id`, `room_id`, `user_id`, `project_role_id` nullable, `note`, `status` [`pending` | `approved` | `rejected`], `created_at`).
6. `match_requests` (`id`, `sender_id`, `receiver_id`, `mode`, `message`, `match_score`, `status` [`pending` | `accepted` | `declined`], `created_at`).
7. `messages` (`id`, `room_id`, `sender_id`, `message_type` [`text` | `image` | `system_agenda` | `session_card`], `content`, `image_path`, `created_at`).
8. `study_sessions` (`id`, `room_id`, `title`, `scheduled_at`, `duration_mins`, `meeting_type` [`gmeet` | `campus`], `meeting_location`, `status`, `created_by`).
9. `peer_reviews` (`id`, `session_id`, `reviewer_id`, `reviewee_id`, `rating`, `tags`, `comment`, `created_at`).
10. `verification_requests` (`id`, `user_id`, `method` [`ktm_photo`], `evidence_path` nullable setelah auto-delete, `status` [`pending` | `approved` | `rejected`], `reviewed_by`, `reviewed_at`, `created_at`).
11. `user_blocks` (`blocker_id`, `blocked_id`, `created_at`) & `reports` (`id`, `reporter_id`, `target_user_id`, `room_id`, `reason`, `status`, `created_at`).

### 5.8 Brand Identity, Visual System & Navigasi *(Decided by User)*
- **Brand & Maskot:** **UNPAM PRIDE** dengan maskot `'Pride' The Lion Cub` (mengenakan jaket varsity Royal Blue & White) dan shield logomark.
- **Color System (Aturan 60-30-10 — Harmonisasi Brand Guidelines + Referensi UI):**
  - **60% Surface Netral:** Pure White (`#FFFFFF`) untuk card/area chat, dan Ice Blue (`#F5F8FF`) untuk background canvas.
  - **30% Brand Primary:** Royal Blue (`#1E40AF`, hover `#2563EB`) untuk Left Sidebar, CTA utama, active state, dan header card; Deep Navy (`#0A192F`) untuk heading, teks utama, dan footer landing page.
  - **10% Accent Highlight:** Golden Yellow (`#FFB800`) & Warm Gold (`#E5A93B`) dipakai selektif untuk *Verified UNPAM Badge*, highlight skor kecocokan (*Match Score*), bintang *Peer-Review*, dan aksen maskot agar kontras tetap elegan dan tidak norak.
- **Komposisi Layout Referensi:**
  - **Landing Page:** Hero airy dengan maskot Pride, tipografi tegas Deep Navy, 4 kartu fitur dengan aksen ikon pastel lembut, dan footer Deep Navy (`#0A192F`).
  - **App Shell (Left Sidebar):** Sidebar solid Royal Blue (`#1E40AF`) dengan active pill putih bersih + compact shield logo UNPAM PRIDE di atas.
  - **Messages View:** 2 kolom (daftar `Study Pods & Teams` + `Direct Chat` di tengah, area chat lapang di kanan dengan bubble teks/gambar & kartu agenda).
  - **Profile & Schedule Cards:** Kartu bersih ber-radius halus dengan badge verified, chip pemilih slot waktu luang, dan kartu lokasi kampus/Google Meet.
- **Menu Navigasi Sidebar:**
  - Menu Utama:
    1. `Discover` (Rekomendasi Match 1-on-1 dengan skor kecocokan & breakdown alasan cocok)
    2. `Study Pods` (Daftar & buat ruang belajar terbuka lintas jurusan — instant join)
    3. `Project Hub` (Board pencarian tim lomba, PKM, KP, dan proyek lintas fakultas — multi-role & request to join)
    4. `Campus Connect` (Direktori cari teman lintas jurusan & filter kampus/minat)
    5. `Messages` (Inbox real-time chat + kirim gambar + panel agenda & jadwal sesi)
    6. `Schedule` (Kalender sesi belajar/rapat yang akan datang)
  - Menu Bawah: `Profile & Verification`, serta `Admin / Mitra` (khusus `role = mitra_admin` untuk statistik topik populer, verifikasi KTM, dan moderasi laporan).

---

## 6. Phased Delivery Plan (High-Level)

1. **Phase 1 — Foundation, Daeroom Cloud & Onboarding:** Setup `D:\unpampride` (`/frontend` & `/backend`), skema & seed 10 fakultas/25+ prodi UNPAM di `db_unpampride`, Google Auth + fallback email/password, Onboarding 15 detik, dan Layout Sidebar Navigation.
2. **Phase 2 — Matchmaking Engine & 3 Core Modes:** Implementasi Weighted Scoring + Cosine Similarity di FastAPI, halaman `Discover`, `Study Pods`, `Project Hub`, dan `Campus Connect` dengan anti-cold-start fallback.
3. **Phase 3 — Real-Time Chat, Image Upload & Session Scheduler:** FastAPI WebSocket chat, upload gambar ke `unpampride-assets` + render via `daeroomMedia`, auto-icebreaker agenda, dan penjadwalan sesi (Google Meet / Titik Kampus).
4. **Phase 4 — Trust, Safety & Mitra Dashboard:** Peer-Review pasca-sesi, Graceful Cancel, Optional KTM Verification flow, Report/Block, dan Dashboard Monitoring Mitra (statistik topik & partisipasi mahasiswa).

---

## 7. What Is Left to the Builder

- Pemilihan library CSS komponen spesifik (misal Tailwind utility murni vs komponen headless) selama mematuhi prinsip Zero Unicode Emoji, Lucide Icons, dan Sidebar Navigation.
- Detail konfigurasi rate-limiting, pagination size per endpoint, dan kompresi sisi client sebelum upload gambar.
- Struktur penamaan test suite (pytest untuk backend matchmaking/API, Playwright/Vitest jika diperlukan di frontend).
- Konfigurasi Google OAuth Client ID/Secret di `.env.local` (dengan fallback email/password Daeroom Auth tetap aktif agar lokal langsung bisa dijalankan tanpa menunggu OAuth credential).
