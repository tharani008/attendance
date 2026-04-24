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

// Memory-based punch cooldown (UserId -> LastPunchTimestamp)
const lastPunchTimes = new Map();
const COOLDOWN_MS = 5 * 60 * 1000;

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
            console.log('Raw Log from Device:', JSON.stringify(log));
            // log structure: { deviceUserId, recordTime, verifyMode, attType }
            const timestamp = new Date(log.recordTime).toISOString();
            const deviceUserId = log.deviceUserId;
            const verifyMode = log.verifyMode;

            // Removal of strict MFA check - allow any valid verification mode EXCEPT Password (3)
            // Mode 1: Finger, Mode 4: RFID/Card, Mode 15: Finger+Card (MFA), Mode 2: Card (Alternate)
            const isValidMode = verifyMode > 0 && verifyMode !== 3;

            if (!isValidMode) {
                log(`[REJECTED] User ${deviceUserId} at ${timestamp}: Invalid or Unauthorized mode (${verifyMode === 3 ? 'PIN/Password' : verifyMode}).`);
                continue;
            }

            // 5. Strict Daily Limits: Determine Punch Type based on existing logs for that date
            const logDate = new Date(timestamp);
            const startOfDay = new Date(logDate);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(logDate);
            endOfDay.setHours(23, 59, 59, 999);

            const { data: dayLogs } = await supabase
                .from('attendance_logs')
                .select('punch_type')
                .eq('device_user_id', deviceUserId)
                .gte('timestamp', startOfDay.toISOString())
                .lte('timestamp', endOfDay.toISOString());

            const existingTypes = (dayLogs || []).map(l => l.punch_type);
            let punchType = null;

            const curHour = logDate.getHours();
            const curMin = logDate.getMinutes();
            const isLunchTime = (curHour === 13) || (curHour === 14 && curMin <= 30);

            if (!existingTypes.includes('check_in')) {
                punchType = 'check_in';
            } else if (isLunchTime) {
                if (!existingTypes.includes('lunch_out')) punchType = 'lunch_out';
                else if (!existingTypes.includes('lunch_in')) punchType = 'lunch_in';
                else if (!existingTypes.includes('check_out')) punchType = 'check_out';
            } else {
                if (!existingTypes.includes('check_out')) punchType = 'check_out';
            }

            if (!punchType) {
                // Already has this record or slot filled
                continue;
            }

            // Cooldown logic: Ignore rapid repeated records (within 5 minutes)
            const logTime = new Date(timestamp).getTime();
            const lastPunch = lastPunchTimes.get(deviceUserId);
            if (lastPunch && Math.abs(logTime - lastPunch) < COOLDOWN_MS) {
                // console.log(`[IGNORED] Duplicate record for User ${deviceUserId} at ${timestamp} (within cooldown).`);
                continue;
            }
            lastPunchTimes.set(deviceUserId, logTime);

            // Simple logic: Insert and ignore duplicates
            const { error } = await supabase
                .from('attendance_logs')
                .insert({
                    device_user_id: deviceUserId,
                    timestamp: timestamp,
                    punch_type: punchType,
                    verify_mode: verifyMode
                })
                .select()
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
