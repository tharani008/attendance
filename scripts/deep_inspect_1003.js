
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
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

async function deepInspect() {
    console.log('--- Searching for Employees ---');
    const empQ1 = query(collection(db, 'employees'), where('device_user_id', '==', 1003));
    const empSnap1 = await getDocs(empQ1);
    console.log(`Found ${empSnap1.size} employees with ID 1003`);
    empSnap1.forEach(d => console.log('Emp:', d.id, d.data().name));

    const empQ2 = query(collection(db, 'employees'), where('name', '==', 'Queue Clearer (Auto)'));
    const empSnap2 = await getDocs(empQ2);
    console.log(`Found ${empSnap2.size} employees with name "Queue Clearer (Auto)"`);

    console.log('\n--- Searching for Attendance Logs today ---');
    // Using a broad search for 1003 logs
    const logQ = query(collection(db, 'attendance_logs'), where('device_user_id', '==', 1003));
    const logSnap = await getDocs(logQ);
    console.log(`Found ${logSnap.size} total logs for ID 1003`);
    logSnap.forEach(d => console.log('Log:', d.id, d.data().timestamp));
}

deepInspect().catch(console.error);
