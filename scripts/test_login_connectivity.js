
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function testLogin() {
    console.log("Testing Login for info@lasak.in...");
    const { data, error } = await supabase.auth.signInWithPassword({
        email: 'info@lasak.in',
        password: 'password123' // I'll assume this or ask the user, but let's see if we get a response
    });

    if (error) {
        console.error("Login Failed:", error.message);
        console.error("Error Code:", error.code);
        console.error("Error Status:", error.status);
    } else {
        console.log("Login Successful!", data.user.id);
    }
}

testLogin();
