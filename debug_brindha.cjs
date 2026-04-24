const { initializeApp } = require('firebase/app');
const { getFirestore, collection, query, where, getDocs } = require('firebase/firestore');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, '.env.production') });

const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID
};

// Fallback to manual if env not loaded (common in some setups)
if (!firebaseConfig.apiKey) {
    console.log("Env not loaded, using local .env info if available...");
    // Brindha's screenshot shows she's on localhost:5173.
}

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function checkBrindha() {
    console.log("Checking employee 'Brindha'...");
    const empSnap = await getDocs(query(collection(db, 'employees'), where('name', '>=', 'Brindha'), where('name', '<=', 'Brindha\uf8ff')));
    
    if (empSnap.empty) {
        console.log("No employee found with name Brindha.");
        return;
    }

    const emp = empSnap.docs[0].data();
    console.log("Employee Record:", JSON.stringify(emp, null, 2));
    
    const deviceId = emp.device_user_id;
    console.log("Device User ID:", deviceId, typeof deviceId);

    const deviceIds = [deviceId];
    if (typeof deviceId === 'string' && !isNaN(deviceId) && deviceId.trim() !== '') {
        deviceIds.push(Number(deviceId));
    } else if (typeof deviceId === 'number') {
        deviceIds.push(String(deviceId));
    }
    console.log("Searching logs for IDs:", deviceIds);

    const logsSnap = await getDocs(query(
        collection(db, 'attendance_logs'),
        where('device_user_id', 'in', deviceIds),
        where('timestamp', '>=', '2026-03-01'),
        where('timestamp', '<=', '2026-03-31')
    ));

    console.log(`Found ${logsSnap.size} logs for March 2026.`);
    logsSnap.docs.slice(0, 5).forEach(doc => {
        console.log(" - ", doc.data().timestamp, doc.data().punch_type || 'unspecified');
    });

    console.log("\nChecking Holidays...");
    const holsSnap = await getDocs(collection(db, 'holidays'));
    console.log(`Found ${holsSnap.size} holidays.`);
    holsSnap.docs.forEach(doc => {
        const h = doc.data();
        if (!h.date) console.log("WARNING: Holiday missing date field:", JSON.stringify(h));
    });
}

checkBrindha().catch(console.error);
