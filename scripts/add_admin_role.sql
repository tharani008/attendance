-- Add 'admin' to the role constraint in the employees table
DO $$ 
BEGIN 
  -- 1. Drop the existing constraint if it exists
  ALTER TABLE employees DROP CONSTRAINT IF EXISTS employees_role_check;
  
  -- 2. Add the new constraint with 'admin' included
  ALTER TABLE employees ADD CONSTRAINT employees_role_check CHECK (role IN ('employee', 'manager', 'admin'));
  
  -- 3. Optionally update a specific user to admin if needed (optional)
  -- UPDATE employees SET role = 'admin' WHERE email = 'YOUR_EMAIL@HERE.COM';
END $$;
