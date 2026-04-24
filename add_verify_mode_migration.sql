-- Add verify_mode column to attendance_logs to track how the user authenticated
do $$ 
begin 
  if not exists (select 1 from information_schema.columns where table_name = 'attendance_logs' and column_name = 'verify_mode') then
    alter table attendance_logs add column verify_mode integer;
  end if;
end $$;
