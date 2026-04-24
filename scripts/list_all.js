
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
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

async function listAll() {
    const branchesSnap = await getDocs(collection(db, 'branches'));
    const branches = {};
    branchesSnap.forEach(doc => {
        branches[doc.id] = doc.data().name;
    });
    console.log('BRANCHES:', JSON.stringify(branches, null, 2));

    const devicesSnap = await getDocs(collection(db, 'devices'));
    const devices = [];
    devicesSnap.forEach(doc => {
        devices.push({ id: doc.id, ...doc.data() });
    });
    console.log('DEVICES:', JSON.stringify(devices, null, 2));
}

listAll().catch(console.error);
