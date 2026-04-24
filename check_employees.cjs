const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_ANON_KEY);

async function check() {
    const { data: employees, error: empErr } = await supabase
        .from('employees')
        .select('name, device_user_id, branch_id');

    if (empErr) {
        console.error(empErr);
        return;
    }

    const { data: branches, error: branchErr } = await supabase
        .from('branches')
        .select('id, name');

    branchMap = {};
    branches.forEach(b => branchMap[b.id] = b.name);

    console.log('--- TARGET EMPLOYEES ---');
    employees.filter(e => ['hema', 'Elavarasan', 'Karthikeyan'].includes(e.name)).forEach(e => {
        console.log(`${e.name}: ID=${e.device_user_id}, CurrentBranch=${branchMap[e.branch_id] || 'Unknown'}`);
    });
}

check();
