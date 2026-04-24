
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

async function checkSupabase() {
    console.log("Checking Supabase for User 1009...");
    const { data: emp, error: e1 } = await supabase.from('employees').select('*').or('device_user_id.eq.1009,device_user_id.eq."1009"');
    if (emp && emp.length > 0) {
        console.log("Found User 1009 in Supabase:", emp);
    } else {
        console.log("User 1009 NOT FOUND in Supabase employees table.");
    }

    console.log("\nChecking Supabase for Device A250900779...");
    const { data: dev, error: e2 } = await supabase.from('devices').select('*').eq('id', 'A250900779');
    if (dev && dev.length > 0) {
        console.log("Found Device A250900779 in Supabase:", dev);
    } else {
        console.log("Device A250900779 NOT FOUND in Supabase devices table.");
    }

    console.log("\nChecking Supabase for Branch 6948a33c-3cc9-46b6-9b02-fc07c0448f89...");
    const { data: bra, error: e3 } = await supabase.from('branches').select('*').eq('id', '6948a33c-3cc9-46b6-9b02-fc07c0448f89');
    if (bra && bra.length > 0) {
        console.log("Found Branch in Supabase:", bra);
    } else {
        console.log("Branch NOT FOUND in Supabase branches table.");
    }

    process.exit(0);
}
checkSupabase();
