import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '.env') });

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

async function checkDevices() {
    try {
        const coll = collection(db, 'devices');
        const snapshot = await getDocs(coll);
        
        console.log('Registered Devices Status:');
        snapshot.docs.forEach(doc => {
            const data = doc.data();
            console.log(`- SN: ${doc.id}`);
            console.log(`  Last Seen: ${data.last_seen}`);
            console.log(`  IP: ${data.ip_address}`);
            console.log(`  Status: ${data.status}`);
        });
    } catch (error) {
        console.error('Error checking device status:', error);
    }
}

checkDevices();
