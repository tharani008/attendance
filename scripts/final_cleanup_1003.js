
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where, deleteDoc, doc } from 'firebase/firestore';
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

async function finalCleanup() {
    console.log('--- Cleaning up ID 1003 ---');

    // 1. Delete Employees
    const empQ = query(collection(db, 'employees'), where('device_user_id', '==', 1003));
    const empSnap = await getDocs(empQ);
    console.log(`Found ${empSnap.size} employees with ID 1003`);
    for (const d of empSnap.docs) {
        await deleteDoc(doc(db, 'employees', d.id));
        console.log(`Deleted employee: ${d.id} (${d.data().name})`);
    }

    const empNameQ = query(collection(db, 'employees'), where('name', '==', 'Queue Clearer (Auto)'));
    const empNameSnap = await getDocs(empNameQ);
    console.log(`Found ${empNameSnap.size} employees with name "Queue Clearer (Auto)"`);
    for (const d of empNameSnap.docs) {
        await deleteDoc(doc(db, 'employees', d.id));
        console.log(`Deleted employee by name: ${d.id}`);
    }

    // 2. Delete Logs
    const logQ = query(collection(db, 'attendance_logs'), where('device_user_id', '==', 1003));
    const logSnap = await getDocs(logQ);
    console.log(`Found ${logSnap.size} logs for ID 1003`);
    for (const d of logSnap.docs) {
        await deleteDoc(doc(db, 'attendance_logs', d.id));
        console.log(`Deleted log: ${d.id}`);
    }

    console.log('Cleanup complete.');
}

finalCleanup().catch(console.error);
