const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function checkLogs() {
    console.log('Fetching latest attendance logs...');
    const { data, error } = await supabase
        .from('attendance_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(5);

    if (error) {
        console.error('Error:', error);
        return;
    }

    data.forEach(log => {
        console.log(`ID: ${log.id}`);
        console.log(`User ID: ${log.device_user_id}`);
        console.log(`Time: ${log.timestamp}`);
        console.log(`Verify Mode: ${log.verify_mode} (Type: ${typeof log.verify_mode})`);
        console.log('---');
    });
}

checkLogs();
