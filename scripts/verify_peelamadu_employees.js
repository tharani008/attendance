import { initializeApp } from "firebase/app";
import { getFirestore, collection, query, where, getDocs } from "firebase/firestore";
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

async function checkPeelamaduEmployees() {
    const branchName = "Peelamadu"; // Adjust if needed
    try {
        // First find the branch ID
        const branchRef = collection(db, "branches");
        const branchSnap = await getDocs(branchRef);
        let branchId = null;
        branchSnap.forEach(doc => {
            if (doc.data().name.includes(branchName)) {
                branchId = doc.id;
                console.log(`Found branch: ${doc.data().name} (${doc.id})`);
            }
        });

        if (!branchId) {
            console.log("Peelamadu branch not found!");
            return;
        }

        const q = query(
            collection(db, "employees"),
            where("branch_id", "==", branchId)
        );
        const querySnapshot = await getDocs(q);
        
        console.log(`--- PEELAMADU EMPLOYEES (${querySnapshot.size}) ---`);
        querySnapshot.forEach((doc) => {
            const data = doc.data();
            console.log(`ID: ${data.device_user_id} | Name: ${data.name} | Branch: ${data.branch_id}`);
        });
        console.log(`-----------------------------------------------`);
    } catch (e) {
        console.error("Error reading Firestore:", e);
    }
}

checkPeelamaduEmployees();
