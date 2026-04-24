
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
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

async function deepDump() {
    console.log("--- DEVICES ---");
    const devSnap = await getDocs(collection(db, "devices"));
    console.log("Count:", devSnap.size);
    devSnap.forEach(d => console.log(`ID: [${d.id}], Branch: [${d.data().branch_id}]`));

    console.log("\n--- BRANCHES ---");
    const branchSnap = await getDocs(collection(db, "branches"));
    console.log("Count:", branchSnap.size);
    branchSnap.forEach(d => console.log(`ID: [${d.id}], Name: [${d.data().name}]`));

    process.exit(0);
}
deepDump().catch(err => {
    console.error(err);
    process.exit(1);
});
