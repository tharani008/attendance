
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '.env') });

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

async function mergeSujiLogs() {
    try {
        console.log("--- Starting Suji Data Merge (ID 99 -> ID 23) ---");

        // 1. Update all attendance logs from ID 99 to ID 23
        const logsQuery = query(collection(db, 'attendance_logs'), where('device_user_id', 'in', [99, "99"]));
        const logsSnap = await getDocs(logsQuery);
        console.log(`Found ${logsSnap.size} logs for ID 99. Moving to ID 23...`);

        let logsMoved = 0;
        for (const logDoc of logsSnap.docs) {
            await updateDoc(doc(db, 'attendance_logs', logDoc.id), {
                device_user_id: 23
            });
            logsMoved++;
        }
        console.log(`✅ Successfully moved ${logsMoved} logs.`);

        // 2. Find and update the Suji record (ID 23)
        const empSnap = await getDocs(collection(db, 'employees'));
        let sujiDocId = null;
        let valarmathiDocId = null;

        empSnap.forEach(d => {
            const data = d.data();
            if (String(data.device_user_id) === "23") sujiDocId = d.id;
            if (String(data.device_user_id) === "99") valarmathiDocId = d.id;
        });

        if (sujiDocId) {
            console.log("Updating Suji (ID 23) profile...");
            await updateDoc(doc(db, 'employees', sujiDocId), {
                name: "Suji",
                department: "Sales and Marketing", // Based on your screenshot
                last_updated: new Date().toISOString()
            });
        }

        // 3. Delete the old Valarmathi record (ID 99)
        if (valarmathiDocId) {
            console.log(`Deleting old record for Valarmathi (ID 99)...`);
            await deleteDoc(doc(db, 'employees', valarmathiDocId));
            console.log("✅ Deleted old record.");
        }

        console.log("\n🎉 ALL DONE! Suji is now unified under ID 23.");
        process.exit(0);
    } catch (error) {
        console.error("❌ Error during merge:", error);
        process.exit(1);
    }
}

mergeSujiLogs();
