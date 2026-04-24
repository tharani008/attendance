
import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore";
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

async function directLookup() {
    console.log("Looking up Device A250900779...");
    const dSnap = await getDoc(doc(db, "devices", "A250900779"));
    if (dSnap.exists()) {
        console.log("Device FOUND:", dSnap.data());
    } else {
        console.log("Device NOT FOUND.");
    }

    console.log("\nLooking up Branch 6948a33c-3cc9-46b6-9b02-fc07c0448f89...");
    const bSnap = await getDoc(doc(db, "branches", "6948a33c-3cc9-46b6-9b02-fc07c0448f89"));
    if (bSnap.exists()) {
        console.log("Branch FOUND:", bSnap.data());
    } else {
        console.log("Branch NOT FOUND.");
    }
    
    process.exit(0);
}
directLookup();
