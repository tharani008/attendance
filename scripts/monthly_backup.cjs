const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, './.env') });

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials in .env');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function exportFullDatabase() {
    console.log('Starting full database backup...');
    try {
        // Fetch all data from main tables
        const [branches, devices, employees, attendance_logs] = await Promise.all([
            supabase.from('branches').select('*'),
            supabase.from('devices').select('*'),
            supabase.from('employees').select('*'),
            supabase.from('attendance_logs').select('*')
        ]);

        const fullState = {
            metadata: {
                timestamp: new Date().toISOString(),
                recordCounts: {
                    branches: branches.data?.length || 0,
                    devices: devices.data?.length || 0,
                    employees: employees.data?.length || 0,
                    attendance_logs: attendance_logs.data?.length || 0,
                }
            },
            data: {
                branches: branches.data,
                devices: devices.data,
                employees: employees.data,
                attendance_logs: attendance_logs.data
            }
        };

        // Create a data_exports directory if it doesn't exist
        const exportDir = path.join(__dirname, 'data_exports');
        if (!fs.existsSync(exportDir)) {
            fs.mkdirSync(exportDir);
        }

        // Format filename with current Year-Month
        const date = new Date();
        const yearMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const fileName = `backup_${yearMonth}.json`;
        const filePath = path.join(exportDir, fileName);

        fs.writeFileSync(filePath, JSON.stringify(fullState, null, 2));

        console.log(`\n✅ Backup completed successfully!`);
        console.log(`Saved to: ${filePath}`);
        console.log('Summary:', fullState.metadata.recordCounts);

    } catch (error) {
        console.error('❌ Error during backup:', error.message);
    }
}

exportFullDatabase();
