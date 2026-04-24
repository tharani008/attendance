import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';
import fetch from 'cross-fetch';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

console.log('URL:', supabaseUrl);

const supabase = createClient(supabaseUrl, supabaseKey, {
    global: { fetch }
});

async function test() {
    try {
        const { data, error } = await supabase.from('branches').select('count').single();
        if (error) throw error;
        console.log('Success! Data:', data);
    } catch (err) {
        console.error('Error:', err.message);
    }
}

test();
