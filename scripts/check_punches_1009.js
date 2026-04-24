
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

async function checkPunches() {
    const userId = 1009;
    console.log(`--- Punches for User ID: ${userId} ---`);
    const q = query(collection(db, 'attendance_logs'), where('device_user_id', '==', userId));
    const snap = await getDocs(q);
    if (snap.empty) {
        console.log('No punches found for user ID:', userId);
    } else {
        snap.forEach(doc => {
            console.log(JSON.stringify({ id: doc.id, ...doc.data() }, null, 2));
        });
    }
}

checkPunches().catch(console.error);
