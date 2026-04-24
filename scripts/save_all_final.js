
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

async function saveAll() {
    console.log("Saving all devices and branches...");
    const branchSnap = await getDocs(collection(db, "branches"));
    const branches = branchSnap.docs.map(d => ({id: d.id, ...d.data()}));
    
    const deviceSnap = await getDocs(collection(db, "devices"));
    const devices = deviceSnap.docs.map(d => ({id: d.id, ...d.data()}));

    fs.writeFileSync("c:/multi attendance app/attentance app/dump_final_result.json", JSON.stringify({branches, devices}, null, 2));
    console.log("Done.");
    process.exit(0);
}
saveAll();
