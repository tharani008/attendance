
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

async function checkLogs() {
    console.log('Checking last 5 logs for device_user_id 8...');
    const snapshot = await db.collection('attendance_logs')
        .where('device_user_id', '==', 8)
        .orderBy('timestamp', 'desc')
        .limit(5)
        .get();
        
    if (snapshot.empty) {
        console.log('No logs found for device_user_id 8');
    }
    snapshot.forEach(doc => {
        console.log('Log ID:', doc.id);
        console.log('Log Data:', JSON.stringify(doc.data(), null, 2));
    });
}

checkLogs().then(() => process.exit(0));
