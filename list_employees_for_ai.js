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

async function listEmployees() {
    const snapshot = await db.collection('employees').get();
    const employees = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    }));
    fs.writeFileSync('db_check_result.json', JSON.stringify(employees, null, 2));
    console.log(`Saved ${employees.length} employees to db_check_result.json`);
}

listEmployees().then(() => process.exit(0)).catch(e => {
    fs.writeFileSync('db_check_error.txt', e.message);
    process.exit(1);
});
