import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";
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

async function inspectEmployees() {
    try {
        console.log("--- Branches ---");
        const bSnap = await getDocs(collection(db, "branches"));
        bSnap.forEach(d => console.log(`Branch ID: ${d.id}, Name: ${d.data().name}`));

        console.log("\n--- Employees ---");
        const eSnap = await getDocs(collection(db, "employees"));
        eSnap.forEach(d => {
            const data = d.data();
            console.log(`Employee: ${data.name}, Branch ID Field: ${data.branch_id}`);
        });
    } catch (e) {
        console.error("Error:", e.message);
    }
}

inspectEmployees();
