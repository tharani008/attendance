const { initializeApp } = require('firebase/app');
const { getFirestore, collection, query, where, getDocs, orderBy } = require('firebase/firestore');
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

async function checkLogs() {
    console.log("Searching logs for ID: 9 and '9'...");
    
    // Check both formats
    const ids = [9, "9"];
    
    const logsSnap = await getDocs(query(
        collection(db, 'attendance_logs'),
        where('device_user_id', 'in', ids),
        where('timestamp', '>=', '2026-03-01'),
        where('timestamp', '<=', '2026-03-31'),
        orderBy('timestamp', 'asc')
    ));

    console.log(`Found ${logsSnap.size} logs.`);
    logsSnap.docs.forEach(doc => {
        const d = doc.data();
        console.log(` - ${d.timestamp} | Type: ${d.punch_type} | ID: ${d.device_user_id} (${typeof d.device_user_id})`);
    });
    
    if (logsSnap.size === 0) {
        console.log("\nSearching for ANY logs in March to verify data exists...");
        const anyLogs = await getDocs(query(
            collection(db, 'attendance_logs'),
            where('timestamp', '>=', '2026-03-14'),
            where('timestamp', '<=', '2026-03-14T23:59:59')
        ));
        console.log(`Found ${anyLogs.size} logs for today across all employees.`);
    }
}

checkLogs().catch(console.error);
