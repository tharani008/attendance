
import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serviceAccount = JSON.parse(fs.readFileSync(path.resolve(__dirname, './scripts/adms-server/service-account.json'), 'utf8'));

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();

async function checkApril() {
    console.log('Checking April 2026 logs for ID 8...');
    const snapshot = await db.collection('attendance_logs')
        .where('device_user_id', '==', 8)
        .where('timestamp', '>=', '2026-04-01')
        .where('timestamp', '<=', '2026-04-30')
        .get();
        
    console.log(`Found ${snapshot.size} logs for April 2026`);
    snapshot.forEach(doc => {
        console.log('Log Data:', JSON.stringify(doc.data(), null, 2));
    });
}

checkApril().then(() => process.exit(0));
