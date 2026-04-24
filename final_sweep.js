import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where, orderBy, limit } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });

const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function sweep() {
    const cutoff = "2026-03-12T05:30:00.000Z"; // 11:00 AM IST
    console.log(`Checking for activity after: ${cutoff}`);

    try {
        // Check Devices
        const devSnap = await getDocs(collection(db, 'devices'));
        console.log('\n--- RECENT DEVICE ACTIVITY ---');
        let foundDev = false;
        devSnap.forEach(d => {
            const data = d.data();
            if (data.last_seen >= cutoff) {
                console.log(`Found Active Device: ${d.id}`);
                console.log(`  Last Seen: ${data.last_seen}`);
                console.log(`  IP: ${data.ip_address}`);
                foundDev = true;
            }
        });
        if (!foundDev) console.log('No devices checked in since 11:00 AM.');

        // Check Logs
        const logSnap = await getDocs(query(collection(db, 'attendance_logs'), where('timestamp', '>=', cutoff)));
        console.log('\n--- RECENT ATTENDANCE LOGS ---');
        if (logSnap.empty) {
            console.log('No new attendance logs found since 11:00 AM.');
        } else {
            logSnap.forEach(d => {
                const data = d.data();
                console.log(`Log ID: ${d.id}`);
                console.log(`  User: ${data.device_user_id}`);
                console.log(`  Time: ${data.timestamp}`);
                console.log(`  Type: ${data.punch_type}`);
            });
        }

    } catch (error) {
        console.error('Sweep failed:', error);
    }
}

sweep();
