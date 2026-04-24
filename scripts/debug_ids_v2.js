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

async function inspect() {
    const bSnap = await getDocs(collection(db, "branches"));
    const branches = {};
    bSnap.forEach(d => {
        branches[d.id] = d.data().name;
        console.log(`BRANCH_ID: [${d.id}] NAME: [${d.data().name}]`);
    });

    const eSnap = await getDocs(collection(db, "employees"));
    eSnap.forEach(d => {
        const data = d.data();
        if (data.branch_id) {
            console.log(`EMP: [${data.name}] BRANCH_ID_FIELD: [${data.branch_id}] BRANCH_NAME: [${branches[data.branch_id] || 'UNKNOWN'}]`);
        }
    });
}

inspect();
