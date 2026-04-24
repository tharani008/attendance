import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, getDocs, limit, orderBy } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkRecentLogs() {
    console.log("Fetching the 10 most recent logs...");
    const q = query(
        collection(db, 'attendance_logs'), 
        orderBy('timestamp', 'desc'),
        limit(10)
    );
    
    try {
        const snap = await getDocs(q);
        
        if (snap.empty) {
            console.log("No logs found at all.");
            return;
        }

        console.log(`Found ${snap.size} most recent logs:`);
        snap.docs.forEach(doc => {
            const d = doc.data();
            console.log(`[${d.timestamp}] User: ${d.device_user_id} | Type: ${d.punch_type} | Device: ${d.device_sn}`);
        });
    } catch (error) {
        console.error("Error fetching recent logs:", error);
    }
}

checkRecentLogs().catch(console.error);
