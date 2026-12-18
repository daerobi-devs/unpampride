-- UNPAM PRIDE Database Schema (db_unpampride)
-- Idempotent DDL for PostgreSQL 14+ (uses built-in gen_random_uuid())

-- 1. Academic Catalog: Faculties & Majors
CREATE TABLE IF NOT EXISTS faculties (
    id SERIAL PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL
);

CREATE TABLE IF NOT EXISTS majors (
    id SERIAL PRIMARY KEY,
    faculty_id INT NOT NULL REFERENCES faculties(id) ON DELETE CASCADE,
    degree VARCHAR(10) NOT NULL,
    name VARCHAR(150) NOT NULL,
    UNIQUE (faculty_id, degree, name)
);

-- 2. Users (Unified Auth Source of Truth)
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT,
    google_id VARCHAR(255) UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    nim VARCHAR(30) UNIQUE,
    major_id INT REFERENCES majors(id) ON DELETE SET NULL,
    campus VARCHAR(50),
    class_type VARCHAR(30),
    semester INT CHECK (semester IS NULL OR (semester >= 1 AND semester <= 14)),
    bio TEXT NOT NULL DEFAULT '',
    avatar_path TEXT,
    active_modes TEXT[] NOT NULL DEFAULT ARRAY['study']::TEXT[],
    is_verified BOOLEAN NOT NULL DEFAULT FALSE,
    role VARCHAR(30) NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'mitra_admin')),
    reliability_score DOUBLE PRECISION NOT NULL DEFAULT 1.0 CHECK (reliability_score >= 0.0 AND reliability_score <= 1.0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Topics & User Topic Preferences
CREATE TABLE IF NOT EXISTS topics (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL UNIQUE,
    category VARCHAR(80) NOT NULL,
    major_id INT REFERENCES majors(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS user_topics (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id INT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    relation_type VARCHAR(20) NOT NULL CHECK (relation_type IN ('seeking', 'offering', 'interest')),
    proficiency_level INT NOT NULL DEFAULT 3 CHECK (proficiency_level >= 1 AND proficiency_level <= 5),
    PRIMARY KEY (user_id, topic_id, relation_type)
);

-- 4. Availability Slots
CREATE TABLE IF NOT EXISTS availability_slots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    day_of_week VARCHAR(20) NOT NULL CHECK (day_of_week IN ('senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu', 'minggu')),
    time_block VARCHAR(20) NOT NULL CHECK (time_block IN ('pagi', 'siang', 'sore', 'malam')),
    mode_pref VARCHAR(20) NOT NULL DEFAULT 'hybrid' CHECK (mode_pref IN ('online', 'offline', 'hybrid')),
    UNIQUE (user_id, day_of_week, time_block)
);

-- 5. Rooms, Study Pods, Project Hub & Membership
CREATE TABLE IF NOT EXISTS rooms (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(20) NOT NULL CHECK (type IN ('direct', 'study_pod', 'project_team')),
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    campus VARCHAR(50),
    max_members INT NOT NULL DEFAULT 5 CHECK (max_members >= 2 AND max_members <= 20),
    join_policy VARCHAR(20) NOT NULL DEFAULT 'instant' CHECK (join_policy IN ('instant', 'approval')),
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'full', 'closed', 'archived')),
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS room_topics (
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    topic_id INT NOT NULL REFERENCES topics(id) ON DELETE CASCADE,
    PRIMARY KEY (room_id, topic_id)
);

CREATE TABLE IF NOT EXISTS project_roles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    role_name VARCHAR(120) NOT NULL,
    topic_id INT REFERENCES topics(id) ON DELETE SET NULL,
    quota INT NOT NULL DEFAULT 1 CHECK (quota >= 1),
    filled_count INT NOT NULL DEFAULT 0 CHECK (filled_count >= 0 AND filled_count <= quota)
);

