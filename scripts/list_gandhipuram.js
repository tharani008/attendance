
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

async function listGandhipuramEmployees() {
    const branchId = '1adc4486-7ec8-46b6-9b02-fc07c0448f89';
    console.log(`--- Employees for Branch: ${branchId} (Gandhipuram) ---`);
    const q = query(collection(db, 'employees'), where('branch_id', '==', branchId));
    const snap = await getDocs(q);
    snap.forEach(doc => {
        const data = doc.data();
        console.log(`ID: ${String(data.device_user_id).padEnd(5)} | Name: ${data.name}`);
    });
}

listGandhipuramEmployees().catch(console.error);
