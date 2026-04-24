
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

async function listAllIds() {
    for (const collName of ["branches", "devices", "employees"]) {
        console.log(`=== ${collName.toUpperCase()} ===`);
        const snap = await getDocs(collection(db, collName));
        console.log(`Count: ${snap.size}`);
        snap.forEach(doc => {
            console.log(`ID: ${doc.id}`);
            if (collName === "employees") {
                 console.log(`  Name: ${doc.data().name}, DeviceUserID: ${doc.data().device_user_id}, Branch: ${doc.data().branch_id}`);
            } else if (collName === "devices") {
                 console.log(`  Name: ${doc.data().name}, SN: ${doc.data().sn}, Branch: ${doc.data().branch_id}`);
            } else if (collName === "branches") {
                 console.log(`  Name: ${doc.data().name}`);
            }
        });
    }
    process.exit(0);
}
listAllIds();
