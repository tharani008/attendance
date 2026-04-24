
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

async function checkRecords() {
    console.log('--- Branches ---');
    const branchesSnap = await getDocs(collection(db, 'branches'));
    branchesSnap.forEach(doc => {
        console.log(`${doc.id}: ${doc.data().name} (${doc.data().location})`);
    });

    console.log('\n--- Devices ---');
    const devicesSnap = await getDocs(collection(db, 'devices'));
    devicesSnap.forEach(doc => {
        console.log(`${doc.id}: ${doc.data().name} (SN: ${doc.data().sn}, Branch: ${doc.data().branch_id})`);
    });
    process.exit(0);
}

checkRecords().catch(err => {
    console.error(err);
    process.exit(1);
});
