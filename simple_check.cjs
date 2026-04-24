const { initializeApp } = require('firebase/app');
const { getFirestore, collection, query, getDocs, where } = require('firebase/firestore');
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

async function simpleCheck() {
    console.log("Simple query check for ID: 9");
    const q1 = query(collection(db, 'attendance_logs'), where('device_user_id', '==', 9));
    const snap1 = await getDocs(q1);
    console.log(`Found ${snap1.size} logs with ID 9 (Number).`);

    const q2 = query(collection(db, 'attendance_logs'), where('device_user_id', '==', "9"));
    const snap2 = await getDocs(q2);
    console.log(`Found ${snap2.size} logs with ID "9" (String).`);
    
    if (snap1.size > 0 || snap2.size > 0) {
        const sample = (snap1.docs[0] || snap2.docs[0]).data();
        console.log("Sample log timestamp:", sample.timestamp);
    }
}

simpleCheck().catch(err => {
    console.error("Query failed:", err.message);
    if (err.message.includes("index")) {
        console.log("CRITICAL: Missing Firestore Index. Link:", err.message);
    }
});
