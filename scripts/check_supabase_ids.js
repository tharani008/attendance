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
    console.log("--- Supabase Branch Scan ---");
    const { data: branches, error } = await supabase.from('branches').select('id, name');
    if (error) {
        console.error("Error:", error.message);
        return;
    }

    branches.forEach(b => {
        console.log(`ID: [${b.id}] NAME: [${b.name}]`);
    });
}

checkSupabase();
