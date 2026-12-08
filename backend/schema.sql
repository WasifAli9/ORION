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
    summarized_at TIMESTAMPTZ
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

INSERT INTO alembic_version (version_num)
SELECT '0002'
WHERE NOT EXISTS (SELECT 1 FROM alembic_version);
