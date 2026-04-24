
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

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

async function checkLogs() {
    console.log('--- LATEST ATTENDANCE LOGS ---');
    const q = query(collection(db, 'attendance_logs'), orderBy('timestamp', 'desc'), limit(10));
    const snap = await getDocs(q);
    
    snap.forEach(doc => {
        const data = doc.data();
        console.log(`[${data.timestamp}] UID: ${data.device_user_id}, Type: ${data.punch_type}, Device: ${data.device_sn}, Branch: ${data.branch_id}`);
    });
    process.exit(0);
}

checkLogs().catch(err => {
    console.error(err);
    process.exit(1);
});
