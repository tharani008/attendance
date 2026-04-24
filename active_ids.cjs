const { initializeApp } = require('firebase/app');
const { getFirestore, collection, query, getDocs, where, limit, orderBy } = require('firebase/firestore');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '.env.production') });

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

async function findActiveIds() {
    console.log("Checking logs from March 1st to March 14th...");
    const q = query(
        collection(db, 'attendance_logs'),
        where('timestamp', '>=', '2026-03-01'),
        where('timestamp', '<=', '2026-03-14T23:59:59'),
        orderBy('timestamp', 'desc'),
        limit(50)
    );
    
    const snap = await getDocs(q);
    console.log(`Found ${snap.size} recent logs.`);
    
    const idSet = new Set();
    snap.docs.forEach(doc => {
        const d = doc.data();
        idSet.add(`${d.device_user_id} (${typeof d.device_user_id}) - ${d.name || 'Unknown'}`);
    });
    
    console.log("Active IDs in March:");
    idSet.forEach(idInfo => console.log(" - ", idInfo));
}

findActiveIds().catch(console.error);
