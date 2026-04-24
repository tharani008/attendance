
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

async function checkAprilNoIndex() {
    console.log('Checking logs for employee 8 (NO FILTER)...');
    const snapshot = await db.collection('attendance_logs')
        .where('device_user_id', '==', 8)
        .get();
        
    let aprilCount = 0;
    snapshot.forEach(doc => {
        const data = doc.data();
        if (data.timestamp.includes('2026-04')) {
            console.log('Found April Log:', JSON.stringify(data, null, 2));
            aprilCount++;
        }
    });

    console.log(`Found ${aprilCount} logs for April 2026 out of ${snapshot.size} total.`);
}

checkAprilNoIndex().then(() => process.exit(0));
