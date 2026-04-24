import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, updateDoc, writeBatch, query, where } from "firebase/firestore";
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

const CORRECT_PEELAMADU_ID = "1223e1e3-eb6b-46dd-a297-e5fe96e75993";
const GHOST_PEELAMADU_IDS = [
    "1223e1e3-eb6b-46dd-a297-e5f9e6e75993",
    "f9a05d5b-eced-49a9-a731-d1f937299c41"
];

async function cleanup() {
    console.log("🚀 Starting database cleanup...");

    // 1. Fix Employees
    const eSnap = await getDocs(collection(db, "employees"));
    let empFixed = 0;
    for (const d of eSnap.docs) {
        const data = d.data();
        if (GHOST_PEELAMADU_IDS.includes(data.branch_id)) {
            console.log(`Updating employee [${data.name}] to correct branch ID: ${CORRECT_PEELAMADU_ID}`);
            await updateDoc(doc(db, "employees", d.id), { branch_id: CORRECT_PEELAMADU_ID });
            empFixed++;
        }
    }
    console.log(`✅ Fixed ${empFixed} employees.`);

    // 2. Fix Attendance Logs
    let logFixed = 0;
    for (const ghostId of GHOST_PEELAMADU_IDS) {
        const lSnap = await getDocs(query(collection(db, "attendance_logs"), where("branch_id", "==", ghostId)));
        const batch = writeBatch(db);
        lSnap.forEach(l => {
            batch.update(doc(db, "attendance_logs", l.id), { branch_id: CORRECT_PEELAMADU_ID });
            logFixed++;
        });
        if (lSnap.size > 0) await batch.commit();
    }
    console.log(`✅ Fixed ${logFixed} attendance logs.`);

    console.log("\n🏁 Cleanup complete! Please refresh your browser.");
}

cleanup().catch(console.error);
