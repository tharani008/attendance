import { initializeApp } from "firebase/app";
import { getFirestore, collection, query, where, getDocs, deleteDoc, doc, orderBy } from "firebase/firestore";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
// Native fetch supported in Node 18+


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

const SERVER_URL = 'http://localhost:8081/iclock/cdata?table=ATTLOG&SN=VERIFY_LOGIC_DEVICE';
const TEST_USER_ID = 1; // Karthikeyan

async function clearLogs() {
    console.log(`🧹 Clearing today's logs for User ${TEST_USER_ID}...`);
    const today = new Date().toISOString().split('T')[0];
    const q = query(
        collection(db, "attendance_logs"),
        where("device_user_id", "==", TEST_USER_ID)
    );
    const snap = await getDocs(q);
    let deletedCount = 0;
    for (const d of snap.docs) {
        if (d.data().timestamp.startsWith(today)) {
            await deleteDoc(doc(db, "attendance_logs", d.id));
            deletedCount++;
        }
    }
    console.log(`✅ Cleared ${deletedCount} logs.`);
}

async function sendPunch(timeStr) {
    const today = new Date().toISOString().split('T')[0];
    const punchLine = `${TEST_USER_ID}\t${today} ${timeStr}\t0\t1\t0\t0\t0`;
    console.log(`📡 Sending punch for ${timeStr}...`);
    const resp = await fetch(SERVER_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: punchLine
    });
    const text = await resp.text();
    console.log(`  Response: ${text}`);
}

async function verify() {
    console.log(`\n🔍 Verifying Firestore Logs...`);
    const q = query(
        collection(db, "attendance_logs"),
        where("device_user_id", "==", TEST_USER_ID)
    );
    const snap = await getDocs(q);
    const today = new Date().toISOString().split('T')[0];
    const logs = snap.docs
        .map(d => d.data())
        .filter(data => data.timestamp.startsWith(today))
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    console.log(`Found ${logs.length} logs for today:`);
    logs.forEach(data => {
        console.log(`  🕒 ${data.timestamp} -> Type: ${data.punch_type}`);
    });
}

async function run() {
    await clearLogs();
    
    // 1. Check In (Morning)
    await sendPunch("09:00:00");
    
    // 2. Lunch Out (Lunch Window)
    await sendPunch("13:10:00");
    
    // 3. Lunch In (Lunch Window)
    await sendPunch("13:45:00");
    
    // 4. Check Out (Evening)
    await sendPunch("18:15:00");
    
    await verify();
}

run().catch(console.error);
