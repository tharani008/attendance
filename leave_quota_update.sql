-- Run this in your Supabase SQL Editor

ALTER TABLE employees 
ADD COLUMN IF NOT EXISTS allowed_leaves NUMERIC DEFAULT 12;

-- Check if it worked
SELECT * FROM employees LIMIT 1;
