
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
    console.log("Checking logs for March 11, 2026...");
    const snap = await getDocs(collection(db, "attendance_logs"));
    const todayLogs = snap.docs
        .map(d => ({id: d.id, ...d.data()}))
        .filter(l => l.timestamp.startsWith("2026-03-11"))
        .sort((a,b) => a.timestamp.localeCompare(b.timestamp));

    console.log(`Found ${todayLogs.length} logs for today.`);
    todayLogs.forEach(l => {
        console.log(`[${l.timestamp}] User: ${l.device_user_id}, Type: ${l.punch_type}, SN: ${l.device_sn}`);
    });
    process.exit(0);
}
checkToday();
