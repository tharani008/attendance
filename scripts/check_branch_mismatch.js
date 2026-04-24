
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, getDoc } from "firebase/firestore";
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

async function checkMismatch() {
    const sn = "A250900779";
    const userId = 1009;

    console.log(`Checking Device ${sn}...`);
    const deviceSnap = await getDoc(doc(db, "devices", sn));
    if (deviceSnap.exists()) {
        console.log("Device Data:", deviceSnap.data());
    } else {
        console.log("Device NOT FOUND!");
    }

    console.log(`\nChecking Employee ${userId}...`);
    const empSnap = await getDocs(collection(db, "employees"));
    const emp = empSnap.docs.find(d => Number(d.data().device_user_id) === userId);
    
    if (emp) {
        console.log("Employee Data:", emp.data());
    } else {
        console.log("Employee NOT FOUND!");
    }

    process.exit(0);
}

checkMismatch().catch(err => {
    console.error(err);
    process.exit(1);
});
