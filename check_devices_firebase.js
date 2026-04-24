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

async function checkDevices() {
    console.log("Checking device status...");
    const q = collection(db, 'devices');
    
    try {
        const snap = await getDocs(q);
        
        if (snap.empty) {
            console.log("No devices found.");
            return;
        }

        console.log(`Found ${snap.size} devices:`);
        snap.docs.forEach(doc => {
            const d = doc.data();
            console.log(`SN: ${doc.id} | Status: ${d.status} | Last Seen: ${d.last_seen} | IP: ${d.ip_address}`);
        });
    } catch (error) {
        console.error("Error fetching devices:", error);
    }
}

checkDevices().catch(console.error);
