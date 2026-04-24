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

async function auditEmployees() {
    try {
        const branches = {};
        const branchSnap = await getDocs(collection(db, "branches"));
        branchSnap.forEach(d => branches[d.id] = d.data().name);

        const empSnap = await getDocs(collection(db, "employees"));
        console.log(`--- TOTAL EMPLOYEES: ${empSnap.size} ---`);
        
        const counts = {};
        empSnap.forEach(doc => {
            const data = doc.data();
            const bId = data.branch_id || 'NONE';
            const bName = branches[bId] || 'Unknown';
            if (!counts[bId]) counts[bId] = { name: bName, employees: [] };
            counts[bId].employees.push({ id: data.device_user_id, name: data.name });
        });

        for (const [id, info] of Object.entries(counts)) {
            console.log(`Branch: ${info.name} (${id}) | Count: ${info.employees.length}`);
            info.employees.forEach(e => console.log(`  - [${e.id}] ${e.name}`));
        }
    } catch (e) {
        console.error("Error auditing:", e);
    }
}

auditEmployees();
