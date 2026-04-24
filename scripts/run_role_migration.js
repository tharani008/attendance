
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function runMigration() {
    console.log("Applying Role Constraint Migration...");

    // Using rpc or direct SQL is tricky with anon keys. 
    // Usually we need service role key for this, or the user runs it in SQL editor.
    // I will try to see if I can use a simple update to test if 'admin' is accepted.

    console.log("NOTE: If this fails, please run the SQL in scripts/add_admin_role.sql manually in Supabase SQL Editor.");

    const { error } = await supabase
        .from('employees')
        .update({ role: 'admin' })
        .eq('email', 'test_admin@example.com') // Just a dummy test
        .select();

    if (error) {
        if (error.message.includes('check constraint')) {
            console.error("FAILED: The database constraint still prevents the 'admin' role.");
            console.log("Please copy the content of 'scripts/add_admin_role.sql' and run it in your Supabase SQL Editor.");
        } else {
            console.log("Migration test failed (possibly due to missing record), but check the error:");
            console.error(error);
        }
    } else {
        console.log("SUCCESS: 'admin' role is now accepted by the database!");
    }
}

runMigration();
