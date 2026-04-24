import { initializeApp } from "firebase/app";
import { getFirestore, collection, query, where, getDocs, orderBy, limit } from "firebase/firestore";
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

async function checkPunches() {
    const today = new Date().toISOString().split('T')[0];
    try {
        const q = query(
            collection(db, "attendance_logs"),
            where("timestamp", ">=", today),
            orderBy("timestamp", "desc"),
            limit(10)
        );
        const querySnapshot = await getDocs(q);
        
        console.log(`Found ${querySnapshot.size} punches for today.`);
        querySnapshot.forEach((doc) => {
            console.log(`${doc.id} =>`, JSON.stringify(doc.data(), null, 2));
        });
    } catch (e) {
        console.error("Error reading Firestore:", e);
    }
}

checkPunches();
