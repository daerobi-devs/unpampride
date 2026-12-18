-- UNPAM PRIDE Seed Data (Idempotent ON CONFLICT DO NOTHING)
-- Target: db_unpampride (10 Faculties, 28 Majors, 40 Topics, 8 Demo Students + 1 Mitra Admin,
-- 4 Open Study Pods, 3 Multi-Role Project Hub Teams, 1 Direct Room, Sample Sessions & Reviews)

-- ============================================================================
-- 1. 10 FACULTIES OF UNIVERSITAS PAMULANG (UNPAM)
-- ============================================================================
INSERT INTO faculties (code, name) VALUES
    ('FEB', 'Fakultas Ekonomi dan Bisnis'),
    ('FT', 'Fakultas Teknik'),
    ('FIKOM', 'Fakultas Ilmu Komputer'),
    ('FKIP', 'Fakultas Keguruan dan Ilmu Pendidikan'),
    ('FH', 'Fakultas Hukum'),
    ('FS', 'Fakultas Sastra'),
    ('FAI', 'Fakultas Agama Islam'),
    ('FKD', 'Fakultas Ilmu Komunikasi dan Desain'),
    ('FMIPA', 'Fakultas Matematika dan Ilmu Pengetahuan Alam'),
    ('PASCA', 'Program Pascasarjana')
ON CONFLICT (code) DO NOTHING;

-- ============================================================================
-- 2. 28 OFFICIAL MAJORS (PRODI) ACROSS ALL 10 FACULTIES
-- ============================================================================
INSERT INTO majors (faculty_id, degree, name) VALUES
    ((SELECT id FROM faculties WHERE code = 'FEB'), 'S1', 'Manajemen'),
    ((SELECT id FROM faculties WHERE code = 'FEB'), 'S1', 'Akuntansi'),
    ((SELECT id FROM faculties WHERE code = 'FEB'), 'D3', 'Sekretari'),
    ((SELECT id FROM faculties WHERE code = 'FEB'), 'D4', 'Akuntansi Perpajakan'),

    ((SELECT id FROM faculties WHERE code = 'FT'), 'S1', 'Teknik Industri'),
    ((SELECT id FROM faculties WHERE code = 'FT'), 'S1', 'Teknik Elektro'),
    ((SELECT id FROM faculties WHERE code = 'FT'), 'S1', 'Teknik Mesin'),
    ((SELECT id FROM faculties WHERE code = 'FT'), 'S1', 'Teknik Kimia'),

    ((SELECT id FROM faculties WHERE code = 'FIKOM'), 'S1', 'Teknik Informatika'),
    ((SELECT id FROM faculties WHERE code = 'FIKOM'), 'S1', 'Sistem Informasi'),

    ((SELECT id FROM faculties WHERE code = 'FKIP'), 'S1', 'Pendidikan Ekonomi'),
    ((SELECT id FROM faculties WHERE code = 'FKIP'), 'S1', 'Pendidikan Pancasila dan Kewarganegaraan'),
    ((SELECT id FROM faculties WHERE code = 'FKIP'), 'S1', 'Pendidikan Guru Sekolah Dasar'),
    ((SELECT id FROM faculties WHERE code = 'FKIP'), 'S1', 'Pendidikan Jasmani'),

    ((SELECT id FROM faculties WHERE code = 'FH'), 'S1', 'Ilmu Hukum'),

    ((SELECT id FROM faculties WHERE code = 'FS'), 'S1', 'Sastra Inggris'),
    ((SELECT id FROM faculties WHERE code = 'FS'), 'S1', 'Sastra Indonesia'),

    ((SELECT id FROM faculties WHERE code = 'FAI'), 'S1', 'Manajemen Pendidikan Islam'),
    ((SELECT id FROM faculties WHERE code = 'FAI'), 'S1', 'Ekonomi Syariah'),

    ((SELECT id FROM faculties WHERE code = 'FKD'), 'S1', 'Ilmu Komunikasi'),
    ((SELECT id FROM faculties WHERE code = 'FKD'), 'S1', 'Desain Komunikasi Visual'),

    ((SELECT id FROM faculties WHERE code = 'FMIPA'), 'S1', 'Matematika'),
    ((SELECT id FROM faculties WHERE code = 'FMIPA'), 'S1', 'Biologi'),
    ((SELECT id FROM faculties WHERE code = 'FMIPA'), 'S1', 'Fisika'),

    ((SELECT id FROM faculties WHERE code = 'PASCA'), 'S2', 'Manajemen'),
    ((SELECT id FROM faculties WHERE code = 'PASCA'), 'S2', 'Ilmu Hukum'),
    ((SELECT id FROM faculties WHERE code = 'PASCA'), 'S2', 'Akuntansi'),
    ((SELECT id FROM faculties WHERE code = 'PASCA'), 'S2', 'Teknik Informatika')
ON CONFLICT (faculty_id, degree, name) DO NOTHING;

