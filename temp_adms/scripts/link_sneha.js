import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing credentials');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function linkUser() {
    console.log('Linking User ID 4 to "Sneha"...');

    // 1. Check if Sneha exists
    const { data: existingUser, error: searchError } = await supabase
        .from('employees')
        .select('*')
        .ilike('name', 'Sneha')
        .maybeSingle();

    if (searchError) {
        console.error('Error searching user:', searchError);
        return;
    }

    if (existingUser) {
        console.log(`Found existing employee: ${existingUser.name} (${existingUser.id})`);
        const { error } = await supabase
            .from('employees')
            .update({ device_user_id: 4 })
            .eq('id', existingUser.id);

        if (error) console.error('Error updating:', error);
        else console.log('Successfully linked ID 4 to existing employee Sneha.');
    } else {
        console.log('Employee "Sneha" not found. Creating new record...');
        const { error } = await supabase
            .from('employees')
            .insert({
                name: 'Sneha',
                email: 'sneha@example.com',
                employee_code: 'EMP_' + Math.floor(Math.random() * 1000),
                department: 'General',
                device_user_id: 4
            });

        if (error) console.error('Error creating:', error);
        else console.log('Successfully created new employee Sneha with ID 4.');
    }
}

linkUser();
