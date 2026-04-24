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

async function deepSearch() {
    const bSnap = await getDocs(collection(db, "branches"));
    console.log("--- Branch Deep Search ---");
    bSnap.forEach(d => {
        const str = JSON.stringify(d.data());
        if (str.toLowerCase().includes("peelamadu")) {
            console.log(`MATCH FOUND - ID: [${d.id}] DATA: ${str}`);
        }
    });

    const mysteryId = "1223e1e3-eb6b-46dd-a297-e5f9e6e75993"; // From URL
    console.log(`\nDirect Fetch Mystery ID: [${mysteryId}]`);
    const mysterySnap = await getDocs(collection(db, "branches"));
    const found = mysterySnap.docs.find(doc => doc.id === mysteryId);
    if (found) {
        console.log(`SUCCESS: Found doc with mystery ID! Data: ${JSON.stringify(found.data())}`);
    } else {
        console.log("FAILURE: Mystery ID not found in direct iterate.");
    }
}

deepSearch();
