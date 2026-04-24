import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc } from "firebase/firestore";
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

async function addAdmin() {
    try {
        console.log("Adding admin employee record...");
        await setDoc(doc(db, "employees", "admin_info"), {
            name: "System Admin",
            email: "info@lasak.in",
            employee_code: "ADM002",
            department: "Management",
            role: "admin",
            branch_id: null
        });
        console.log("✅ Admin record added successfully!");
    } catch (e) {
        console.error("❌ Failed to add admin record:", e.message);
    }
}

addAdmin();
