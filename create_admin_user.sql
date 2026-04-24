-- Enable pgcrypto for password hashing
create extension if not exists pgcrypto;

DO $$
DECLARE
  new_user_id uuid := gen_random_uuid();
BEGIN
  -- Check if the user already exists in auth.users
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE email = 'info@lasak.in') THEN
    -- Insert new user
    INSERT INTO auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      recovery_sent_at,
      last_sign_in_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token,
      is_super_admin
    ) VALUES (
      '00000000-0000-0000-0000-000000000000',
      new_user_id,
      'authenticated',
      'authenticated',
      'info@lasak.in',
      crypt('password123', gen_salt('bf')),
      now(),
      now(),
      now(),
      '{"provider":"email","providers":["email"]}',
      '{}',
      now(),
      now(),
      '',
      '',
      '',
      '',
      false
    );
    
    -- Insert into employees with the NEW user id if possible, or just link by email
    -- The app uses email matching primarily, but linking ID is better practice if we switch later
  ELSE
    -- User exists, update password just in case
    UPDATE auth.users 
    SET encrypted_password = crypt('password123', gen_salt('bf')),
        email_confirmed_at = now()
    WHERE email = 'info@lasak.in';
  END IF;
END $$;

-- Ensure the employee record exists
-- We use ON CONFLICT (email) here because the employees table DEFINITELY has a unique constraint on email
INSERT INTO public.employees (name, email, employee_code, department, leave_balance)
VALUES 
('System Admin', 'info@lasak.in', 'ADM001', 'IT', 0)
ON CONFLICT (email) DO NOTHING;
