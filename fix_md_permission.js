
import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Find service account
const serviceAccountPath = path.resolve(__dirname, './scripts/adms-server/service-account.json');
if (!fs.existsSync(serviceAccountPath)) {
    console.error('Service account file not found at:', serviceAccountPath);
    process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();
const auth = admin.auth();

async function fixAdmin() {
    const email = 'md@lasak.in';
    console.log(`--- Granting Superadmin Permission to ${email} ---`);
    
    let uid;
    try {
        const userRecord = await auth.getUserByEmail(email);
        uid = userRecord.uid;
        console.log(`Auth record found. UID: ${uid}`);
    } catch (e) {
        console.log(`Auth record not found for ${email}. Creating it...`);
        const userRecord = await auth.createUser({
            email,
            password: 'Lasak@2026',
            displayName: 'Lasak Superadmin'
        });
        uid = userRecord.uid;
        console.log(`Created new Auth user. UID: ${uid}`);
    }

    const employeeData = {
        name: 'Lasak Superadmin',
        email: email.toLowerCase(),
        role: 'superadmin', 
        department: 'Management',
        status: 'active',
        updated_at: new Date().toISOString()
    };

    // Update Firestore
    await db.collection('employees').doc(uid).set(employeeData, { merge: true });
    console.log(`Successfully updated Firestore document for ${email} (UID: ${uid})`);
    
    // Set Custom Claims for extra security (if used by the app)
    await auth.setCustomUserClaims(uid, { role: 'superadmin' });
    console.log(`Successfully set custom claims (role: superadmin) for ${email}`);

    console.log('\n--- SUCCESS! YOU NOW HAVE FULL PERMISSION ---');
}

fixAdmin().then(() => process.exit(0)).catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
