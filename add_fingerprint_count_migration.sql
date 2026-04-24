-- Add fingerprint_count column to employees to track if they have biometrics registered
do $$ 
begin 
  if not exists (select 1 from information_schema.columns where table_name = 'employees' and column_name = 'fingerprint_count') then
    alter table employees add column fingerprint_count integer default 0;
  end if;
end $$;
