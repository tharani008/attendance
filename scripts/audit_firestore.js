import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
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

const collections = [
    'branches',
    'employees',
    'devices',
    'holidays',
    'attendance_logs',
    'leave_requests',
    'permission_requests'
];

async function countAll() {
    console.log("📊 Firestore Data Inventory:");
    console.log("--------------------------");
    for (const collName of collections) {
        try {
            const snapshot = await getDocs(collection(db, collName));
            console.log(`🔹 ${collName.padEnd(20)}: ${snapshot.size} records`);
        } catch (e) {
            console.error(`❌ Error counting ${collName}:`, e.message);
        }
    }
}

countAll();
