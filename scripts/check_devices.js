import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Root is one level up from scripts/
dotenv.config({ path: resolve(__dirname, "../.env") });

console.log("PROJECT_ID:", process.env.VITE_FIREBASE_PROJECT_ID);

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

async function checkDevices() {
    console.log("--- Devices in Firestore ---");
    const snap = await getDocs(collection(db, "devices"));
    console.log("Count:", snap.size);
    snap.forEach(d => {
        console.log(`SN: [${d.id}]`, JSON.stringify(d.data(), null, 2));
    });
}

checkDevices();
