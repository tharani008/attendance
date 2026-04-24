-- Migration: Consolidated Device Integration Schema Updates
-- This script adds missing columns to support biometric device features

-- 1. Update attendance_logs table
DO $$ 
BEGIN 
  -- Add verify_mode column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'attendance_logs' AND column_name = 'verify_mode') THEN
    ALTER TABLE attendance_logs ADD COLUMN verify_mode integer;
  END IF;

  -- Add device_sn column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'attendance_logs' AND column_name = 'device_sn') THEN
    ALTER TABLE attendance_logs ADD COLUMN device_sn text;
  END IF;

  -- Add branch_id column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'attendance_logs' AND column_name = 'branch_id') THEN
    ALTER TABLE attendance_logs ADD COLUMN branch_id uuid;
  END IF;
END $$;

-- 2. Update employees table
DO $$ 
BEGIN 
  -- Add branch_id column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'employees' AND column_name = 'branch_id') THEN
    ALTER TABLE employees ADD COLUMN branch_id uuid;
  END IF;
END $$;

-- 3. Create index for device_sn if it doesn't exist
CREATE INDEX IF NOT EXISTS idx_attendance_device_sn ON attendance_logs(device_sn);