-- ============================================================================
-- 3. 40 TOPICS (15 CROSS-MAJOR GENERAL + 25 PRODI-SPECIFIC)
-- ============================================================================
INSERT INTO topics (name, category, major_id) VALUES
    -- Cross-major general topics (major_id IS NULL)
    ('Statistika', 'Umum Lintas Jurusan', NULL),
    ('Metode Penelitian', 'Umum Lintas Jurusan', NULL),
    ('Skripsi & Tugas Akhir', 'Umum Lintas Jurusan', NULL),
    ('Bahasa Inggris Akademik', 'Umum Lintas Jurusan', NULL),
    ('Excel & Pengolahan Data', 'Umum Lintas Jurusan', NULL),
    ('Public Speaking & Presentasi', 'Umum Lintas Jurusan', NULL),
    ('UI/UX Design', 'Umum Lintas Jurusan', NULL),
    ('Pemrograman Web', 'Umum Lintas Jurusan', NULL),
    ('Kewirausahaan & Business Plan', 'Umum Lintas Jurusan', NULL),
    ('Hukum Bisnis & Kontrak', 'Umum Lintas Jurusan', NULL),
    ('Karya Tulis Ilmiah & PKM', 'Umum Lintas Jurusan', NULL),
    ('Manajemen Proyek & Agile', 'Umum Lintas Jurusan', NULL),
    ('Analisis Data dengan Python', 'Umum Lintas Jurusan', NULL),
    ('Literasi Keuangan & Investasi', 'Umum Lintas Jurusan', NULL),
    ('Penulisan Akademik & Sitasi', 'Umum Lintas Jurusan', NULL),

    -- Prodi-specific topics
    ('Struktur Data & Algoritma', 'Teknologi & Pemrograman', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Informatika' LIMIT 1)),
    ('Basis Data & SQL', 'Teknologi & Pemrograman', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Informatika' LIMIT 1)),
    ('Kecerdasan Buatan & Machine Learning', 'Teknologi & Pemrograman', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Informatika' LIMIT 1)),
    ('Jaringan Komputer & Keamanan Siber', 'Teknologi & Pemrograman', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Informatika' LIMIT 1)),
    ('Mobile App Development', 'Teknologi & Pemrograman', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Informatika' LIMIT 1)),
    ('Analisis & Perancangan Sistem Informasi', 'Teknologi & Pemrograman', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Sistem Informasi' LIMIT 1)),
    ('Enterprise Resource Planning', 'Teknologi & Pemrograman', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Sistem Informasi' LIMIT 1)),
    ('Akuntansi Keuangan Menengah', 'Bisnis & Ekonomi', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Akuntansi' LIMIT 1)),
    ('Perpajakan & Pelaporan SPT', 'Bisnis & Ekonomi', (SELECT id FROM majors WHERE degree = 'D4' AND name = 'Akuntansi Perpajakan' LIMIT 1)),
    ('Manajemen Pemasaran Digital', 'Bisnis & Ekonomi', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Manajemen' LIMIT 1)),
    ('Manajemen Sumber Daya Manusia', 'Bisnis & Ekonomi', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Manajemen' LIMIT 1)),
    ('Manajemen Keuangan & Valuasi', 'Bisnis & Ekonomi', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Manajemen' LIMIT 1)),
    ('Hukum Perdata & Perikatan', 'Hukum & Sosial', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Ilmu Hukum' LIMIT 1)),
    ('Hukum Pidana & Acara Pidana', 'Hukum & Sosial', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Ilmu Hukum' LIMIT 1)),
    ('Riset Operasi & Optimasi Industri', 'Teknik & Rekayasa', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Industri' LIMIT 1)),
    ('Ergonomi & Sistem Kerja', 'Teknik & Rekayasa', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Industri' LIMIT 1)),
    ('Sistem Kendali & Mikrokontroler', 'Teknik & Rekayasa', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Elektro' LIMIT 1)),
    ('Desain Mekanikal & CAD', 'Teknik & Rekayasa', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Mesin' LIMIT 1)),
    ('Termodinamika & Proses Kimia', 'Teknik & Rekayasa', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Kimia' LIMIT 1)),
    ('Branding & Desain Grafis', 'Desain & Komunikasi', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Desain Komunikasi Visual' LIMIT 1)),
    ('Produksi Konten & Jurnalistik Digital', 'Desain & Komunikasi', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Ilmu Komunikasi' LIMIT 1)),
    ('Metodologi Pembelajaran & Kurikulum', 'Pendidikan & Bahasa', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Pendidikan Guru Sekolah Dasar' LIMIT 1)),
    ('Academic Writing & TOEFL Prep', 'Pendidikan & Bahasa', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Sastra Inggris' LIMIT 1)),
    ('Kalkulus & Aljabar Linear', 'Sains & Matematika', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Matematika' LIMIT 1)),
    ('Ekonomi & Keuangan Syariah', 'Keislaman & Ekonomi', (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Ekonomi Syariah' LIMIT 1))
ON CONFLICT (name) DO NOTHING;

-- ============================================================================
-- 4. DEMO ACCOUNTS (1 MITRA ADMIN + 8 STUDENTS ACROSS FACULTIES/CAMPUSES)
-- Demo Admin Password  : AdminUnpam123!
-- Demo Student Password: Unpam123!
-- ============================================================================
INSERT INTO users (
    id, email, password_hash, full_name, nim, major_id, campus, class_type,
    semester, bio, active_modes, is_verified, role, reliability_score
) VALUES
(
    '10000000-0000-4000-8000-000000000001',
    'admin@unpampride.id',
    '$2b$12$8Mlkhqkva.b3eejyKJMfYOEzeJQfnTsDA9aJZEFE5fJP2r49M6qw.',
    'Mitra Kemahasiswaan UNPAM',
    '000000000001',
    (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Informatika' LIMIT 1),
    'Viktor',
    'Reguler A',
    8,
    'Akun pengelola monitoring kolaborasi akademik, verifikasi KTM, dan moderasi UNPAM PRIDE.',
    ARRAY['study', 'project', 'connect']::TEXT[],
    TRUE,
    'mitra_admin',
    1.0
),
(
    '10000000-0000-4000-8000-000000000101',
    'rafi.pratama@student.unpampride.id',
    '$2b$12$d./6HpUAuea3l9UlzgMtIO0achILm2LqvT546EizBWYOwkckN0gUK',
    'Rafi Pratama',
    '221011400101',
    (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Informatika' LIMIT 1),
    'Viktor',
    'Reguler A',
    5,
    'Fokus di backend Python dan arsitektur web. Sedang mendalami Statistika dan Metode Penelitian untuk persiapan proposal skripsi.',
    ARRAY['study', 'project', 'connect']::TEXT[],
    TRUE,
    'student',
    0.96
),
(
    '10000000-0000-4000-8000-000000000102',
    'nadia.kusuma@student.unpampride.id',
    '$2b$12$d./6HpUAuea3l9UlzgMtIO0achILm2LqvT546EizBWYOwkckN0gUK',
    'Nadia Kusuma',
    '221010500202',
    (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Manajemen' LIMIT 1),
    'Pusat',
    'Reguler A',
    5,
    'Aktif di kompetisi Business Plan dan riset pemasaran digital. Senang bertukar ilmu strategi bisnis dan pengolahan data Excel.',
    ARRAY['study', 'project']::TEXT[],
    TRUE,
    'student',
    0.94
),
(
    '10000000-0000-4000-8000-000000000103',
    'dimas.wijaya@student.unpampride.id',
    '$2b$12$d./6HpUAuea3l9UlzgMtIO0achILm2LqvT546EizBWYOwkckN0gUK',
    'Dimas Wijaya',
    '211011200303',
    (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Akuntansi' LIMIT 1),
    'Viktor',
    'Reguler B',
    7,
    'Mahasiswa kelas malam yang bekerja di bidang finance. Mencari partner diskusi skripsi akuntansi dan analisis data Python.',
    ARRAY['study', 'connect']::TEXT[],
    TRUE,
    'student',
    0.91
),
(
    '10000000-0000-4000-8000-000000000104',
    'alyssa.putri@student.unpampride.id',
    '$2b$12$d./6HpUAuea3l9UlzgMtIO0achILm2LqvT546EizBWYOwkckN0gUK',
    'Alyssa Putri',
    '231012100404',
    (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Desain Komunikasi Visual' LIMIT 1),
    'Witana Harja',
    'Reguler A',
    3,
    'Desainer UI/UX dan visual branding. Terbuka gabung tim lomba PKM atau proyek aplikasi kampus lintas jurusan.',
    ARRAY['project', 'connect']::TEXT[],
    TRUE,
    'student',
    0.95
),
(
    '10000000-0000-4000-8000-000000000105',
    'bagas.santoso@student.unpampride.id',
    '$2b$12$d./6HpUAuea3l9UlzgMtIO0achILm2LqvT546EizBWYOwkckN0gUK',
    'Bagas Santoso',
    '221010800505',
    (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Teknik Industri' LIMIT 1),
    'Viktor',
    'Reguler B',
    5,
    'Tertarik optimasi proses, riset operasi, dan integrasi IoT manufaktur. Mencari kolaborator dari Elektro dan Informatika.',
    ARRAY['study', 'project']::TEXT[],
    FALSE,
    'student',
    0.88
),
(
    '10000000-0000-4000-8000-000000000106',
    'siti.rahmawati@student.unpampride.id',
    '$2b$12$d./6HpUAuea3l9UlzgMtIO0achILm2LqvT546EizBWYOwkckN0gUK',
    'Siti Rahmawati',
    '211010200606',
    (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Ilmu Hukum' LIMIT 1),
    'Pusat',
    'Reguler C',
    7,
    'Konsentrasi Hukum Bisnis dan regulasi digital. Siap membantu riset legal untuk tim startup mahasiswa dan diskusi Metopen.',
    ARRAY['study', 'project', 'connect']::TEXT[],
    TRUE,
    'student',
    0.93
),
(
    '10000000-0000-4000-8000-000000000107',
    'fajar.nugroho@student.unpampride.id',
    '$2b$12$d./6HpUAuea3l9UlzgMtIO0achILm2LqvT546EizBWYOwkckN0gUK',
    'Fajar Nugroho',
    '221011500707',
    (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Sistem Informasi' LIMIT 1),
    'Serang',
    'Reguler A',
    5,
    'Mahasiswa Kampus Serang yang aktif membangun proyek web dan analisis sistem. Mencari partner belajar SQL dan UI/UX.',
    ARRAY['study', 'project', 'connect']::TEXT[],
    FALSE,
    'student',
    0.90
),
(
    '10000000-0000-4000-8000-000000000108',
    'clara.lestari@student.unpampride.id',
    '$2b$12$d./6HpUAuea3l9UlzgMtIO0achILm2LqvT546EizBWYOwkckN0gUK',
    'Clara Lestari',
    '231011600808',
    (SELECT id FROM majors WHERE degree = 'S1' AND name = 'Sastra Inggris' LIMIT 1),
    'Witana Harja',
    'Reguler C',
    3,
    'Pengajar paruh waktu bahasa Inggris. Suka berbagi materi TOEFL dan academic writing, sambil belajar public speaking dan Excel.',
    ARRAY['study', 'connect']::TEXT[],
    TRUE,
    'student',
    0.97
)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 5. USER TOPICS (SEEKING / OFFERING / INTEREST FOR MATCHMAKING)
-- ============================================================================
INSERT INTO user_topics (user_id, topic_id, relation_type, proficiency_level) VALUES
    -- Rafi (TI, Viktor)
    ('10000000-0000-4000-8000-000000000101', (SELECT id FROM topics WHERE name = 'Pemrograman Web'), 'offering', 5),
    ('10000000-0000-4000-8000-000000000101', (SELECT id FROM topics WHERE name = 'Basis Data & SQL'), 'offering', 4),
    ('10000000-0000-4000-8000-000000000101', (SELECT id FROM topics WHERE name = 'Metode Penelitian'), 'seeking', 2),
    ('10000000-0000-4000-8000-000000000101', (SELECT id FROM topics WHERE name = 'Statistika'), 'seeking', 2),
    ('10000000-0000-4000-8000-000000000101', (SELECT id FROM topics WHERE name = 'UI/UX Design'), 'interest', 3),

    -- Nadia (Manajemen, Pusat)
    ('10000000-0000-4000-8000-000000000102', (SELECT id FROM topics WHERE name = 'Kewirausahaan & Business Plan'), 'offering', 5),
    ('10000000-0000-4000-8000-000000000102', (SELECT id FROM topics WHERE name = 'Manajemen Pemasaran Digital'), 'offering', 4),
    ('10000000-0000-4000-8000-000000000102', (SELECT id FROM topics WHERE name = 'Statistika'), 'offering', 4),
    ('10000000-0000-4000-8000-000000000102', (SELECT id FROM topics WHERE name = 'Excel & Pengolahan Data'), 'seeking', 3),
    ('10000000-0000-4000-8000-000000000102', (SELECT id FROM topics WHERE name = 'Pemrograman Web'), 'seeking', 1),

    -- Dimas (Akuntansi, Viktor, Reg B)
    ('10000000-0000-4000-8000-000000000103', (SELECT id FROM topics WHERE name = 'Akuntansi Keuangan Menengah'), 'offering', 5),
    ('10000000-0000-4000-8000-000000000103', (SELECT id FROM topics WHERE name = 'Excel & Pengolahan Data'), 'offering', 5),
    ('10000000-0000-4000-8000-000000000103', (SELECT id FROM topics WHERE name = 'Skripsi & Tugas Akhir'), 'seeking', 2),
    ('10000000-0000-4000-8000-000000000103', (SELECT id FROM topics WHERE name = 'Analisis Data dengan Python'), 'seeking', 2),
    ('10000000-0000-4000-8000-000000000103', (SELECT id FROM topics WHERE name = 'Literasi Keuangan & Investasi'), 'interest', 4),

    -- Alyssa (DKV, Witana Harja)
    ('10000000-0000-4000-8000-000000000104', (SELECT id FROM topics WHERE name = 'UI/UX Design'), 'offering', 5),
    ('10000000-0000-4000-8000-000000000104', (SELECT id FROM topics WHERE name = 'Branding & Desain Grafis'), 'offering', 5),
    ('10000000-0000-4000-8000-000000000104', (SELECT id FROM topics WHERE name = 'Pemrograman Web'), 'seeking', 2),
    ('10000000-0000-4000-8000-000000000104', (SELECT id FROM topics WHERE name = 'Public Speaking & Presentasi'), 'interest', 3),

    -- Bagas (Teknik Industri, Viktor, Reg B)
    ('10000000-0000-4000-8000-000000000105', (SELECT id FROM topics WHERE name = 'Riset Operasi & Optimasi Industri'), 'offering', 4),
    ('10000000-0000-4000-8000-000000000105', (SELECT id FROM topics WHERE name = 'Statistika'), 'offering', 4),
    ('10000000-0000-4000-8000-000000000105', (SELECT id FROM topics WHERE name = 'Analisis Data dengan Python'), 'seeking', 2),
    ('10000000-0000-4000-8000-000000000105', (SELECT id FROM topics WHERE name = 'Sistem Kendali & Mikrokontroler'), 'seeking', 2),

    -- Siti (Ilmu Hukum, Pusat, Reg C)
    ('10000000-0000-4000-8000-000000000106', (SELECT id FROM topics WHERE name = 'Hukum Bisnis & Kontrak'), 'offering', 5),
    ('10000000-0000-4000-8000-000000000106', (SELECT id FROM topics WHERE name = 'Metode Penelitian'), 'offering', 4),
    ('10000000-0000-4000-8000-000000000106', (SELECT id FROM topics WHERE name = 'Skripsi & Tugas Akhir'), 'seeking', 3),
    ('10000000-0000-4000-8000-000000000106', (SELECT id FROM topics WHERE name = 'Public Speaking & Presentasi'), 'interest', 4),

    -- Fajar (Sistem Informasi, Serang)
    ('10000000-0000-4000-8000-000000000107', (SELECT id FROM topics WHERE name = 'Analisis & Perancangan Sistem Informasi'), 'offering', 4),
    ('10000000-0000-4000-8000-000000000107', (SELECT id FROM topics WHERE name = 'Pemrograman Web'), 'seeking', 3),
    ('10000000-0000-4000-8000-000000000107', (SELECT id FROM topics WHERE name = 'Basis Data & SQL'), 'seeking', 2),
    ('10000000-0000-4000-8000-000000000107', (SELECT id FROM topics WHERE name = 'UI/UX Design'), 'interest', 3),

    -- Clara (Sastra Inggris, Witana Harja, Reg C)
    ('10000000-0000-4000-8000-000000000108', (SELECT id FROM topics WHERE name = 'Bahasa Inggris Akademik'), 'offering', 5),
    ('10000000-0000-4000-8000-000000000108', (SELECT id FROM topics WHERE name = 'Academic Writing & TOEFL Prep'), 'offering', 5),
    ('10000000-0000-4000-8000-000000000108', (SELECT id FROM topics WHERE name = 'Excel & Pengolahan Data'), 'seeking', 2),
    ('10000000-0000-4000-8000-000000000108', (SELECT id FROM topics WHERE name = 'Public Speaking & Presentasi'), 'interest', 4)
ON CONFLICT (user_id, topic_id, relation_type) DO NOTHING;

-- ============================================================================
-- 6. AVAILABILITY SLOTS
-- ============================================================================
INSERT INTO availability_slots (user_id, day_of_week, time_block, mode_pref) VALUES
    ('10000000-0000-4000-8000-000000000101', 'selasa', 'sore', 'hybrid'),
    ('10000000-0000-4000-8000-000000000101', 'kamis', 'malam', 'online'),
    ('10000000-0000-4000-8000-000000000101', 'sabtu', 'pagi', 'offline'),

    ('10000000-0000-4000-8000-000000000102', 'selasa', 'sore', 'hybrid'),
    ('10000000-0000-4000-8000-000000000102', 'rabu', 'siang', 'offline'),
    ('10000000-0000-4000-8000-000000000102', 'sabtu', 'pagi', 'hybrid'),

    ('10000000-0000-4000-8000-000000000103', 'kamis', 'malam', 'online'),
    ('10000000-0000-4000-8000-000000000103', 'jumat', 'malam', 'online'),
    ('10000000-0000-4000-8000-000000000103', 'sabtu', 'pagi', 'offline'),

    ('10000000-0000-4000-8000-000000000104', 'senin', 'sore', 'hybrid'),
    ('10000000-0000-4000-8000-000000000104', 'selasa', 'sore', 'online'),
    ('10000000-0000-4000-8000-000000000104', 'sabtu', 'siang', 'hybrid'),

    ('10000000-0000-4000-8000-000000000105', 'kamis', 'malam', 'online'),
    ('10000000-0000-4000-8000-000000000105', 'sabtu', 'pagi', 'offline'),
    ('10000000-0000-4000-8000-000000000105', 'minggu', 'siang', 'hybrid'),

    ('10000000-0000-4000-8000-000000000106', 'sabtu', 'pagi', 'offline'),
    ('10000000-0000-4000-8000-000000000106', 'sabtu', 'sore', 'hybrid'),
    ('10000000-0000-4000-8000-000000000106', 'minggu', 'pagi', 'online'),

    ('10000000-0000-4000-8000-000000000107', 'selasa', 'sore', 'online'),
    ('10000000-0000-4000-8000-000000000107', 'kamis', 'malam', 'online'),
    ('10000000-0000-4000-8000-000000000107', 'minggu', 'sore', 'online'),

    ('10000000-0000-4000-8000-000000000108', 'sabtu', 'siang', 'online'),
    ('10000000-0000-4000-8000-000000000108', 'minggu', 'pagi', 'online'),
    ('10000000-0000-4000-8000-000000000108', 'minggu', 'sore', 'hybrid')
ON CONFLICT (user_id, day_of_week, time_block) DO NOTHING;

-- ============================================================================
-- 7. 4 OPEN STUDY PODS + 3 MULTI-ROLE PROJECT HUB TEAMS + 1 DIRECT ROOM
-- ============================================================================
INSERT INTO rooms (id, type, title, description, campus, max_members, join_policy, status, created_by) VALUES
    -- 4 Open Study Pods (instant join)
    (
        '20000000-0000-4000-8000-000000000101',
        'study_pod',
        'Klinik Metode Penelitian & Proposal Skripsi',
        'Ruang diskusi lintas jurusan untuk membedah latar belakang, research gap, tinjauan pustaka, dan rancangan instrumen penelitian.',
        'Viktor',
        5,
        'instant',
        'open',
        '10000000-0000-4000-8000-000000000101'
    ),
    (
        '20000000-0000-4000-8000-000000000102',
        'study_pod',
        'Ngoding Bareng Fullstack Web & SQL',
        'Sesi peer-learning santai membahas REST API, relasi tabel PostgreSQL, dan integrasi frontend modern untuk tugas kuliah maupun portofolio.',
        'Viktor',
        4,
        'instant',
        'open',
        '10000000-0000-4000-8000-000000000101'
    ),
    (
        '20000000-0000-4000-8000-000000000103',
        'study_pod',
        'Bedah Soal Statistika & Excel Data Bisnis',
        'Latihan rutin uji hipotesis, regresi, pivot table, dan visualisasi data untuk mahasiswa FEB, FT, maupun prodi lain.',
        'Pusat',
        5,
        'instant',
        'open',
        '10000000-0000-4000-8000-000000000102'
    ),
    (
        '20000000-0000-4000-8000-000000000104',
        'study_pod',
        'English Speaking & TOEFL Weekend Club',
        'Latihan conversation akademik, review essay berbahasa Inggris, dan simulasi soal TOEFL bersama mahasiswa lintas fakultas.',
        'Online',
        5,
        'instant',
        'open',
        '10000000-0000-4000-8000-000000000108'
    ),

    -- 3 Multi-Role Project Hub Teams (approval required)
    (
        '20000000-0000-4000-8000-000000000201',
        'project_team',
        'Tim PKM-KC Aplikasi Smart Campus UNPAM',
        'Membangun purwarupa aplikasi kolaborasi dan peta layanan mahasiswa UNPAM untuk pengajuan hibah PKM-KC tingkat nasional.',
        'Viktor',
        5,
        'approval',
        'open',
        '10000000-0000-4000-8000-000000000101'
    ),
    (
        '20000000-0000-4000-8000-000000000202',
        'project_team',
        'Tim Lomba Business Plan Nasional Fintech UMKM',
        'Menyusun model bisnis, proyeksi keuangan, dan kajian regulasi solusi pembiayaan mikro berbasis komunitas kampus.',
        'Pusat',
        4,
        'approval',
        'open',
        '10000000-0000-4000-8000-000000000102'
    ),
    (
        '20000000-0000-4000-8000-000000000203',
        'project_team',
        'Proyek Monitoring Energi IoT & Dashboard Web',
        'Kolaborasi lintas prodi Teknik Industri, Elektro, dan Informatika untuk pemantauan konsumsi listrik gedung secara real-time.',
        'Viktor',
        4,
        'approval',
        'open',
        '10000000-0000-4000-8000-000000000105'
    ),

    -- 1 Sample Direct Room (Rafi <-> Nadia)
    (
        '20000000-0000-4000-8000-000000000301',
        'direct',
        'Diskusi Statistika & Pemrograman Web',
        'Ruang kolaborasi 1-on-1 antara Rafi Pratama dan Nadia Kusuma.',
        'Viktor',
        2,
        'approval',
        'open',
        '10000000-0000-4000-8000-000000000101'
    )
ON CONFLICT (id) DO NOTHING;

-- Room Topics
INSERT INTO room_topics (room_id, topic_id) VALUES
    ('20000000-0000-4000-8000-000000000101', (SELECT id FROM topics WHERE name = 'Metode Penelitian')),
    ('20000000-0000-4000-8000-000000000101', (SELECT id FROM topics WHERE name = 'Skripsi & Tugas Akhir')),
    ('20000000-0000-4000-8000-000000000101', (SELECT id FROM topics WHERE name = 'Statistika')),

    ('20000000-0000-4000-8000-000000000102', (SELECT id FROM topics WHERE name = 'Pemrograman Web')),
    ('20000000-0000-4000-8000-000000000102', (SELECT id FROM topics WHERE name = 'Basis Data & SQL')),
    ('20000000-0000-4000-8000-000000000102', (SELECT id FROM topics WHERE name = 'Struktur Data & Algoritma')),

    ('20000000-0000-4000-8000-000000000103', (SELECT id FROM topics WHERE name = 'Statistika')),
    ('20000000-0000-4000-8000-000000000103', (SELECT id FROM topics WHERE name = 'Excel & Pengolahan Data')),
    ('20000000-0000-4000-8000-000000000103', (SELECT id FROM topics WHERE name = 'Analisis Data dengan Python')),

    ('20000000-0000-4000-8000-000000000104', (SELECT id FROM topics WHERE name = 'Bahasa Inggris Akademik')),
    ('20000000-0000-4000-8000-000000000104', (SELECT id FROM topics WHERE name = 'Academic Writing & TOEFL Prep')),
    ('20000000-0000-4000-8000-000000000104', (SELECT id FROM topics WHERE name = 'Public Speaking & Presentasi')),

    ('20000000-0000-4000-8000-000000000201', (SELECT id FROM topics WHERE name = 'Pemrograman Web')),
    ('20000000-0000-4000-8000-000000000201', (SELECT id FROM topics WHERE name = 'UI/UX Design')),
    ('20000000-0000-4000-8000-000000000201', (SELECT id FROM topics WHERE name = 'Karya Tulis Ilmiah & PKM')),

    ('20000000-0000-4000-8000-000000000202', (SELECT id FROM topics WHERE name = 'Kewirausahaan & Business Plan')),
    ('20000000-0000-4000-8000-000000000202', (SELECT id FROM topics WHERE name = 'Manajemen Keuangan & Valuasi')),
    ('20000000-0000-4000-8000-000000000202', (SELECT id FROM topics WHERE name = 'Hukum Bisnis & Kontrak')),

    ('20000000-0000-4000-8000-000000000203', (SELECT id FROM topics WHERE name = 'Riset Operasi & Optimasi Industri')),
    ('20000000-0000-4000-8000-000000000203', (SELECT id FROM topics WHERE name = 'Sistem Kendali & Mikrokontroler')),
    ('20000000-0000-4000-8000-000000000203', (SELECT id FROM topics WHERE name = 'Pemrograman Web'))
ON CONFLICT (room_id, topic_id) DO NOTHING;

-- Project Roles (Multi-Role Teams)
INSERT INTO project_roles (id, room_id, role_name, topic_id, quota, filled_count) VALUES
    -- Project 1: PKM-KC Smart Campus
    ('30000000-0000-4000-8000-000000000101', '20000000-0000-4000-8000-000000000201', 'Backend & API Engineer (TI)', (SELECT id FROM topics WHERE name = 'Pemrograman Web'), 1, 1),
    ('30000000-0000-4000-8000-000000000102', '20000000-0000-4000-8000-000000000201', 'UI/UX Designer (DKV)', (SELECT id FROM topics WHERE name = 'UI/UX Design'), 1, 1),
    ('30000000-0000-4000-8000-000000000103', '20000000-0000-4000-8000-000000000201', 'Business & Riset Produk (Manajemen)', (SELECT id FROM topics WHERE name = 'Kewirausahaan & Business Plan'), 1, 0),
    ('30000000-0000-4000-8000-000000000104', '20000000-0000-4000-8000-000000000201', 'Data Analyst & Evaluasi', (SELECT id FROM topics WHERE name = 'Statistika'), 1, 0),

    -- Project 2: Business Plan Fintech UMKM
    ('30000000-0000-4000-8000-000000000201', '20000000-0000-4000-8000-000000000202', 'Business Strategist (Manajemen)', (SELECT id FROM topics WHERE name = 'Kewirausahaan & Business Plan'), 1, 1),
    ('30000000-0000-4000-8000-000000000202', '20000000-0000-4000-8000-000000000202', 'Financial Modeler (Akuntansi)', (SELECT id FROM topics WHERE name = 'Manajemen Keuangan & Valuasi'), 1, 0),
    ('30000000-0000-4000-8000-000000000203', '20000000-0000-4000-8000-000000000202', 'Legal & Regulasi Fintech (Hukum)', (SELECT id FROM topics WHERE name = 'Hukum Bisnis & Kontrak'), 1, 0),
    ('30000000-0000-4000-8000-000000000204', '20000000-0000-4000-8000-000000000202', 'Pitch Deck & Visual Designer', (SELECT id FROM topics WHERE name = 'Branding & Desain Grafis'), 1, 0),

    -- Project 3: IoT Energy Monitoring
    ('30000000-0000-4000-8000-000000000301', '20000000-0000-4000-8000-000000000203', 'System Analyst (Teknik Industri)', (SELECT id FROM topics WHERE name = 'Riset Operasi & Optimasi Industri'), 1, 1),
    ('30000000-0000-4000-8000-000000000302', '20000000-0000-4000-8000-000000000203', 'IoT & Mikrokontroler (Teknik Elektro)', (SELECT id FROM topics WHERE name = 'Sistem Kendali & Mikrokontroler'), 1, 0),
    ('30000000-0000-4000-8000-000000000303', '20000000-0000-4000-8000-000000000203', 'Frontend & Dashboard Engineer', (SELECT id FROM topics WHERE name = 'Pemrograman Web'), 1, 0)
ON CONFLICT (id) DO NOTHING;

-- Room Members
INSERT INTO room_members (room_id, user_id, role_label, member_role) VALUES
    -- Pod 1
    ('20000000-0000-4000-8000-000000000101', '10000000-0000-4000-8000-000000000101', 'Host Pod', 'owner'),
    ('20000000-0000-4000-8000-000000000101', '10000000-0000-4000-8000-000000000103', 'Anggota', 'member'),
    ('20000000-0000-4000-8000-000000000101', '10000000-0000-4000-8000-000000000106', 'Anggota', 'member'),
    -- Pod 2
    ('20000000-0000-4000-8000-000000000102', '10000000-0000-4000-8000-000000000101', 'Host Pod', 'owner'),
    ('20000000-0000-4000-8000-000000000102', '10000000-0000-4000-8000-000000000107', 'Anggota', 'member'),
    -- Pod 3
    ('20000000-0000-4000-8000-000000000103', '10000000-0000-4000-8000-000000000102', 'Host Pod', 'owner'),
    ('20000000-0000-4000-8000-000000000103', '10000000-0000-4000-8000-000000000105', 'Anggota', 'member'),
    -- Pod 4
    ('20000000-0000-4000-8000-000000000104', '10000000-0000-4000-8000-000000000108', 'Host Pod', 'owner'),
    ('20000000-0000-4000-8000-000000000104', '10000000-0000-4000-8000-000000000104', 'Anggota', 'member'),
    -- Project 1
    ('20000000-0000-4000-8000-000000000201', '10000000-0000-4000-8000-000000000101', 'Backend & API Engineer (TI)', 'owner'),
    ('20000000-0000-4000-8000-000000000201', '10000000-0000-4000-8000-000000000104', 'UI/UX Designer (DKV)', 'member'),
    -- Project 2
    ('20000000-0000-4000-8000-000000000202', '10000000-0000-4000-8000-000000000102', 'Business Strategist (Manajemen)', 'owner'),
    -- Project 3
    ('20000000-0000-4000-8000-000000000203', '10000000-0000-4000-8000-000000000105', 'System Analyst (Teknik Industri)', 'owner'),
    -- Direct Room
    ('20000000-0000-4000-8000-000000000301', '10000000-0000-4000-8000-000000000101', 'Partner Belajar', 'owner'),
    ('20000000-0000-4000-8000-000000000301', '10000000-0000-4000-8000-000000000102', 'Partner Belajar', 'member')
ON CONFLICT (room_id, user_id) DO NOTHING;

-- ============================================================================
-- 8. INITIAL ICEBREAKER AGENDA MESSAGES, SAMPLE CHAT, SESSIONS & PEER REVIEW
-- ============================================================================
INSERT INTO messages (id, room_id, sender_id, message_type, content) VALUES
    (
        '40000000-0000-4000-8000-000000000101',
        '20000000-0000-4000-8000-000000000101',
        NULL,
        'system_agenda',
        'Agenda Awal Study Pod (45 Menit): 1) Perkenalan topik skripsi masing-masing (10 menit), 2) Bedah rumusan masalah dan metode pengumpulan data (25 menit), 3) Sepakati target revisi pekan ini (10 menit). Prompt pembuka: Bab apa yang paling bikin macet minggu ini?'
    ),
    (
        '40000000-0000-4000-8000-000000000102',
        '20000000-0000-4000-8000-000000000101',
        '10000000-0000-4000-8000-000000000101',
        'text',
        'Halo semuanya, Sabtu pagi kita ketemu di Perpus Kampus Viktor Lt. 2 ya buat review Bab 1 dan metodologi.'
    ),
    (
        '40000000-0000-4000-8000-000000000103',
        '20000000-0000-4000-8000-000000000201',
        NULL,
        'system_agenda',
        'Agenda Kickoff Tim Proyek (45 Menit): 1) Selaraskan scope produk PKM-KC (15 menit), 2) Pembagian tugas per role dan target sprint 1 (20 menit), 3) Tentukan jadwal sinkronisasi mingguan (10 menit).'
    ),
    (
        '40000000-0000-4000-8000-000000000104',
        '20000000-0000-4000-8000-000000000301',
        NULL,
        'system_agenda',
        'Kesamaan Topik Terdeteksi: Statistika & Pemrograman Web. Rekomendasi sesi 45 menit: 20 menit saling berbagi materi inti + 20 menit latihan kasus + 5 menit rangkuman tindak lanjut.'
    ),
    (
        '40000000-0000-4000-8000-000000000105',
        '20000000-0000-4000-8000-000000000301',
        '10000000-0000-4000-8000-000000000102',
        'text',
        'Hai Rafi, aku bisa bantu jelasin uji validitas dan reliabilitas statistika, nanti boleh tukar ilmu dasar REST API juga ya.'
    )
ON CONFLICT (id) DO NOTHING;

-- Sample Study Sessions (1 completed for review + 2 upcoming)
INSERT INTO study_sessions (
    id, room_id, title, scheduled_at, duration_mins, meeting_type, meeting_location, status, created_by
) VALUES
    (
        '50000000-0000-4000-8000-000000000101',
        '20000000-0000-4000-8000-000000000301',
        'Tukar Ilmu: Uji Hipotesis Statistika & Dasar API',
        NOW() - INTERVAL '2 days',
        60,
        'gmeet',
        'https://meet.google.com/unpam-pride-demo1',
        'completed',
        '10000000-0000-4000-8000-000000000101'
    ),
    (
        '50000000-0000-4000-8000-000000000102',
        '20000000-0000-4000-8000-000000000101',
        'Review Bab 1 & Metodologi Penelitian',
        NOW() + INTERVAL '2 days',
        90,
        'campus',
        'Perpustakaan Kampus Viktor Lt. 2 - Meja Diskusi B',
        'scheduled',
        '10000000-0000-4000-8000-000000000101'
    ),
    (
        '50000000-0000-4000-8000-000000000103',
        '20000000-0000-4000-8000-000000000201',
        'Sprint Planning UI/UX & Backend PKM-KC',
        NOW() + INTERVAL '4 days',
        60,
        'gmeet',
        'https://meet.google.com/unpam-pride-pkm',
        'scheduled',
        '10000000-0000-4000-8000-000000000101'
    )
ON CONFLICT (id) DO NOTHING;

-- Sample Peer Reviews on the Completed Session
INSERT INTO peer_reviews (id, session_id, reviewer_id, reviewee_id, rating, tags, comment) VALUES
    (
        '60000000-0000-4000-8000-000000000101',
        '50000000-0000-4000-8000-000000000101',
        '10000000-0000-4000-8000-000000000101',
        '10000000-0000-4000-8000-000000000102',
        5,
        ARRAY['Penjelasannya enak', 'Tepat waktu', 'Komunikatif']::TEXT[],
        'Penjelasan uji validitas sangat runtut dan mudah dipahami.'
    ),
    (
        '60000000-0000-4000-8000-000000000102',
        '50000000-0000-4000-8000-000000000101',
        '10000000-0000-4000-8000-000000000102',
        '10000000-0000-4000-8000-000000000101',
        5,
        ARRAY['Penjelasannya enak', 'Sabar membimbing']::TEXT[],
        'Sangat terbantu memahami alur API dan struktur database.'
    )
ON CONFLICT (session_id, reviewer_id, reviewee_id) DO NOTHING;
