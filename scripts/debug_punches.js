import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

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

const debugPunches = async (dateStr) => {
    console.log(`Checking punches for ${dateStr}...`);

    const start = new Date(dateStr);
    start.setHours(0, 0, 0, 0);
    const end = new Date(dateStr);
    end.setHours(23, 59, 59, 999);

    const q = query(
        collection(db, 'attendance_logs'),
        where('timestamp', '>=', start.toISOString()),
        where('timestamp', '<=', end.toISOString()),
        orderBy('timestamp', 'asc')
    );

    const snap = await getDocs(q);
    console.log(`Found ${snap.size} logs.`);

    const employees = {};
    snap.docs.forEach(doc => {
        const data = doc.data();
        const uid = data.device_user_id;
        if (!employees[uid]) employees[uid] = [];
        employees[uid].push({
            id: doc.id,
            time: data.timestamp,
            type: data.punch_type,
            source: data.source || 'device'
        });
    });

    for (const [uid, punches] of Object.entries(employees)) {
        console.log(`\nUser ID: ${uid}`);
        punches.forEach((p, idx) => {
            console.log(`  [${idx}] ${p.time} - ${p.type} (${p.source})`);
        });
    }
};

const targetDate = process.argv[2] || new Date().toISOString().split('T')[0];
debugPunches(targetDate).then(() => process.exit(0));
