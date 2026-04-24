const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

dotenv.config({ path: path.resolve(__dirname, './.env') });

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function dumpState() {
    const { data: branches } = await supabase.from('branches').select('*');
    const { data: devices } = await supabase.from('devices').select('*');
    const { data: employees } = await supabase.from('employees').select('name, device_user_id, branch_id');

    const state = {
        branches,
        devices,
        employees: employees.filter(e => e.device_user_id === 1) // Focus on User 1
    };

    fs.writeFileSync('db_dump.json', JSON.stringify(state, null, 2));
    console.log('Dumped state to db_dump.json');
}

dumpState();
