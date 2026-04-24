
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

async function deleteTodayLogs() {
    const today = '2026-03-06';
    console.log(`--- Searching for logs on ${today} ---`);

    const q = collection(db, 'attendance_logs');
    const snap = await getDocs(q);
    
    let count = 0;
    for (const d of snap.docs) {
        const data = d.data();
        if (data.timestamp && data.timestamp.startsWith(today)) {
            console.log(`Deleting log: ${d.id} (User: ${data.device_user_id}, Time: ${data.timestamp})`);
            await deleteDoc(doc(db, 'attendance_logs', d.id));
            count++;
        }
    }
    console.log(`Successfully deleted ${count} logs for ${today}.`);
}

deleteTodayLogs().catch(console.error);
