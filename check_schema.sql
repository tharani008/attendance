-- Check if attendance_logs has an id column
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'attendance_logs';
