
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function testReset() {
    console.log('Testing Password Reset for brindhaa@lasak.in...');
    const email = 'brindhaa@lasak.in';

    try {
        const { data, error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: 'http://localhost:5173/login',
        });

        if (error) {
            console.log('Reset Error Object:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
        } else {
            console.log('Reset Success! Data:', JSON.stringify(data, null, 2));
        }
    } catch (err) {
        console.error('Unexpected Exception:', err);
    }
}

testReset();
