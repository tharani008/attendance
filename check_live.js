import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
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

async function checkRecentActivity() {
    console.log('Checking for activity in the last 15 minutes...');
    const fifteenMinsAgo = new Date(Date.now() - 15 * 60 * 1000);
    
    try {
        const q = query(
            collection(db, 'attendance_logs'),
            where('timestamp', '>=', fifteenMinsAgo.toISOString()),
            orderBy('timestamp', 'desc')
        );
        const snapshot = await getDocs(q);
        console.log(`Found ${snapshot.size} logs in the last 15 minutes.`);
        snapshot.forEach(doc => {
            const data = doc.data();
            console.log(`- ${data.timestamp} | User: ${data.device_user_id} | SN: ${data.sn || 'N/A'}`);
        });

        const devSnap = await getDocs(query(collection(db, 'devices'), where('sn', '==', 'NFZ8253801012')));
        if (!devSnap.empty) {
            const devData = devSnap.docs[0].data();
            console.log(`Target Device Status: ${devData.status} | Last Seen: ${devData.last_seen}`);
        } else {
            console.log('Target Device NOT FOUND in devices collection.');
        }
    } catch (error) {
        console.error('Error:', error);
    }
}

checkRecentActivity();
