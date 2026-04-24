
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, addDoc } from 'firebase/firestore';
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

async function addQueueClearer() {
    const branchId = '1adc4486-7ec8-46b6-9b02-fc07c0448f89';
    const empRef = collection(db, 'employees');
    await addDoc(empRef, {
        device_user_id: 1003,
        name: "Queue Clearer (Auto)",
        branch_id: branchId,
        created_at: new Date().toISOString(),
        role: "employee",
        salary_type: "Monthly",
        salary: 0,
        allowed_leaves: 0,
        fingerprint_count: 0
    });
    console.log('Added User 1003 to branch', branchId);
}

addQueueClearer().catch(console.error);
