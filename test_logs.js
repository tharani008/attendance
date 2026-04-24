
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

async function run() {
    console.log('Fetching first 10 logs...');
    const snap = await db.collection('attendance_logs').limit(10).get();
    let out = '';
    snap.forEach(doc => {
        out += `${doc.id} => ${JSON.stringify(doc.data())}\n`;
    });
    fs.writeFileSync('logs_sample.txt', out);
    console.log('Done.');
}

run().catch(console.error);
