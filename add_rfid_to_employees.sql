-- Safely add rfid column if it was missing
do $$ 
begin 
  if not exists (select 1 from information_schema.columns where table_name = 'employees' and column_name = 'rfid') then
    alter table employees add column rfid text;
  end if;
end $$;
