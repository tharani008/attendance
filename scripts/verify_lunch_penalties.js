
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

const verifyLunchPenalties = async () => {
    try {
        // 1. Find an employee to test with
        const { data: employees } = await supabase.from('employees').select('device_user_id, name, shift_start, shift_end').limit(1);
        if (!employees || employees.length === 0) {
            console.error('No employees found to test with.');
            return;
        }

        const emp = employees[0];
        const uid = emp.device_user_id;

        // Use today's date
        const today = new Date();
        const dateStr = today.toISOString().split('T')[0];

        console.log(`Verifying Lunch Penalties for ${emp.name} (UID: ${uid}) on ${dateStr}`);

        // 2. Clear existing logs for today to have a clean test
        const startOfDay = new Date(dateStr + 'T00:00:00+05:30');
        const endOfDay = new Date(dateStr + 'T23:59:59+05:30');

        console.log('Cleaning up logs for today...');
        await supabase.from('attendance_logs')
            .delete()
            .eq('device_user_id', uid)
            .gte('timestamp', startOfDay.toISOString())
            .lte('timestamp', endOfDay.toISOString());

        // 3. Create 4 Punches:
        // 1. 10:00 AM (Check In)
        // 2. 12:45 PM (Lunch Out - 15m Early) -> Penalty: 15m
        // 3. 2:15 PM (Lunch In - 15m Late) -> Penalty: 15m
        // 4. 7:00 PM (Check Out)

        const logs = [
            { device_user_id: uid, timestamp: new Date(dateStr + 'T10:00:00+05:30').toISOString(), punch_type: 'check_in' },
            { device_user_id: uid, timestamp: new Date(dateStr + 'T12:45:00+05:30').toISOString(), punch_type: 'check_in' }, // Simulation: sync scripts save as check_in
            { device_user_id: uid, timestamp: new Date(dateStr + 'T14:15:00+05:30').toISOString(), punch_type: 'check_in' },
            { device_user_id: uid, timestamp: new Date(dateStr + 'T19:00:00+05:30').toISOString(), punch_type: 'check_in' }
        ];

        console.log('Inserting test logs...');
        const { error } = await supabase.from('attendance_logs').insert(logs);

        if (error) throw error;

        console.log('--- TEST DATA INSERTED ---');
        console.log('Check-In: 10:00 AM');
        console.log('Lunch Out: 12:45 PM (15m Early Penalty)');
        console.log('Lunch In: 14:15 PM (15m Late Penalty)');
        console.log('Check-Out: 07:00 PM');
        console.log('Expected Total Lunch Penalty: 0.5 Hours (30 mins)');
        console.log('\nVERIFICATION:');
        console.log('1. Go to Attendance page. Verify "Early Lunch" and "Late Lunch" statuses.');
        console.log('2. Go to Payroll page. Verify "Lunch Penalty: 0.5 hrs" for this employee.');

    } catch (err) {
        console.error('Verification Error:', err.message);
    }
};

verifyLunchPenalties();
