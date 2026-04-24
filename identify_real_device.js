import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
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

async function checkRealDevices() {
    try {
        console.log('--- Attendance Logs Device Info ---');
        const logsColl = collection(db, 'attendance_logs');
        const logsQ = query(logsColl, orderBy('timestamp', 'desc'), limit(10));
        const logsSnap = await getDocs(logsQ);
        
        const snsInLogs = new Set();
        logsSnap.docs.forEach(doc => {
            const data = doc.data();
            if (data.device_sn) snsInLogs.add(data.device_sn);
        });
        console.log('Unique SNs found in recent attendance logs:', Array.from(snsInLogs));

        console.log('\n--- Full Devices Collection ---');
        const devColl = collection(db, 'devices');
        const devSnap = await getDocs(devColl);
        devSnap.docs.forEach(doc => {
            const data = doc.data();
            console.log(`- ID/SN: ${doc.id}`);
            console.log(`  Name: ${data.name || 'N/A'}`);
            console.log(`  Last Seen: ${data.last_seen}`);
            console.log(`  IP: ${data.ip_address}`);
        });
    } catch (error) {
        console.error('Error:', error);
    }
}

checkRealDevices();
