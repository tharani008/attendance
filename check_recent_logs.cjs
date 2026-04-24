const { initializeApp } = require('firebase/app');
const { getFirestore, collection, query, limit, getDocs, orderBy, where } = require('firebase/firestore');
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

async function checkRecentLogs() {
    console.log("Fetching logs from March 14, 2026...");
    const q = query(
        collection(db, 'attendance_logs'), 
        where('timestamp', '>=', '2026-03-14'),
        where('timestamp', '<=', '2026-03-14T23:59:59'),
        limit(20)
    );
    const snap = await getDocs(q);
    
    if (snap.empty) {
        console.log("No logs found for today!");
        return;
    }

    console.log(`Found ${snap.size} logs for today.`);
    snap.docs.forEach(doc => {
        const d = doc.data();
        console.log(`Log ID: ${doc.id} | User ID: ${d.device_user_id} (${typeof d.device_user_id}) | Name: ${d.name} | Timestamp: ${d.timestamp}`);
    });
}

checkRecentLogs().catch(console.error);
