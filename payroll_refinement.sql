-- Run this in Supabase SQL Editor

ALTER TABLE employees
ADD COLUMN IF NOT EXISTS custom_daily_rate NUMERIC DEFAULT NULL;

-- Check
SELECT * FROM employees LIMIT 1;
