import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, getDocs, where, limit } from 'firebase/firestore';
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

async function checkStaff() {
    console.log("Checking employee mappings...");
    const q = collection(db, 'employees');
    
    try {
        const snap = await getDocs(q);
        console.log(`Total Employees: ${snap.size}`);
        
        snap.docs.forEach(doc => {
            const d = doc.data();
            console.log(`[ID: ${d.device_user_id}] Name: ${d.name} | Branch: ${d.branch_id}`);
        });

        const devices = await getDocs(collection(db, 'devices'));
        console.log(`\nRegistered Devices: ${devices.size}`);
        devices.docs.forEach(doc => {
            const d = doc.data();
            console.log(`[SN: ${doc.id}] Branch: ${d.branch_id} | Status: ${d.status}`);
        });

    } catch (error) {
        console.error("Error fetching staff:", error);
    }
}

checkStaff().catch(console.error);
