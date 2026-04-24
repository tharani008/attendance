const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function verifySchema() {
    console.log("Verifying attendance_logs schema...");

    // Attempt to insert a dummy record with the new columns
    // We use a future date and a non-existent user ID to avoid conflicts (or just see if it errors on 'column not found')
    const { error } = await supabase
        .from('attendance_logs')
        .insert({
            device_user_id: 9999,
            timestamp: new Date().toISOString(),
            punch_type: 'check_in',
            verify_mode: 1,
            device_sn: 'VERIFY_TEST',
            branch_id: null
        });

    if (error) {
        if (error.message.includes('column') || error.message.includes('not found')) {
            console.error("FAILED: The new columns are missing from the database.");
            console.error("Please run 'consolidated_device_migration.sql' in your Supabase SQL Editor.");
        } else if (error.code === '23503') {
            // Foreign key violation is expected if user 9999 doesn't exist, 
            // but if the columns didn't exist, we'd get a different error first.
            console.log("SUCCESS: Columns 'verify_mode' and 'device_sn' are recognized by the database!");
        } else {
            console.log("Got an error, but columns might exist:");
            console.error(error);
        }
    } else {
        console.log("SUCCESS: Insertion with new columns worked!");
        // Clean up
        await supabase.from('attendance_logs').delete().eq('device_sn', 'VERIFY_TEST');
    }
}

verifySchema();
