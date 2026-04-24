import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, "../.env") });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

const tables = [
    'branches',
    'employees',
    'devices',
    'holidays',
    'attendance_logs',
    'leave_requests',
    'permission_requests'
];

async function countSupabase() {
    console.log("📊 Supabase Data Inventory:");
    console.log("------------------------");
    for (const table of tables) {
        try {
            const { count, error } = await supabase
                .from(table)
                .select('*', { count: 'exact', head: true });

            if (error) throw error;
            console.log(`🔸 ${table.padEnd(20)}: ${count} records`);
        } catch (e) {
            console.error(`❌ Error counting ${table}:`, e.message);
        }
    }
}

countSupabase();
