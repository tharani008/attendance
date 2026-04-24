import { createClient } from '@supabase/supabase-js';

// process.env will be populated by --env-file flag
const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Error: Missing Supabase credentials. Make sure to run with --env-file=.env');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkAttendanceCount() {
    console.log('Checking attendance logs count in Supabase...');

    // Get exact count
    const { count, error } = await supabase
        .from('attendance_logs')
        .select('*', { count: 'exact', head: true });

    if (error) {
        console.error('Error fetching count:', error.message);
        return;
    }

    console.log(`Total Attendance Records: ${count}`);

    if (count > 0) {
        console.log('✅ SUCCESS: Data has been synced!');

        // Get the latest record date
        const { data: latest, error: lastError } = await supabase
            .from('attendance_logs')
            .select('timestamp')
            .order('timestamp', { ascending: false })
            .limit(1);

        if (latest && latest.length > 0) {
            console.log(`Latest Record: ${new Date(latest[0].timestamp).toLocaleString()}`);
        }
    } else {
        console.log('❌ No records found yet. Device might still be connecting or uploading.');
        console.log('   Please check if device is connected to your PC IP (192.168.29.17)');
    }
}

checkAttendanceCount();
