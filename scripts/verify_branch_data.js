import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where, limit } from "firebase/firestore";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, "../.env") });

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

const PEELAMADU_ID = "1223e1e3-eb6b-46dd-a297-e5fe96e75993";

async function verifyLogs() {
    console.log(`Checking logs for Branch ID: ${PEELAMADU_ID}`);

    // Check for any logs for this branch
    const q = query(collection(db, "attendance_logs"), where("branch_id", "==", PEELAMADU_ID), limit(20));
    const snap = await getDocs(q);

    console.log(`Found ${snap.size} logs for this branch (limit 20).`);
    snap.forEach(d => {
        const data = d.data();
        console.log(`Log ID: ${d.id}, Emp ID: ${data.device_user_id}, Timestamp: ${data.timestamp}`);
    });

    // Check employees for this branch
    const eq = query(collection(db, "employees"), where("branch_id", "==", PEELAMADU_ID));
    const eSnap = await getDocs(eq);
    console.log(`Found ${eSnap.size} employees assigned to this branch.`);
    eSnap.forEach(d => {
        console.log(`Emp: ${d.data().name}, Device ID: ${d.data().device_user_id}`);
    });
}

verifyLogs();
