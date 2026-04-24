import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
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

async function check() {
    const q = collection(db, 'devices');
    const snap = await getDocs(q);
    let out = '--- Device Status Summary ---\n';
    snap.docs.forEach(d => {
        const data = d.data();
        if (d.id === 'NFZ8253801012') {
            out += 'TARGET DEVICE (NFZ8253801012) DEBUG:\n';
            out += JSON.stringify(data, null, 2) + '\n';
        } else {
            out += `${d.id} | ${data.last_seen || 'N/A'} | ${data.status || 'N/A'}\n`;
        }
    });
    console.log(out);
    fs.writeFileSync('final_device_debug_v2.txt', out, 'utf8');
    process.exit(0);
}
check();
