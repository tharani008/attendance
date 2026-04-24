
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import dotenv from "dotenv";
import path from "path";
import fs from "fs";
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

async function listRoles() {
    const snap = await getDocs(collection(db, "employees"));
    let output = "Name | Role | Email\n--------------------\n";
    snap.forEach(doc => {
        const data = doc.data();
        output += `${data.name} | ${data.role} | ${data.email}\n`;
    });
    fs.writeFileSync(path.resolve(__dirname, "roles_output.txt"), output);
    console.log("Output written to roles_output.txt");
    process.exit(0);
}

listRoles().catch(err => {
    console.error(err);
    process.exit(1);
});
