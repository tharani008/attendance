import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') }); // Adjusted path to root .env

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials in .env');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkData() {
    console.log('--- Checking Employees ---');
    const { data: employees, error: empError } = await supabase.from('employees').select('*');
    if (empError) console.error('Error fetching employees:', empError);
    else {
        console.table(employees);
        if (employees.length === 0) console.log('No employees found.');
    }

    console.log('\n--- Checking Recent Attendance Logs (Last 10) ---');
    const { data: logs, error: logError } = await supabase
        .from('attendance_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(10);

    if (logError) console.error('Error fetching logs:', logError);
    else {
        console.table(logs);
        if (logs.length === 0) console.log('No attendance logs found.');
    }
}

checkData();
