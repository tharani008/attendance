import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";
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

async function checkDevice() {
    const sn = "NFZ8253801012";
    try {
        const docRef = doc(db, "devices", sn);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            console.log("DEVICE_FULL_DATA:", JSON.stringify(docSnap.data(), null, 2));
        } else {
            console.log("No such device found in Firestore!");
        }
    } catch (e) {
        console.error("Error reading Firestore:", e);
    }
}

checkDevice();
