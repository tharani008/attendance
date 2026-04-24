
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, addDoc, setDoc, doc } from 'firebase/firestore';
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

async function registerGandhipuram() {
    console.log('Registering Gandhipuram Branch and Device in Firebase...');
    
    const branchName = 'Gandhipuram';
    const deviceSn = 'A250900779';
    
    // 1. Handle Branch
    const branchesRef = collection(db, 'branches');
    const branchQuery = query(branchesRef, where('name', '==', branchName));
    const branchSnap = await getDocs(branchQuery);
    
    let branchId;
    if (branchSnap.empty) {
        const newBranch = await addDoc(branchesRef, {
            name: branchName,
            location: 'Gandhipuram Branch'
        });
        branchId = newBranch.id;
        console.log(`Created new branch: ${branchName} (ID: ${branchId})`);
    } else {
        branchId = branchSnap.docs[0].id;
        console.log(`Found existing branch: ${branchName} (ID: ${branchId})`);
    }

    // 2. Handle Device
    // We use setDoc with SN as ID to match server.js logic (which uses SN as doc ID)
    const deviceRef = doc(db, 'devices', deviceSn);
    await setDoc(deviceRef, {
        sn: deviceSn,
        name: 'Gandhipuram Terminal',
        branch_id: branchId,
        status: 'online', // Set high for visibility initially
        last_seen: new Date().toISOString()
    }, { merge: true });

    console.log(`Successfully registered/updated device ${deviceSn} for branch ${branchName}.`);
    process.exit(0);
}

registerGandhipuram().catch(err => {
    console.error('Error during registration:', err);
    process.exit(1);
});
