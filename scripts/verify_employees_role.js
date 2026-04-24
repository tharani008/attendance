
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

async function checkSchema() {
    console.log('Checking employees table schema...');
    const { data, error } = await supabase
        .from('employees')
        .select('*')
        .limit(1);

    if (error) {
        console.error('Error selecting from employees:', error.message);
        if (error.message.includes('column "role" does not exist')) {
            console.log('CONFIRMED: Column "role" is missing.');
        }
    } else {
        console.log('Success! Data:', data);
        if (data && data.length > 0 && 'role' in data[0]) {
            console.log('Column "role" exists.');
        } else if (data && data.length > 0) {
            console.log('Column "role" does NOT exist in the returned object keys:', Object.keys(data[0]));
        } else {
            console.log('No data returned, cannot confirm column existence via select *');
        }
    }
}

checkSchema();
