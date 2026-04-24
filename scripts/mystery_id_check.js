import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, collection, getDocs } from "firebase/firestore";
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

async function checkMysteryId() {
    const mysteryId = "1223e1e3-eb6b-46dd-a297-e5f9e6e75993"; // From URL
    const realId = "1223e1e3-eb6b-46dd-a297-e5fe96e75993";    // From my scripts

    const mysteryDoc = await getDoc(doc(db, "branches", mysteryId));
    console.log(`MYSTERY ID: [${mysteryId}] EXISTS: ${mysteryDoc.exists()} NAME: [${mysteryDoc.exists() ? mysteryDoc.data().name : 'N/A'}]`);

    const realDoc = await getDoc(doc(db, "branches", realId));
    console.log(`REAL ID: [${realId}] EXISTS: ${realDoc.exists()} NAME: [${realDoc.exists() ? realDoc.data().name : 'N/A'}]`);

    // Find any branch with name Peelamadu
    const bSnap = await getDocs(collection(db, "branches"));
    bSnap.forEach(d => {
        if (d.data().name.includes("Peelamadu")) {
            console.log(`FOUND PEELAMADU - ID: ${d.id} NAME: [${d.data().name}]`);
        }
    });
}

checkMysteryId();
