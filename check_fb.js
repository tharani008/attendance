import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getCountFromServer } from 'firebase/firestore';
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

async function checkLogs() {
    try {
        const coll = collection(db, 'attendance_logs');
        const snapshot = await getCountFromServer(coll);
        console.log('Total attendance logs in Firebase:', snapshot.data().count);
        
        const devicesColl = collection(db, 'devices');
        const devicesSnapshot = await getCountFromServer(devicesColl);
        console.log('Total devices in Firebase:', devicesSnapshot.data().count);
    } catch (error) {
        console.error('Error checking Firebase logs:', error);
    }
}

checkLogs();
