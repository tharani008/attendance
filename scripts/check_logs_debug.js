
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

async function checkLogs() {
    const datesToCheck = ["2026-03-11", "2026-03-06"];
    console.log(`Checking logs for dates: ${datesToCheck.join(", ")}`);

    for (const date of datesToCheck) {
        console.log(`\n--- Searching for ${date} ---`);
        const q = query(
            collection(db, "attendance_logs"),
            where("timestamp", ">=", date + "T00:00:00"),
            where("timestamp", "<=", date + "T23:59:59")
        );
        
        try {
            const snap = await getDocs(q);
            console.log(`Found ${snap.size} logs for ${date}`);
            snap.forEach(doc => {
                const data = doc.data();
                console.log(`ID: ${doc.id}, User: ${data.device_user_id}, Time: ${data.timestamp}, Type: ${data.punch_type}`);
            });
        } catch (err) {
            console.error(`Error fetching for ${date}:`, err.message);
        }
    }

    // Also check for ANY recent logs (last 5)
    console.log("\n--- Last 5 Recent Logs ---");
    const lastQ = query(collection(db, "attendance_logs"), orderBy("timestamp", "desc"));
    const lastSnap = await getDocs(lastQ);
    lastSnap.docs.slice(0, 5).forEach(doc => {
        const data = doc.data();
        console.log(`ID: ${doc.id}, User: ${data.device_user_id}, Time: ${data.timestamp}, Type: ${data.punch_type}`);
    });

    process.exit(0);
}

checkLogs();
