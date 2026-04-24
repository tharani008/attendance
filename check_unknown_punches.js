import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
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

async function checkUnknownPunches() {
    try {
        console.log("Checking for unknown punches...");

        // Fetch all employees
        const empSnap = await getDocs(collection(db, 'employees'));
        const employeeIds = new Set(empSnap.docs.map(doc => doc.data().device_user_id));

        // Fetch ALL attendance logs (warning: this might be slow if there are many)
        // We'll just get the most recent 100 to be safe, or just today's logs.
        const logsSnap = await getDocs(collection(db, 'attendance_logs'));

        const unknownPunches = [];
        logsSnap.forEach(doc => {
            const data = doc.data();
            if (!employeeIds.has(data.device_user_id)) {
                unknownPunches.push({
                    id: doc.id,
                    ...data
                });
            }
        });

        if (unknownPunches.length === 0) {
            console.log("No unknown punches found.");
        } else {
            console.log(`Found ${unknownPunches.length} unknown punches:`);
            unknownPunches.forEach(p => {
                console.log(`- [${p.timestamp}] Device User ID: ${p.device_user_id} | Device: ${p.device_sn}`);
            });
        }
    } catch (error) {
        console.error("Error checking unknown punches:", error);
    }
}

checkUnknownPunches();
