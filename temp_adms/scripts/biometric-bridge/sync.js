import ZKLib from 'node-zklib';
import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables from the root .env file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY;
// NOTE: Ideally use SERVICE_ROLE_KEY for backend scripts to bypass RLS, 
// but using ANON_KEY with open policies (as per schema.sql) works for now.

if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('Missing Supabase credentials in .env');
    process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Device Configuration - UPDATE THESE
const DEVICE_IP = process.env.BIOMETRIC_DEVICE_IP || '192.168.1.201'; // Default ZKTeco IP
const DEVICE_PORT = 4370;

const testDeviceConnection = async () => {
    console.log(`Attempting to connect to device at ${DEVICE_IP}:${DEVICE_PORT}...`);

    // ZKLib implementation varies. Using a common Promise-based wrapper approach if available, 
    // or standard callbacks. This library often needs handling for different firmware versions.
    const zk = new ZKLib(DEVICE_IP, DEVICE_PORT, 10000, 4000);

    try {
        // Create socket to machine 
        await zk.createSocket();
        console.log('Connection established!');

        console.log('Fetching users...');
        const users = await zk.getUsers();
        console.log(`Found ${users.data.length} users.`);

        console.log('Fetching attendance logs...');
        const logs = await zk.getAttendances();
        console.log(`Found ${logs.data.length} attendance records.`);

        // Process and Sync Logs
        for (const log of logs.data) {
            // log structure is typically: { userSn, deviceUserId, recordTime, ip }
            // Note: deviceUserId is what we map to employees.device_user_id

            const timestamp = new Date(log.recordTime).toISOString();
            const deviceUserId = log.deviceUserId;

            // Simple logic: Insert and ignore duplicates (relies on unique constraint in DB)
            const { error } = await supabase
                .from('attendance_logs')
                .insert({
                    device_user_id: deviceUserId,
                    timestamp: timestamp,
                    punch_type: 'check_in' // Defaulting to check_in as devices often don't distinguish or logic is complex
                })
                .select() // to check if it returned data
                .maybeSingle();

            if (error) {
                // Ignore unique constraint violation (code 23505 in Postgres)
                if (error.code !== '23505') {
                    console.error(`Error syncing record for User ${deviceUserId} at ${timestamp}:`, error.message);
                } else {
                    // console.log(`Skipping duplicate: User ${deviceUserId} at ${timestamp}`);
                }
            } else {
                console.log(`Synced: User ${deviceUserId} at ${timestamp}`);
            }
        }

        console.log('Sync complete.');

        // Disconnect
        await zk.disconnect();

    } catch (e) {
        console.error('Error connecting or syncing:', e);
        if (e.code === 'EHOSTUNREACH') {
            console.error('Device unreachable. Check IP address and network connection.');
        }
    }
};

testDeviceConnection();
