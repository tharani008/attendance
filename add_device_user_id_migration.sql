-- Migration: Add device_user_id to attendance_logs table
-- This ensures the table has the column needed for biometric device integration

-- Check if device_user_id column exists, if not, add it
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'attendance_logs' 
    AND column_name = 'device_user_id'
  ) THEN
    ALTER TABLE attendance_logs 
    ADD COLUMN device_user_id integer NOT NULL DEFAULT 0;
    
    -- Remove the default after adding the column
    ALTER TABLE attendance_logs 
    ALTER COLUMN device_user_id DROP DEFAULT;
  END IF;
END $$;

-- Add unique constraint if it doesn't exist
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'unique_attendance_log'
  ) THEN
    ALTER TABLE attendance_logs 
    ADD CONSTRAINT unique_attendance_log UNIQUE(device_user_id, timestamp);
  END IF;
END $$;

-- Add index for better query performance
DROP INDEX IF EXISTS idx_attendance_device_user_id;
CREATE INDEX idx_attendance_device_user_id ON attendance_logs(device_user_id);
