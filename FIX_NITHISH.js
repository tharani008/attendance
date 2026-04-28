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
const auth = admin.auth();

async function fixNithish() {
    const email = 'nithish.lasak@gmail.com';
    console.log(`--- Fixing Profile for ${email} ---`);
    
    let uid;
    try {
        const userRecord = await auth.getUserByEmail(email);
        uid = userRecord.uid;
        console.log(`Auth record found. UID: ${uid}`);
    } catch (e) {
        console.log(`Auth record not found for ${email}. Creating it...`);
        const userRecord = await auth.createUser({
            email,
            password: 'Nithish@2026',
            displayName: 'Nithish'
        });
        uid = userRecord.uid;
        console.log(`Created new Auth user. UID: ${uid}`);
    }

    const employeeData = {
        name: 'Nithish',
        email: email.toLowerCase(),
        role: 'admin', // Ensure he is an admin
        department: 'Marketing',
        status: 'active',
        device_user_id: 22,
        salary: 35000,
        salary_type: 'Monthly',
        shift_start: '09:00:00',
        shift_end: '18:00:00',
        branch_id: 'Peelamadu',
        last_updated: new Date().toISOString()
    };

    await db.collection('employees').doc(uid).set(employeeData, { merge: true });
    console.log(`Successfully updated Firestore document for ${email} (UID: ${uid})`);
    
    // Check if there are duplicate records with same email but different ID
    const duplicates = await db.collection('employees').where('email', '==', email).get();
    if (duplicates.size > 1) {
        console.log(`Found ${duplicates.size} records for this email. Cleaning up duplicates...`);
        for (const doc of duplicates.docs) {
            if (doc.id !== uid) {
                console.log(`Deleting duplicate record: ${doc.id}`);
                await doc.ref.delete();
            }
        }
    }

    console.log('--- DONE ---');
}

fixNithish().then(() => process.exit(0)).catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
