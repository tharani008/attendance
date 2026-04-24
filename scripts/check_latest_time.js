
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function checkLatestLog() {
    const { data, error } = await supabase
        .from('attendance_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(1);

    if (error) {
        console.error('Error:', error);
        return;
    }

    if (data && data.length > 0) {
        console.log('Latest Log:', data[0]);
        console.log('Local Time (Server):', new Date().toString());
        console.log('Log Time (ISO):', data[0].timestamp);
        console.log('Log Time (Local):', new Date(data[0].timestamp).toString());
    } else {
        console.log('No logs found.');
    }
}

checkLatestLog();
