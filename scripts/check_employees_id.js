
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

async function listEmployees() {
    console.log('--- Employees for User 1003 ---');
    const empSnap = await getDocs(query(collection(db, 'employees'), where('device_user_id', '==', 1003)));
    empSnap.forEach(doc => {
        console.log(JSON.stringify({ id: doc.id, ...doc.data() }, null, 2));
    });

    console.log('\n--- First 10 Employees ---');
    const allEmpSnap = await getDocs(collection(db, 'employees'));
    let count = 0;
    allEmpSnap.forEach(doc => {
        if (count < 10) {
            console.log(JSON.stringify({ id: doc.id, ...doc.data() }, null, 2));
            count++;
        }
    });
}

listEmployees().catch(console.error);
