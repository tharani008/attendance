import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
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

async function checkDuplicates() {
    const bSnap = await getDocs(collection(db, "branches"));
    const names = {};
    console.log("--- Branch Scan ---");
    bSnap.forEach(d => {
        const name = d.data().name;
        console.log(`ID: [${d.id}] NAME: [${name}]`);
        if (names[name]) {
            console.log(`⚠️ DUPLICATE NAME DETECTED: ${name}`);
        }
        names[name] = d.id;
    });

    console.log("\n--- Employee Branch ID Check ---");
    const eSnap = await getDocs(collection(db, "employees"));
    eSnap.forEach(d => {
        const data = d.data();
        console.log(`EMP: ${data.name} BRANCH_ID: [${data.branch_id}]`);
    });
}

checkDuplicates();
