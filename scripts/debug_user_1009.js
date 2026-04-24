
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where, orderBy } from "firebase/firestore";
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

async function checkUser1009() {
    console.log("Checking User 1009 (both String and Number)...");
    
    // Check Employees
    const empSnap = await getDocs(collection(db, "employees"));
    const emp1009 = empSnap.docs.find(d => String(d.data().device_user_id) === "1009");
    
    if (!emp1009) {
        console.log("Employee 1009 NOT FOUND in Employees collection!");
    } else {
        console.log("Employee 1009 Found:", emp1009.data());
    }

    console.log("\nRecent Attendance Logs (Scanning all for 1009):");
    const logSnap = await getDocs(collection(db, "attendance_logs"));
    const logs1009 = logSnap.docs
        .map(d => ({id: d.id, ...d.data()}))
        .filter(l => String(l.device_user_id) === "1009")
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    logs1009.slice(0, 10).forEach(l => {
        console.log(l.id, l.timestamp, l.punch_type, l.device_sn || "N/A");
    });

    process.exit(0);
}

checkUser1009().catch(err => {
    console.error(err);
    process.exit(1);
});
