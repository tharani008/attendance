-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- Create employees table if it doesn't exist
create table if not exists employees (
  id uuid default uuid_generate_v4() primary key,
  name text not null,
  email text unique not null,
  employee_code text unique not null,
  device_user_id integer unique, -- ID on the biometric device
  department text,
  branch_id uuid, -- For multi-branch support
  leave_balance integer default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Safely add columns if they were missing (for existing tables)
do $$ 
begin 
  if not exists (select 1 from information_schema.columns where table_name = 'employees' and column_name = 'device_user_id') then
    alter table employees add column device_user_id integer unique;
  end if;
  if not exists (select 1 from information_schema.columns where table_name = 'employees' and column_name = 'branch_id') then
    alter table employees add column branch_id uuid;
  end if;
end $$;

-- Create attendance_logs table
create table if not exists attendance_logs (
  id uuid default uuid_generate_v4() primary key,
  device_user_id integer not null, -- Links to employee via device_user_id
  timestamp timestamp with time zone not null,
  punch_type text check (punch_type in ('check_in', 'check_out', 'lunch_out', 'lunch_in')),
  verify_mode integer, -- How the user authenticated (Finger, RFID, etc.)
  device_sn text, -- Serial number of the device
  branch_id uuid, -- Branch where the punch occurred
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Safely add unique constraint to attendance_logs
do $$ 
begin 
  if not exists (select 1 from pg_constraint where conname = 'unique_attendance_log') then
    alter table attendance_logs add constraint unique_attendance_log unique(device_user_id, timestamp);
  end if;
end $$;

-- Create leave_requests table
create table if not exists leave_requests (
  id uuid default uuid_generate_v4() primary key,
  employee_id uuid references employees(id) not null,
  leave_type text not null,
  from_date date not null,
  to_date date not null,
  reason text,
  status text default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_remark text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Add indexes (IF NOT EXISTS is not standard in all PG versions for indexes, but usually harmless if we name them strictly or drop first. 
-- For simplicity, we'll use DROP IF EXISTS to ensure they are up to date)
drop index if exists idx_attendance_device_user_id;
create index idx_attendance_device_user_id on attendance_logs(device_user_id);

drop index if exists idx_attendance_timestamp;
create index idx_attendance_timestamp on attendance_logs(timestamp);

drop index if exists idx_leave_requests_employee_id;
create index idx_leave_requests_employee_id on leave_requests(employee_id);

-- RLS Policies (Basic)
alter table employees enable row level security;
alter table attendance_logs enable row level security;
alter table leave_requests enable row level security;

-- Policies (Safe to drop and recreate for updates)
drop policy if exists "Allow all access" on employees;
create policy "Allow all access" on employees for all using (true);

drop policy if exists "Allow all access" on attendance_logs;
create policy "Allow all access" on attendance_logs for all using (true);

drop policy if exists "Allow all access" on leave_requests;
create policy "Allow all access" on leave_requests for all using (true);

-- Branch and Device policies
alter table branches enable row level security;
drop policy if exists "Allow all access" on branches;
create policy "Allow all access" on branches for all using (true);

alter table devices enable row level security;
drop policy if exists "Allow all access" on devices;
create policy "Allow all access" on devices for all using (true);

-- Ensure role column exists and has proper constraints
DO $$ 
BEGIN 
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'employees' AND column_name = 'role') THEN
    ALTER TABLE employees ADD COLUMN role text DEFAULT 'employee' CHECK (role IN ('employee', 'manager', 'admin', 'branch_admin'));
  ELSE
    -- Update existing constraint if necessary (simplified for migration)
    ALTER TABLE employees DROP CONSTRAINT IF EXISTS employees_role_check;
    ALTER TABLE employees ADD CONSTRAINT employees_role_check CHECK (role IN ('employee', 'manager', 'admin', 'branch_admin'));
  END IF;
END $$;
