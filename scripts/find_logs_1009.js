
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";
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

async function findLogs() {
    console.log("Searching for ANY attendance_logs with device_user_id 1009 (String or Number)...");
    const snap = await getDocs(collection(db, "attendance_logs"));
    const matches = snap.docs
        .filter(d => String(d.data().device_user_id) === "1009")
        .map(d => ({id: d.id, ...d.data()}));
    
    console.log(`Found ${matches.length} matches.`);
    console.log(JSON.stringify(matches, null, 2));
    process.exit(0);
}

findLogs().catch(err => {
    console.error(err);
    process.exit(1);
});
