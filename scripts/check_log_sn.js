import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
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

const checkLogSN = async () => {
    const today = new Date().toISOString().split('T')[0];
    const start = new Date(today);
    start.setHours(0,0,0,0);
    const end = new Date(today);
    end.setHours(23,59,59,999);

    console.log(`Checking Log SN for ${today}...`);

    const q = query(
        collection(db, 'attendance_logs'),
        where('timestamp', '>=', start.toISOString()),
        where('timestamp', '<=', end.toISOString())
    );

    const snap = await getDocs(q);
    snap.docs.forEach(doc => {
        const data = doc.data();
        console.log(`[LOG] Time: ${data.timestamp}, User: ${data.device_user_id}, Type: ${data.punch_type}, SN: ${data.device_sn || 'MISSING'}`);
    });
};

checkLogSN().then(() => process.exit(0)).catch(e => {
    console.error(e);
    process.exit(1);
});
