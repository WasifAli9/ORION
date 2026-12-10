-- ORION conversation store. One file for a fresh PostgreSQL database.

CREATE TABLE IF NOT EXISTS conversations (
    id UUID PRIMARY KEY,
    business_id VARCHAR(64) NOT NULL,
    channel VARCHAR(16) NOT NULL,
    status VARCHAR(16) NOT NULL,
    outcome VARCHAR(32),
    started_at TIMESTAMPTZ NOT NULL,
    last_active_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    summary TEXT,
    summarized_at TIMESTAMPTZ,
    anonymized_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS ix_conversations_business_id ON conversations (business_id);

CREATE TABLE IF NOT EXISTS messages (
    id SERIAL PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES conversations (id),
    role VARCHAR(16) NOT NULL,
    text TEXT NOT NULL,
    outcome VARCHAR(32),
    topics JSON,
    sources JSON,
    verification JSON,
    timings JSON,
    model VARCHAR(64),
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_messages_conversation_id ON messages (conversation_id);

CREATE TABLE IF NOT EXISTS alembic_version (
    version_num VARCHAR(32) NOT NULL,
    CONSTRAINT alembic_version_pkc PRIMARY KEY (version_num)
);

CREATE TABLE IF NOT EXISTS staff_users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(128) NOT NULL,
    role VARCHAR(32) NOT NULL,
    name VARCHAR(120) NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS setting_versions (
    id SERIAL PRIMARY KEY,
    unresolved_limit INTEGER NOT NULL DEFAULT 2,
    wait_seconds INTEGER NOT NULL DEFAULT 120,
    idle_minutes INTEGER NOT NULL DEFAULT 30,
    negative_streak INTEGER NOT NULL DEFAULT 3,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS escalation_cases (
    id SERIAL PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES conversations (id),
    channel VARCHAR(16) NOT NULL DEFAULT 'web',
    trigger VARCHAR(32) NOT NULL,
    priority VARCHAR(16) NOT NULL,
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    phase VARCHAR(16) NOT NULL DEFAULT 'waiting',
    summary TEXT,
    owner_id INTEGER REFERENCES staff_users (id),
    resolution_category VARCHAR(64),
    resolution_note TEXT,
    wait_deadline TIMESTAMPTZ,
    wait_notified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL,
    accepted_at TIMESTAMPTZ,
    resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS ix_escalation_cases_conversation_id ON escalation_cases (conversation_id);

CREATE TABLE IF NOT EXISTS callback_requests (
    id SERIAL PRIMARY KEY,
    case_id INTEGER NOT NULL REFERENCES escalation_cases (id),
    phone VARCHAR(32) NOT NULL,
    preferred_time VARCHAR(80),
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_callback_requests_case_id ON callback_requests (case_id);

CREATE TABLE IF NOT EXISTS callback_attempts (
    id SERIAL PRIMARY KEY,
    callback_id INTEGER NOT NULL REFERENCES callback_requests (id),
    result VARCHAR(32) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS ix_callback_attempts_callback_id ON callback_attempts (callback_id);

CREATE TABLE IF NOT EXISTS grading_jobs (
    id SERIAL PRIMARY KEY,
    conversation_id UUID NOT NULL UNIQUE REFERENCES conversations (id),
    status VARCHAR(16) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL
);

INSERT INTO alembic_version (version_num)
SELECT '0004'
WHERE NOT EXISTS (SELECT 1 FROM alembic_version);
