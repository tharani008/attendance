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

async function checkTypes() {
    console.log("Checking types of recent logs...");
    const q = query(collection(db, 'attendance_logs'), orderBy('timestamp', 'desc'), limit(5));
    try {
        const snap = await getDocs(q);
        snap.docs.forEach(doc => {
            const d = doc.data();
            console.log(`ID: ${doc.id} | timestamp type: ${typeof d.timestamp} | value: ${d.timestamp}`);
            if (d.timestamp && d.timestamp.toDate) {
                console.log("  (It is a Firestore Timestamp object)");
            }
        });
    } catch (e) {
        console.error("Error: ", e);
    }
}

checkTypes().catch(console.error);
