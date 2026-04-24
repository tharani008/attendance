import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, orderBy, limit, getDocs } from 'firebase/firestore';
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

async function lastPunch() {
    try {
        const coll = collection(db, 'attendance_logs');
        const q = query(coll, orderBy('timestamp', 'desc'), limit(1));
        const snapshot = await getDocs(q);
        
        let out = '';
        if (snapshot.empty) {
            out = 'No attendance logs found.';
        } else {
            const latest = snapshot.docs[0].data();
            const devId = latest.device_user_id;
            
            // Try to find employee name
            const empRef = collection(db, 'employees');
            const empQ = query(empRef, where('device_user_id', '==', Number(devId)));
            const empSnap = await getDocs(empQ);
            const employee = empSnap.empty ? null : empSnap.docs[0].data();

            out = 'Last Punch Details:\n';
            out += `- Employee: ${employee ? employee.name : 'Unknown'}\n`;
            out += `- ID: ${devId}\n`;
            out += `- Timestamp: ${latest.timestamp}\n`;
            out += `- Type: ${latest.punch_type}\n`;
            out += `- Device SN: ${latest.device_sn || 'N/A'}\n`;
        }
        process.stdout.write(out);
        fs.writeFileSync('last_punch_result.txt', out);
    } catch (error) {
        process.stdout.write('Error: ' + error.message);
        fs.writeFileSync('last_punch_result.txt', 'Error: ' + error.message);
    }
}

lastPunch();
