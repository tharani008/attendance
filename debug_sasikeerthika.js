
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

async function checkSasikeerthika() {
    console.log('Searching for Sasikeerthika...');
    const snapshot = await db.collection('employees').where('name', '==', 'Sasikeerthika').get();
    if (snapshot.empty) {
        console.log('No employee found with name Sasikeerthika');
        return;
    }
    snapshot.forEach(doc => {
        console.log('ID:', doc.id);
        console.log('Data:', JSON.stringify(doc.data(), null, 2));
    });

    console.log('\nChecking logs for device_user_id 8...');
    const logsSnap = await db.collection('attendance_logs').where('device_user_id', '==', 8).get();
    console.log(`Found ${logsSnap.size} logs for ID 8 (as Number)`);
    
    const logsSnapStr = await db.collection('attendance_logs').where('device_user_id', '==', "8").get();
    console.log(`Found ${logsSnapStr.size} logs for ID 8 (as String)`);
}

checkSasikeerthika().then(() => process.exit(0));
