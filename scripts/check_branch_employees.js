
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";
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

async function checkBranch() {
    const branchId = "1adc4457-3759-4d6d-888a-e529a6e11853";
    console.log(`Checking employees for branch ${branchId}...`);
    const q = query(collection(db, "employees"), where("branch_id", "==", branchId));
    const snap = await getDocs(q);
    
    console.log(`Found ${snap.size} employees in this branch.`);
    snap.forEach(d => {
        const data = d.data();
        console.log(`Name: ${data.name}, ID: ${data.device_user_id} (${typeof data.device_user_id})`);
    });

    process.exit(0);
}

checkBranch().catch(err => {
    console.error(err);
    process.exit(1);
});
