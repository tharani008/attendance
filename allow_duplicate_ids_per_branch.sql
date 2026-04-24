-- Migration: Allow duplicate device_user_id across different branches
-- Drop the existing global unique constraint and add a branch-specific one

DO $$ 
BEGIN 
    -- 1. Drop the old unique constraint if it exists
    IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employees_device_user_id_key') THEN
        ALTER TABLE employees DROP CONSTRAINT employees_device_user_id_key;
    END IF;

    -- 2. Add the new composite unique constraint
    -- This allows User ID 9 in Branch A and User ID 9 in Branch B
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'employees_branch_device_user_id_unique') THEN
        ALTER TABLE employees ADD CONSTRAINT employees_branch_device_user_id_unique UNIQUE (device_user_id, branch_id);
    END IF;
END $$;
