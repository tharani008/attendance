import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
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

async function findUniqueSNs() {
    console.log("Checking unique device SNs in attendance logs...");
    const q = collection(db, 'attendance_logs');
    
    try {
        const snap = await getDocs(q);
        const sns = new Set();
        snap.docs.forEach(doc => {
            const d = doc.data();
            if (d.device_sn) {
                sns.add(d.device_sn);
            }
        });
        
        console.log(`Found ${sns.size} unique device SNs in logs:`);
        sns.forEach(sn => console.log(`- ${sn}`));
    } catch (error) {
        console.error("Error fetching logs:", error);
    }
}

findUniqueSNs().catch(console.error);
