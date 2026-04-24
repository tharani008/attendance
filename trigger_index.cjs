const { initializeApp } = require('firebase/app');
const { getFirestore, collection, query, getDocs, where, orderBy } = require('firebase/firestore');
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

async function triggerIndexError() {
    console.log("Triggering complex query...");
    const deviceIds = ["9", 9, "09", 09]; // Cover all bases
    const start = "2026-03-01T00:00:00.000Z";
    const end = "2026-03-31T23:59:59.999Z";

    const q = query(
        collection(db, 'attendance_logs'),
        where('device_user_id', 'in', deviceIds),
        where('timestamp', '>=', start),
        where('timestamp', '<=', end),
        orderBy('timestamp', 'asc')
    );

    try {
        const snap = await getDocs(q);
        console.log(`Success! Found ${snap.size} logs.`);
    } catch (err) {
        console.log("QUERY FAILED AS EXPECTED.");
        console.log("Error Code:", err.code);
        console.log("Error Message:", err.message);
    }
}

triggerIndexError().catch(console.error);
