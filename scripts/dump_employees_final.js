
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import dotenv from "dotenv";
import fs from "fs";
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

async function dumpEmployees() {
    console.log("Dumping all employees...");
    const snap = await getDocs(collection(db, "employees"));
    const employees = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    fs.writeFileSync("c:/multi attendance app/attentance app/all_employees_dump_final.json", JSON.stringify(employees, null, 2));
    console.log(`Dumped ${employees.length} employees.`);
    process.exit(0);
}
dumpEmployees();
