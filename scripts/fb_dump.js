
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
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

async function dumpAll() {
    const data = {
        branches: [],
        devices: [],
        employees: []
    };

    const bSnap = await getDocs(collection(db, 'branches'));
    bSnap.forEach(doc => data.branches.push({ id: doc.id, ...doc.data() }));

    const dSnap = await getDocs(collection(db, 'devices'));
    dSnap.forEach(doc => data.devices.push({ id: doc.id, ...doc.data() }));

    const eSnap = await getDocs(collection(db, 'employees'));
    eSnap.forEach(doc => data.employees.push({ id: doc.id, ...doc.data() }));

    fs.writeFileSync('fb_dump.json', JSON.stringify(data, null, 2));
    console.log('Dumped to fb_dump.json');
    process.exit(0);
}

dumpAll().catch(err => {
    console.error(err);
    process.exit(1);
});