CREATE TABLE IF NOT EXISTS room_members (
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_label VARCHAR(100) NOT NULL DEFAULT 'Anggota',
    member_role VARCHAR(20) NOT NULL DEFAULT 'member' CHECK (member_role IN ('owner', 'member')),
    joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (room_id, user_id)
);

CREATE TABLE IF NOT EXISTS room_join_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_role_id UUID REFERENCES project_roles(id) ON DELETE SET NULL,
    note TEXT NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. 1-on-1 Match Requests
CREATE TABLE IF NOT EXISTS match_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode VARCHAR(20) NOT NULL DEFAULT 'study' CHECK (mode IN ('study', 'project', 'connect')),
    message TEXT NOT NULL DEFAULT '',
    match_score DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (sender_id <> receiver_id)
);

-- 7. Messages (Real-time Chat + Image + Icebreaker Agenda + Session Cards)
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
    message_type VARCHAR(30) NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'image', 'system_agenda', 'session_card')),
    content TEXT NOT NULL DEFAULT '',
    image_path TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Study Sessions
CREATE TABLE IF NOT EXISTS study_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    scheduled_at TIMESTAMPTZ NOT NULL,
    duration_mins INT NOT NULL DEFAULT 60 CHECK (duration_mins >= 15 AND duration_mins <= 480),
    meeting_type VARCHAR(20) NOT NULL CHECK (meeting_type IN ('gmeet', 'campus')),
    meeting_location TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled', 'rescheduled')),
    cancel_reason TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Peer Reviews
CREATE TABLE IF NOT EXISTS peer_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id UUID NOT NULL REFERENCES study_sessions(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reviewee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    tags TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    comment TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (session_id, reviewer_id, reviewee_id),
    CHECK (reviewer_id <> reviewee_id)
);

-- 10. KTM Verification Requests
CREATE TABLE IF NOT EXISTS verification_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    method VARCHAR(30) NOT NULL DEFAULT 'ktm_photo' CHECK (method IN ('ktm_photo')),
    evidence_path TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    review_note TEXT,
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Safety: Blocks & Reports
CREATE TABLE IF NOT EXISTS user_blocks (
    blocker_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    blocked_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (blocker_id, blocked_id),
    CHECK (blocker_id <> blocked_id)
);

CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for common query paths
CREATE INDEX IF NOT EXISTS idx_majors_faculty_id ON majors(faculty_id);
CREATE INDEX IF NOT EXISTS idx_users_major_id ON users(major_id);
CREATE INDEX IF NOT EXISTS idx_users_campus ON users(campus);
CREATE INDEX IF NOT EXISTS idx_topics_major_id ON topics(major_id);
CREATE INDEX IF NOT EXISTS idx_user_topics_topic_id ON user_topics(topic_id);
CREATE INDEX IF NOT EXISTS idx_availability_slots_user_id ON availability_slots(user_id);
CREATE INDEX IF NOT EXISTS idx_rooms_type_status ON rooms(type, status);
CREATE INDEX IF NOT EXISTS idx_project_roles_room_id ON project_roles(room_id);
CREATE INDEX IF NOT EXISTS idx_room_members_user_id ON room_members(user_id);
CREATE INDEX IF NOT EXISTS idx_room_join_requests_room_status ON room_join_requests(room_id, status);
CREATE INDEX IF NOT EXISTS idx_match_requests_receiver_status ON match_requests(receiver_id, status);
CREATE INDEX IF NOT EXISTS idx_match_requests_sender_status ON match_requests(sender_id, status);
CREATE INDEX IF NOT EXISTS idx_messages_room_created_at ON messages(room_id, created_at);
CREATE INDEX IF NOT EXISTS idx_study_sessions_room_scheduled ON study_sessions(room_id, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_peer_reviews_reviewee_id ON peer_reviews(reviewee_id);
CREATE INDEX IF NOT EXISTS idx_verification_requests_status ON verification_requests(status);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
