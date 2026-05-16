import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Use your existing service account
const servicePath = path.resolve(__dirname, './scripts/adms-server/service-account.json');
const serviceAccount = JSON.parse(fs.readFileSync(servicePath, 'utf8'));

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();

async function fixEmails() {
    console.log("Starting Database Email Clean-up...");
    const snapshot = await db.collection('employees').get();
    let count = 0;

    for (const doc of snapshot.docs) {
        const data = doc.data();
        if (data.email) {
            const cleanEmail = data.email.toLowerCase().trim();
            if (cleanEmail !== data.email) {
                console.log(`Fixing record for ${data.name || 'Unknown'}: "${data.email}" -> "${cleanEmail}"`);
                await doc.ref.update({ email: cleanEmail });
                count++;
            }
        }
    }

    console.log(`\nDONE! Successfully fixed ${count} employee records.`);
    console.log("Jayashree and Sandeep can now log in to their dashboards.");
}

fixEmails().then(() => process.exit(0)).catch(e => {
    console.error("Error during clean-up:", e);
    process.exit(1);
});
