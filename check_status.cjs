const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, './.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

const fs = require('fs');

async function checkDevices() {
    let report = '';
    const { data, error } = await supabase
        .from('devices')
        .select('*')
        .order('last_seen', { ascending: false });

    if (error) {
        report += `Error fetching devices: ${error.message}\n`;
    } else {
        report += 'Devices Status:\n';
        data.forEach(d => {
            report += `SN: ${d.sn}, Last Seen: ${d.last_seen}, Status: ${d.status}, IP: ${d.ip_address}\n`;
        });
    }

    const { data: logs, error: logErr } = await supabase
        .from('attendance_logs')
        .select('*')
        .order('timestamp', { ascending: false })
        .limit(10);

    if (logErr) {
        report += `\nError fetching logs: ${logErr.message}\n`;
    } else {
        report += '\nRecent Attendance Logs:\n';
        logs.forEach(l => {
            report += `User: ${l.device_user_id}, Time: ${l.timestamp}, Type: ${l.punch_type}, SN: ${l.device_sn}\n`;
        });
    }

    fs.writeFileSync('status_report.txt', report);
    console.log('Report written to status_report.txt');
}

checkDevices();
