import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, getDocs, where } from 'firebase/firestore';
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

async function findAdmin() {
    console.log("Searching for admin users...");
    const q = query(
        collection(db, 'employees'), 
        where('role', 'in', ['admin', 'manager', 'branch_admin'])
    );
    
    try {
        const snap = await getDocs(q);
        
        if (snap.empty) {
            console.log("No admin users found.");
            return;
        }

        console.log(`Found ${snap.size} admin users:`);
        snap.docs.forEach(doc => {
            const d = doc.data();
            console.log(`Name: ${d.name} | Email: ${d.email} | Role: ${d.role}`);
        });
    } catch (error) {
        console.error("Error searching for admin:", error);
    }
}

findAdmin().catch(console.error);
