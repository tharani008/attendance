
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where, orderBy } from "firebase/firestore";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
    const today = "2026-03-11";
    console.log(`Checking all logs for ${today}...`);
    const q = query(
        collection(db, "attendance_logs"),
        where("timestamp", ">=", today + "T00:00:00"),
        where("timestamp", "<=", today + "T23:59:59")
    );
    
    const snap = await getDocs(q);
    console.log(`Found ${snap.size} logs today.`);
    snap.forEach(d => {
        const data = d.data();
        console.log(`User: ${data.device_user_id}, Time: ${data.timestamp}, Type: ${data.punch_type}, SN: ${data.device_sn}`);
    });

    process.exit(0);
}

checkToday().catch(err => {
    console.error(err);
    process.exit(1);
});
