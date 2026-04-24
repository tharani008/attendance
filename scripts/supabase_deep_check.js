import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import fetch from 'cross-fetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false },
    global: { fetch: fetch },
});

async function checkSupabase() {
    const mysteryId = "1223e1e3-eb6b-46dd-a297-e5f9e6e75993"; // From URL
    console.log(`Searching for ID in Supabase: ${mysteryId}`);

    const { data: b, error: bErr } = await supabase.from('branches').select('*').eq('id', mysteryId).single();
    if (b) console.log(`FOUND in branches: ${b.name}`);
    else console.log(`NOT FOUND in branches. Error: ${bErr?.message}`);

    const { data: e, error: eErr } = await supabase.from('employees').select('name').eq('branch_id', mysteryId);
    if (e) console.log(`FOUND ${e.length} employees with this branch_id in Supabase.`);
    else console.log(`NOT FOUND in employees. Error: ${eErr?.message}`);
}

checkSupabase();
