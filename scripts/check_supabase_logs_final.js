
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkSupabaseLogs() {
    console.log("Checking Supabase for logs today...");
    const today = "2026-03-11";
    const { data: logs, error } = await supabase
        .from('attendance_logs')
        .select('*')
        .gte('timestamp', `${today}T00:00:00`)
        .lte('timestamp', `${today}T23:59:59`);

    if (error) {
        console.error("Supabase Error:", error.message);
    } else {
        console.log(`Found ${logs.length} logs in Supabase for today.`);
        logs.forEach(l => {
            console.log(`[${l.timestamp}] User: ${l.device_user_id}, Type: ${l.punch_type}, SN: ${l.device_sn}`);
        });
    }
    process.exit(0);
}
checkSupabaseLogs();
