import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs } from 'firebase/firestore';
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

const checkTypes = async () => {
    console.log("Checking employee data types...");
    const empSnap = await getDocs(collection(db, 'employees'));
    empSnap.docs.forEach(doc => {
        const data = doc.data();
        const id = data.device_user_id;
        console.log(`[EMP] ${data.name} - ID: ${id} (${typeof id})`);
    });

    console.log("\nChecking log data types for today...");
    const today = new Date().toISOString().split('T')[0];
    const q = query(collection(db, 'attendance_logs'), where('timestamp', '>=', today));
    const logSnap = await getDocs(q);
    logSnap.docs.forEach(doc => {
        const data = doc.data();
        const id = data.device_user_id;
        console.log(`[LOG] User: ${id} (${typeof id}) - Time: ${data.timestamp} - Type: ${data.punch_type}`);
    });
};

checkTypes().then(() => process.exit(0));
