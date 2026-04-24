-- Run this in Supabase SQL Editor

CREATE TABLE IF NOT EXISTS holidays (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    date DATE NOT NULL UNIQUE,
    name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Insert some common holidays for 2026 (Example)
INSERT INTO holidays (date, name) VALUES
('2026-01-26', 'Republic Day'),
('2026-08-15', 'Independence Day'),
('2026-10-02', 'Gandhi Jayanti'),
('2026-12-25', 'Christmas')
ON CONFLICT (date) DO NOTHING;

-- Check
SELECT * FROM holidays;
