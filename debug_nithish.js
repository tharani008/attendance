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

async function checkUser(email) {
    console.log(`Checking for user: ${email}...`);
    
    // Check Auth
    try {
        const userRecord = await admin.auth().getUserByEmail(email);
        console.log(`Auth record found: UID=${userRecord.uid}`);
    } catch (e) {
        console.log(`Auth record NOT found: ${e.message}`);
    }

    // Check Firestore
    const snapshot = await db.collection('employees').where('email', '==', email).get();
    if (snapshot.empty) {
        console.log('No employee record found in Firestore.');
        
        // List all emails to help debug
        console.log('\nExisting emails in DB:');
        const all = await db.collection('employees').select('email', 'name').get();
        all.forEach(doc => console.log(` - ${doc.data().email} (${doc.data().name})`));
    } else {
        snapshot.forEach(doc => {
            console.log(`Employee record found: ID=${doc.id}`);
            console.log('Data:', JSON.stringify(doc.data(), null, 2));
        });
    }
}

const targetEmail = 'nithish.lasak@gmail.com';
checkUser(targetEmail).then(() => process.exit(0));
