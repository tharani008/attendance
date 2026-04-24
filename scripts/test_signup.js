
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

async function testSignup() {
    console.log('Testing Signup for test_user_' + Date.now() + '@example.com...');
    const email = 'test_user_' + Date.now() + '@example.com';
    const password = 'TestPassword123!';

    try {
        const { data, error } = await supabase.auth.signUp({
            email,
            password,
        });

        if (error) {
            console.log('Signup Error Object:', JSON.stringify(error, Object.getOwnPropertyNames(error), 2));
        } else {
            console.log('Signup Success! Data:', JSON.stringify(data, null, 2));
        }
    } catch (err) {
        console.error('Unexpected Exception:', err);
    }
}

testSignup();
