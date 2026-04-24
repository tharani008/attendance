const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function check() {
    const { data, error } = await supabase
        .from('employees')
        .select('name, device_user_id, rfid, fingerprint_count')
        .order('device_user_id', { ascending: true });

    if (error) {
        console.error(error);
        return;
    }

    data.forEach(e => {
        console.log(`${e.device_user_id}: ${e.name} (RFID: ${e.rfid || 'NONE'}) - Finger: ${e.fingerprint_count}`);
    });
}

check();
