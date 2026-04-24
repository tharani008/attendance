-- Run this in Supabase SQL Editor

ALTER TABLE employees
ADD COLUMN IF NOT EXISTS shift_start TIME DEFAULT '10:00:00',
ADD COLUMN IF NOT EXISTS shift_end TIME DEFAULT '18:00:00';

-- Check
SELECT * FROM employees LIMIT 1;
