import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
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

async function checkDevice() {
    const sn = 'NFZ8253801012';
    console.log(`Checking device: ${sn}`);
    try {
        const snap = await getDoc(doc(db, 'devices', sn));
        if (snap.exists()) {
            console.log('Device Data:', JSON.stringify(snap.data(), null, 2));
        } else {
            console.log('Device NOT FOUND');
        }
    } catch (e) {
        console.error('Error:', e);
    }
}

checkDevice();
