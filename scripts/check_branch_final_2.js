
import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, collection, getDocs } from "firebase/firestore";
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
    const branchId = "6948a33c-3cc9-46b6-9b02-fc07c0448f89";
    console.log(`Checking Branch ${branchId}...`);
    const docSnap = await getDoc(doc(db, "branches", branchId));
    if (docSnap.exists()) {
        console.log("Branch Data:", docSnap.data());
    } else {
        console.log("Branch NOT FOUND in 'branches' collection!");
        // List all branches to see if it's there
        const snap = await getDocs(collection(db, "branches"));
        console.log("\nAll Branches:");
        snap.forEach(d => console.log(d.id, d.data().name));
    }
    process.exit(0);
}
checkBranch();
