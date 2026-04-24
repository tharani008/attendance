import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where, doc, getDoc } from "firebase/firestore";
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

const TARGET_ID = "1223e1e3-eb6b-46dd-a297-e5fe96e75993";

async function doctor() {
    console.log(`--- Checking Branch: ${TARGET_ID} ---`);
    const bDoc = await getDoc(doc(db, "branches", TARGET_ID));
    if (!bDoc.exists()) {
        console.log("❌ Branch document does NOT exist!");
    } else {
        console.log(`✅ Branch Name: [${bDoc.data().name}]`);
    }

    console.log("\n--- Checking Employees ---");
    const eSnap = await getDocs(query(collection(db, "employees"), where("branch_id", "==", TARGET_ID)));
    console.log(`Query: collection('employees').where('branch_id', '==', '${TARGET_ID}')`);
    console.log(`Result count: ${eSnap.size}`);

    eSnap.forEach(d => {
        const data = d.data();
        console.log(` - Employee: ${data.name}, ID: ${d.id}, device_user_id: ${data.device_user_id} (${typeof data.device_user_id})`);
    });

    console.log("\n--- Checking for trailing spaces in branch_id ---");
    const allESnap = await getDocs(collection(db, "employees"));
    allESnap.forEach(d => {
        const bid = d.data().branch_id;
        if (bid && bid.includes(TARGET_ID.substring(0, 10)) && bid !== TARGET_ID) {
            console.log(`⚠️ MISMATCH FOUND for ${d.data().name}: [${bid}] (length: ${bid.length}) vs [${TARGET_ID}] (length: ${TARGET_ID.length})`);
        }
    });
}

doctor();
