import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function check() {
    let output = '';
    const log = (msg) => {
        console.log(msg);
        output += typeof msg === 'object' ? JSON.stringify(msg, null, 2) + '\n' : msg + '\n';
    };

    log('Fetching Hema...');
    const { data: employees, error: empError } = await supabase
        .from('employees')
        .select('*')
        .ilike('name', '%hema%');

    if (empError) {
        log('Emp error: ' + JSON.stringify(empError));
        fs.writeFileSync('debug_output.txt', output);
        return;
    }

    if (employees.length === 0) {
        log('No employee found with name Hema');
        fs.writeFileSync('debug_output.txt', output);
        return;
    }

    const hema = employees[0];
    log('Hema found: ' + JSON.stringify(hema));

    log('Fetching logs for Hema today (UTC)...');

    const { data: logs, error: logError } = await supabase
        .from('attendance_logs')
        .select('*')
        .eq('device_user_id', hema.device_user_id)
        .order('timestamp', { ascending: false })
        .limit(5);

    if (logError) {
        log('Log error: ' + JSON.stringify(logError));
        fs.writeFileSync('debug_output.txt', output);
        return;
    }

    log('Logs for Hema:');
    logs.forEach(logEntry => {
        log(`ID: ${logEntry.id}, Time(UTC): ${logEntry.timestamp}, Punch: ${logEntry.punch_type}`);
    });

    fs.writeFileSync('debug_output.txt', output);
}

check();
