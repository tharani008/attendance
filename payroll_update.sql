-- Run this in your Supabase SQL Editor

ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS salary NUMERIC DEFAULT 0,
ADD COLUMN IF NOT EXISTS salary_type TEXT DEFAULT 'Monthly';

-- Check if it worked
SELECT * FROM employees LIMIT 1;
