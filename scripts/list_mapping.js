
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

async function listMapping() {
    const branchesSnap = await getDocs(collection(db, 'branches'));
    const branches = {};
    branchesSnap.forEach(doc => {
        branches[doc.id] = doc.data().name;
    });

    const devicesSnap = await getDocs(collection(db, 'devices'));
    console.log('--- SN Mapping ---');
    devicesSnap.forEach(doc => {
        const data = doc.data();
        const branchName = branches[data.branch_id] || 'Unknown';
        console.log(`SN: ${doc.id.padEnd(15)} | Name: ${(data.name || 'N/A').padEnd(25)} | Branch: ${branchName} (${data.branch_id})`);
    });
}

listMapping().catch(console.error);
