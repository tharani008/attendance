const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function checkSupabaseLogs() {
    console.log('Checking Supabase for logs on 2026-03-16...');
    const { data, error } = await supabase
        .from('attendance_logs')
        .select('*')
        .gte('timestamp', '2026-03-16T00:00:00')
        .lte('timestamp', '2026-03-16T23:59:59');

    if (error) {
        console.error('Supabase Error:', error);
        return;
    }

    console.log(`Found ${data.length} logs in Supabase for yesterday.`);
    data.slice(0, 5).forEach(log => {
        console.log(`- ${log.timestamp} | User: ${log.device_user_id} | Type: ${log.punch_type}`);
    });
}

checkSupabaseLogs();
