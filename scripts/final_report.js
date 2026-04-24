import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import dotenv from "dotenv";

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

const collections = [
    'branches',
    'employees',
    'devices',
    'holidays',
    'attendance_logs',
    'leave_requests',
    'permission_requests'
];

async function generateReport() {
    console.log("📊 DATA SYNCHRONIZATION REPORT");
    console.log("================================");

    // 1. Read Local Dump
    let localData = {};
    try {
        const dumpPath = path.resolve(__dirname, '../full_db_dump_fixed.json');
        localData = JSON.parse(fs.readFileSync(dumpPath, 'utf8'));
    } catch (e) {
        console.error("❌ Error reading local dump:", e.message);
    }

    console.log(`\n${"Collection".padEnd(25)} | ${"Local Dump".padEnd(12)} | ${"Firestore".padEnd(12)} | ${"Status"}`);
    console.log("-".repeat(70));

    for (const coll of collections) {
        const localCount = Array.isArray(localData[coll]) ? localData[coll].length : 0;
        let firestoreCount = 0;
        try {
            const snapshot = await getDocs(collection(db, coll));
            firestoreCount = snapshot.size;
        } catch (e) {
            console.error(`Error counting ${coll}:`, e.message);
        }

        const status = localCount === firestoreCount ? "✅ Synced" : (localCount > firestoreCount ? "⚠️ Missing" : "➕ Extra");
        console.log(`${coll.padEnd(25)} | ${String(localCount).padEnd(12)} | ${String(firestoreCount).padEnd(12)} | ${status}`);
    }
    console.log("================================");
}

generateReport();
