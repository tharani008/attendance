import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, orderBy } from 'firebase/firestore';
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

async function listTodayLogs() {
    try {
        const today = '2026-03-14';
        const start = `${today}T00:00:00.000Z`;
        const end = `${today}T23:59:59.999Z`;

        const coll = collection(db, 'attendance_logs');
        const q = query(coll, where('timestamp', '>=', start), where('timestamp', '<=', end), orderBy('timestamp', 'desc'));
        const snapshot = await getDocs(q);
        
        let out = `Logs for ${today}:\n`;
        if (snapshot.empty) {
            out += 'No logs found for today.';
        } else {
            for (const doc of snapshot.docs) {
                const data = doc.data();
                out += `- ${data.timestamp} | User ID: ${data.device_user_id} | Type: ${data.punch_type}\n`;
            }
        }
        process.stdout.write(out);
        fs.writeFileSync('today_logs_check.txt', out);
    } catch (error) {
        process.stdout.write('Error: ' + error.message);
    }
}

listTodayLogs();
