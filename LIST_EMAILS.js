import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const servicePath = path.resolve(__dirname, './scripts/adms-server/service-account.json');
const serviceAccount = JSON.parse(fs.readFileSync(servicePath, 'utf8'));

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();

async function listEmails() {
    console.log("Listing all employees in database:");
    console.log("----------------------------------");
    const snapshot = await db.collection('employees').get();
    
    snapshot.docs.forEach(doc => {
        const data = doc.data();
        console.log(`Name: ${data.name} | Email: "${data.email}" | ID: ${doc.id}`);
    });
    console.log("----------------------------------");
    console.log(`Total: ${snapshot.size} employees.`);
}

listEmails().then(() => process.exit(0)).catch(e => {
    console.error("Error:", e);
    process.exit(1);
});
