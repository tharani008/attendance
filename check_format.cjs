const { initializeApp } = require('firebase/app');
const { getFirestore, collection, query, limit, getDocs, orderBy } = require('firebase/firestore');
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

async function checkLogFormat() {
    console.log("Fetching latest log to check format...");
    const q = query(collection(db, 'attendance_logs'), orderBy('timestamp', 'desc'), limit(1));
    const snap = await getDocs(q);
    
    if (snap.empty) {
        console.log("No logs found at all!");
        return;
    }

    const log = snap.docs[0].data();
    console.log("Latest Log Data:");
    console.log(JSON.stringify(log, null, 2));
    console.log("Timestamp type:", typeof log.timestamp);
}

checkLogFormat().catch(console.error);
