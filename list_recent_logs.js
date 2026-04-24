import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, getDocs, orderBy, limit } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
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

async function listRecentLogs() {
    try {
        const coll = collection(db, 'attendance_logs');
        const q = query(coll, orderBy('timestamp', 'desc'), limit(5));
        const snapshot = await getDocs(q);
        
        let out = `Recent Logs:\n`;
        if (snapshot.empty) {
            out += 'No logs found.';
        } else {
            for (const doc of snapshot.docs) {
                const data = doc.data();
                out += `- ${data.timestamp} | User ID: ${data.device_user_id} | Type: ${data.punch_type}\n`;
            }
        }
        process.stdout.write(out);
        fs.writeFileSync('recent_logs_check.txt', out);
    } catch (error) {
        process.stdout.write('Error: ' + error.message);
    }
}

listRecentLogs();
