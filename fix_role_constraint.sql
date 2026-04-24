-- Run this in your Supabase SQL Editor to allow the new 'branch_admin' role
ALTER TABLE employees DROP CONSTRAINT IF EXISTS employees_role_check;
ALTER TABLE employees ADD CONSTRAINT employees_role_check CHECK (role IN ('employee', 'manager', 'admin', 'branch_admin'));
