import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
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

async function checkTodayPunches() {
    const today = new Date().toISOString().split('T')[0];
    console.log(`Checking for punches on: ${today}`);
    
    try {
        const q = query(
            collection(db, 'attendance_logs'),
            where('timestamp', '>=', today + 'T00:00:00Z'),
            where('timestamp', '<=', today + 'T23:59:59Z'),
            orderBy('timestamp', 'desc')
        );
        const snapshot = await getDocs(q);
        console.log(`Found ${snapshot.size} logs for today.`);
        snapshot.forEach(doc => {
            const data = doc.data();
            console.log(`- ${data.timestamp} | User: ${data.device_user_id} | Type: ${data.punch_type}`);
        });
    } catch (error) {
        console.error('Error:', error);
    }
}

checkTodayPunches();
