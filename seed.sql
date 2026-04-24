-- Create a mock admin user in the employees table
-- IMPORTANT: This assumes the user has already signed up via Supabase Auth (or you will sign them up)
-- Since we can't easily create Auth users via SQL without admin API, we will just insert the employee record
-- and assume the user will sign up with 'admin@example.com'.
-- NOTE: In a real app, you'd use a Trigger to create employee records on auth.users insert, or have an admin create them.

insert into employees (name, email, employee_code, department, leave_balance)
values 
('System Admin', 'info@lasak.in', 'ADM001', 'IT', 0),
('John Doe', 'user@example.com', 'EMP001', 'Engineering', 12)
on conflict (email) do nothing;
 