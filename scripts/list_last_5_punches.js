import { initializeApp } from "firebase/app";
import { getFirestore, collection, query, getDocs, orderBy, limit } from "firebase/firestore";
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

async function checkLast5() {
    try {
        const q = query(
            collection(db, "attendance_logs"),
            orderBy("timestamp", "desc"),
            limit(5)
        );
        const querySnapshot = await getDocs(q);
        
        console.log(`--- LAST 5 PUNCHES ---`);
        querySnapshot.forEach((doc) => {
            const data = doc.data();
            console.log(`Time: ${data.timestamp} | User: ${data.device_user_id} | SN: ${data.device_sn}`);
        });
        console.log(`----------------------`);
    } catch (e) {
        console.error("Error reading Firestore:", e);
    }
}

checkLast5();
