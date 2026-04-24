const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

async function registerDevice() {
    console.log('Registering/Updating Gandhipuram Device...');
    const sn = 'A250900779';
    const branchId = '1adc4486-7ec8-46b6-9b02-fc07c0448f89';

    const { data, error } = await supabase
        .from('devices')
        .upsert({
            sn: sn,
            name: 'Gandhipuram Terminal',
            branch_id: branchId,
            status: 'online' // Set to online for UI visibility
        }, { onConflict: 'sn' });

    if (error) {
        console.error('Error:', error.message);
    } else {
        console.log('Success: Device A250900779 mapped to Gandhipuram branch.');
    }
}

registerDevice();
