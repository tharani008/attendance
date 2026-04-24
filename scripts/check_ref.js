import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, limit, query, where } from "firebase/firestore";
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

async function checkRef() {
    console.log("--- Employee branch_id Type ---");
    const eSnap = await getDocs(query(collection(db, "employees"), limit(5)));
    eSnap.forEach(d => {
        const val = d.data().branch_id;
        console.log(`Name: ${d.data().name}, branch_id: ${val}, type: ${typeof val}, isRef: ${val && typeof val === 'object' && val.path ? 'YES' : 'NO'}`);
        if (val && typeof val === 'object' && val.path) {
            console.log(`  Path: ${val.path}`);
        }
    });

    const targetBranchId = "1223e1e3-eb6b-46dd-a297-e5fe96e75993";
    console.log(`\n--- Testing Query with String ID: ${targetBranchId} ---`);
    const qSnap = await getDocs(query(collection(db, "employees"), where("branch_id", "==", targetBranchId)));
    console.log(`Query returned ${qSnap.size} employees.`);
}

checkRef();
