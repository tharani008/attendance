
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

const simulateLop = async () => {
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

        console.log(`Simulating LOP for ${emp.name} (UID: ${uid}) on ${dateStr}`);
        console.log(`Shift: ${emp.shift_start} - ${emp.shift_end}`);

        // 2. Clear existing logs for today to have a clean test
        const startOfDay = new Date(dateStr + 'T00:00:00+05:30');
        const endOfDay = new Date(dateStr + 'T23:59:59+05:30');

        await supabase.from('attendance_logs')
            .delete()
            .eq('device_user_id', uid)
            .gte('timestamp', startOfDay.toISOString())
            .lte('timestamp', endOfDay.toISOString());

        // 3. Create Late Check-In (30 mins late)
        const [sH, sM] = emp.shift_start.split(':').map(Number);
        const lateTime = new Date(dateStr + `T${String(sH).padStart(2, '0')}:${String(sM).padStart(2, '0')}:00+05:30`);
        lateTime.setMinutes(lateTime.getMinutes() + 30); // Add 30 mins

        // 4. Create Early Check-Out (30 mins early)
        const [eH, eM] = emp.shift_end.split(':').map(Number);
        const earlyTime = new Date(dateStr + `T${String(eH).padStart(2, '0')}:${String(eM).padStart(2, '0')}:00+05:30`);
        earlyTime.setMinutes(earlyTime.getMinutes() - 30); // Subtract 30 mins

        const logs = [
            { device_user_id: uid, timestamp: lateTime.toISOString(), punch_type: 'check_in' },
            { device_user_id: uid, timestamp: earlyTime.toISOString(), punch_type: 'check_out' }
        ];

        const { error } = await supabase.from('attendance_logs').insert(logs);

        if (error) throw error;

        console.log('--- TEST DATA INSERTED ---');
        console.log(`Check-In: ${lateTime.toLocaleTimeString()} (Expected: 30m Late)`);
        console.log(`Check-Out: ${earlyTime.toLocaleTimeString()} (Expected: 30m Early)`);
        console.log('Total Expected Shortfall: 1.0 Hour');
        console.log('\nNEXT STEP: Go to the Payroll page in the app and refresh to see the "Shortfall: 1.0 hrs" and deduction.');

    } catch (err) {
        console.error('Test Error:', err.message);
    }
};

simulateLop();
