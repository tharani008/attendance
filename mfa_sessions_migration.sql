-- Create a table to track multi-factor authentication sessions persistently
CREATE TABLE IF NOT EXISTS mfa_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_user_id INTEGER NOT NULL REFERENCES employees(device_user_id) ON DELETE CASCADE,
    finger_print TEXT DEFAULT 'no',
    rfid TEXT DEFAULT 'no',
    status TEXT DEFAULT 'pending',
    punch_type TEXT DEFAULT 'check_in',
    last_verify_mode INTEGER,
    last_timestamp TIMESTAMPTZ,
    expires_at TIMESTAMPTZ DEFAULT (NOW() + INTERVAL '2 minutes'),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(device_user_id)
);

-- Index for expiration cleanup
CREATE INDEX IF NOT EXISTS idx_mfa_sessions_expires_at ON mfa_sessions(expires_at);

-- RLS Policies (consistent with other tables)
ALTER TABLE mfa_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Enable read access for all users" ON mfa_sessions
    FOR SELECT USING (true);

CREATE POLICY "Enable insert for all users" ON mfa_sessions
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Enable update for all users" ON mfa_sessions
    FOR UPDATE USING (true);

CREATE POLICY "Enable delete for all users" ON mfa_sessions
    FOR DELETE USING (true);
