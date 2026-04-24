import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import dotenv from "dotenv";
import fs from "fs";
import { resolve } from "path";

dotenv.config({ path: resolve(".env") });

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

async function check() {
    try {
        const start = '2026-03-06T00:00:00.000Z';
        const end = '2026-03-06T23:59:59.000Z';
        
        const querySnapshot = await getDocs(collection(db, "attendance_logs"));
        const all = querySnapshot.docs
            .map(d => ({id: d.id, ...d.data()}))
            .filter(log => String(log.device_user_id) === '1009' && log.timestamp >= start && log.timestamp <= end);
        
        let out = 'TOTAL_COUNT: ' + all.length + '\n';
        all.sort((a,b) => a.timestamp.localeCompare(b.timestamp)).forEach(l => {
            out += 'LOG -> ID: ' + l.id + ' | TIME: ' + l.timestamp + ' | TYPE: ' + l.punch_type + '\n';
        });
        
        fs.writeFileSync('logs_debug.txt', out);
        console.log('Results written to logs_debug.txt');
    } catch (e) {
        console.error("Error:", e);
    }
}

check();
