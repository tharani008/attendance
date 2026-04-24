import admin from 'firebase-admin';
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serviceAccountPath = path.resolve(__dirname, './scripts/adms-server/service-account.json');
admin.initializeApp({
    credential: admin.credential.cert(require(serviceAccountPath))
});

const db = admin.firestore();

async function checkUser() {
    const email = 'brindhaa.lasak@gmail.com';
    console.log(`Checking status for: ${email}`);

    // Auth check
    try {
        const user = await admin.auth().getUserByEmail(email);
        console.log(`Auth User found. UID: ${user.uid}`);
    } catch (e) {
        console.log(`Auth User NOT found: ${e.message}`);
    }

    // Firestore check by email
    const snap = await db.collection('employees').where('email', '==', email).get();
    if (snap.empty) {
        console.log('No employee doc found with this email.');
    } else {
        snap.forEach(doc => {
            console.log(`Employee doc found! ID: ${doc.id}, Name: ${doc.data().name}`);
        });
    }

    // List some users to see if IDs look like UIDs
    console.log('\nSample employee IDs in DB:');
    const all = await db.collection('employees').limit(5).get();
    all.forEach(doc => console.log(` - ${doc.id} (${doc.data().name})`));
}

checkUser().catch(console.error);
