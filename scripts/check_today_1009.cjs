
const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, query, where } = require("firebase/firestore");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({ path: path.resolve(__dirname, "../.env") });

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

async function checkToday() {
    const today = new Date().toISOString().split('T')[0];
    console.log("Checking logs for today:", today);
    const q = query(collection(db, "attendance_logs"), where("device_user_id", "==", 1009));
    const snap = await getDocs(q);
    console.log(`Found ${snap.size} logs for 1009.`);
    snap.forEach(d => {
        const data = d.data();
        if (data.timestamp.startsWith(today)) {
            console.log(`NEW PUNCH: ${data.timestamp} - Type: ${data.punch_type}`);
        } else {
             console.log(`Old Punch: ${data.timestamp} - Type: ${data.punch_type}`);
        }
    });
    process.exit(0);
}
checkToday();
