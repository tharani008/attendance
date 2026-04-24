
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
    console.log("Listing all device_user_ids in Employees:");
    const snap = await getDocs(collection(db, "employees"));
    const ids = snap.docs.map(d => ({
        name: d.data().name,
        id: d.data().device_user_id,
        branch: d.data().branch_id
    }));
    console.log(JSON.stringify(ids, null, 2));
    process.exit(0);
}

listAllIds().catch(err => {
    console.error(err);
    process.exit(1);
});
