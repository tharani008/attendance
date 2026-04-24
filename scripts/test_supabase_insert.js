
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

const testInsert = async () => {
    try {
        const { data, error } = await supabase
            .from('attendance_logs')
            .insert({
                device_user_id: 1,
                timestamp: new Date().toISOString(),
                punch_type: 'check_in'
            })
            .select();

        if (error) {
            console.error('Supabase Error:', error);
            if (error.code === '42501') console.log('Permission Denied (RLS Violation)');
        } else {
            console.log('Successfully inserted:', data);
        }
    } catch (err) {
        console.error('Script Error:', err);
    }
};

testInsert();
