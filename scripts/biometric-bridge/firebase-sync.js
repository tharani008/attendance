import ZKLib from 'node-zklib';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc, query, where, getDocs, getDoc, doc, setDoc } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load environment variables from the root .env file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Fix path: we are in scripts/biometric-bridge, so ../../.env is correct,
// but we MUST hardcode the IP for Gandhipuram regardless of what .env says.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    console.error('Missing Firebase credentials in .env');
    process.exit(1);
}

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// HARDCODE GANDHIPURAM IP directly, bypassing the faulty .env
const DEVICE_IP = '192.168.5.100';
const DEVICE_PORT = 4370;

// Memory-based punch cooldown (UserId -> LastPunchTimestamp)
const lastPunchTimes = new Map();
const COOLDOWN_MS = 5 * 60 * 1000;

const log = (msg) => {
    console.log(`[${new Date().toISOString()}] ${msg}`);
};

const syncFromDevice = async () => {
    log(`Attempting to connect to device at ${DEVICE_IP}:${DEVICE_PORT}...`);

    let zk;
    try {
        zk = new ZKLib(DEVICE_IP, DEVICE_PORT, 10000, 4000);
        await zk.createSocket();
        log('Connection established!');

        try {
            log('Fetching device SN...');
            const sn = await zk.getSerialNumber();
            const serialNumber = typeof sn === 'object' && sn !== null ? sn.data || 'A250900779' : sn;
            const DEVICE_SN = typeof serialNumber === 'string' && serialNumber !== '' ? serialNumber : 'A250900779';
            log(`Device SN: ${DEVICE_SN}`);

            log('Fetching attendance logs...');
            const logs = await zk.getAttendances();
            if (!logs || !logs.data) {
                log('No attendance logs returned from device.');
                return;
            }
            log(`Found ${logs.data.length} attendance records on device.`);

            // Pre-fetch Gandhipuram branch ID
            const branchesRef = collection(db, 'branches');
            const qBranch = query(branchesRef, where('name', '==', 'Gandhipuram'));
            const brachSnap = await getDocs(qBranch);
            let branchId = null;
            if (!brachSnap.empty) {
                branchId = brachSnap.docs[0].id;
                log(`Resolved Gandhipuram branch ID: ${branchId}`);
            } else {
                log('Could not find Gandhipuram branch in DB. Defaulting branch_id to null.');
            }

            let newRecordsCount = 0;

            // Sort logs chronologically to process them in order
            const sortedLogs = logs.data.sort((a, b) => new Date(a.recordTime) - new Date(b.recordTime));

            for (const record of sortedLogs) {
                const timestampStr = new Date(record.recordTime).toISOString();
                const deviceUserId = parseInt(record.deviceUserId, 10) || record.deviceUserId;
                const verifyMode = record.verifyMode;

                const isValidMode = verifyMode > 0 && verifyMode !== 3; // Excluding raw password mode
                if (!isValidMode) {
                    continue;
                }

                const logDate = new Date(timestampStr);
                const startOfDay = new Date(logDate);
                startOfDay.setHours(0, 0, 0, 0);
                const endOfDay = new Date(logDate);
                endOfDay.setHours(23, 59, 59, 999);

                // Fetch logs for this user on this day
                const attRef = collection(db, 'attendance_logs');
                const qLogs = query(
                    attRef,
                    where('device_user_id', '==', Number(deviceUserId))
                );
                const exLogsSnap = await getDocs(qLogs);

                const existingTypes = [];
                let isDuplicateTime = false;

                exLogsSnap.forEach(docSnap => {
                    const data = docSnap.data();
                    const d = new Date(data.timestamp);
                    if (d.getTime() >= startOfDay.getTime() && d.getTime() <= endOfDay.getTime()) {
                        existingTypes.push(data.punch_type);
                        if (data.timestamp === timestampStr) {
                            isDuplicateTime = true;
                        }
                    }
                });

                if (isDuplicateTime) {
                    continue;
                }

                const curHour = logDate.getHours();
                const curMin = logDate.getMinutes();
                const isLunchTime = (curHour === 13) || (curHour === 14 && curMin <= 30);

                let punchType = null;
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
                    continue; // Daily quota filled
                }

                // Check cooldown cache
                const logTimeMs = logDate.getTime();
                const lastPunchMs = lastPunchTimes.get(deviceUserId);
                if (lastPunchMs && Math.abs(logTimeMs - lastPunchMs) < COOLDOWN_MS) {
                    continue; // Too soon
                }
                lastPunchTimes.set(deviceUserId, logTimeMs);

                // Check employee branch (if employee exists)
                const empRef = collection(db, 'employees');
                const qEmp = query(empRef, where('device_user_id', '==', Number(deviceUserId)));
                const exEmpSnap = await getDocs(qEmp);
                let empBranchId = branchId; // default to Gandhipuram

                if (!exEmpSnap.empty) {
                    empBranchId = exEmpSnap.docs[0].data().branch_id || branchId;
                } else {
                    log(`User ${deviceUserId} not found in employees collection. Syncing anyway using branch ID ${empBranchId}.`);
                }

                await addDoc(attRef, {
                    device_user_id: Number(deviceUserId),
                    timestamp: timestampStr,
                    punch_type: punchType,
                    verify_mode: verifyMode,
                    branch_id: empBranchId,
                    device_sn: DEVICE_SN
                });

                log(`[SUCCESS] Synced ${punchType} for User ${deviceUserId} at ${timestampStr} in Branch ${empBranchId}`);
                newRecordsCount++;
            }

            log(`Sync complete. Inserted ${newRecordsCount} new records.`);

        } catch (innerE) {
            log(`Error fetching data over ZKLib: ${innerE.message}`);
        }

        await zk.disconnect();
        log('Disconnected from device.');
        process.exit(0);

    } catch (e) {
        log(`Error connecting to ZKTeco: ${e.message}`);
        if (e.code === 'EHOSTUNREACH' || e.code === 'ETIMEDOUT') {
            log('Device unreachable. Check IP, Port, and Network.');
        }
        process.exit(1);
    }
};

syncFromDevice();
