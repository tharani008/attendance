
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function check() {
    const { data: emp } = await supabase.from('employees').select('device_user_id').ilike('name', 'Sasikeerthika').single();
    if (!emp) {
        console.log("Employee Sasikeerthika not found");
        return;
    }

    console.log(`Checking logs for UID: ${emp.device_user_id}`);

    const { data: logs, error } = await supabase
        .from('attendance_logs')
        .select('*')
        .eq('device_user_id', emp.device_user_id)
        .gte('timestamp', '2026-02-02T00:00:00Z')
        .lte('timestamp', '2026-02-02T23:59:59Z');

    if (error) {
        console.error(error);
        return;
    }

    console.log(JSON.stringify(logs, null, 2));
}

check();
