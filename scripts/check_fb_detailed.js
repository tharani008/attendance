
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

async function checkDetailedRecords() {
    console.log('--- BRANCHES ---');
    const branches = {};
    const branchesSnap = await getDocs(collection(db, 'branches'));
    branchesSnap.forEach(doc => {
        branches[doc.id] = doc.data().name;
        console.log(`[Branch ID: ${doc.id}] Name: ${doc.data().name}`);
    });

    console.log('\n--- DEVICES ---');
    const devicesSnap = await getDocs(collection(db, 'devices'));
    devicesSnap.forEach(doc => {
        const data = doc.data();
        console.log(`[SN: ${data.sn}] Name: ${data.name}, Branch: ${branches[data.branch_id] || 'Unassigned'} (${data.branch_id})`);
    });

    console.log('\n--- EMPLOYEES ---');
    const empsSnap = await getDocs(collection(db, 'employees'));
    empsSnap.forEach(doc => {
        const data = doc.data();
        console.log(`[UID: ${data.device_user_id}] Name: ${data.name}, Branch: ${branches[data.branch_id] || 'Unassigned'} (${data.branch_id})`);
    });
    process.exit(0);
}

checkDetailedRecords().catch(err => {
    console.error(err);
    process.exit(1);
});
