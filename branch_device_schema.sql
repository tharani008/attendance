-- Migration: Branch and Device Management
-- This script adds tables to support multiple branches and biometric device tracking

-- 1. Create branches table
CREATE TABLE IF NOT EXISTS branches (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  name text NOT NULL UNIQUE,
  location text,
  created_at timestamp WITH time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Create devices table
CREATE TABLE IF NOT EXISTS devices (
  id uuid DEFAULT uuid_generate_v4() PRIMARY KEY,
  sn text NOT NULL UNIQUE,
  name text,
  model text,
  ip_address text,
  last_seen timestamp WITH time zone,
  branch_id uuid REFERENCES branches(id),
  status text DEFAULT 'offline' CHECK (status IN ('online', 'offline')),
  created_at timestamp WITH time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Add default branch if not exists
INSERT INTO branches (name, location)
VALUES ('Main Branch', 'Headquarters')
ON CONFLICT (name) DO NOTHING;

-- 4. Ensure branch_id in employees and attendance_logs is linked correctly
-- (This assumes branch_id already exists from consolidated_device_migration.sql)
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employees_branch_id_fkey') THEN
    ALTER TABLE employees ADD CONSTRAINT employees_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES branches(id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attendance_logs_branch_id_fkey') THEN
    ALTER TABLE attendance_logs ADD CONSTRAINT attendance_logs_branch_id_fkey FOREIGN KEY (branch_id) REFERENCES branches(id);
  END IF;
END $$;
