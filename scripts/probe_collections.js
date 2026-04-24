
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, listCollections } from "firebase/firestore";
// Note: listCollections is only available in the admin SDK or a different way in web SDK?
// In web SDK, we can't easily list collections without knowing names.
// But some environments might have it. Let's try a different approach.
// I'll try common names: "branches", "devices", "employees", "attendance_logs", "config", "settings", "admins", "users".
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

async function probeCollections() {
    const commonNames = ["branches", "devices", "employees", "attendance_logs", "holidays", "leave_requests", "permission_requests", "users", "settings", "config"];
    for (const name of commonNames) {
        try {
            const snap = await getDocs(collection(db, name));
            console.log(`Collection [${name}]: ${snap.size} documents.`);
            if (snap.size > 0 && name === "devices") {
                snap.forEach(d => console.log(`  Device ID: ${d.id}, SN: ${d.data().sn}`));
            }
        } catch (err) {
            console.log(`Collection [${name}]: FAILED (${err.message})`);
        }
    }
    process.exit(0);
}
probeCollections();
