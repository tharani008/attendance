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

async function registerUser(email, name, password) {
    console.log(`--- Registering ${email} ---`);
    
    let uid;
    try {
        const userRecord = await auth.getUserByEmail(email);
        uid = userRecord.uid;
        console.log(`User already exists in Auth. UID: ${uid}`);
    } catch (e) {
        if (e.code === 'auth/user-not-found') {
            const userRecord = await auth.createUser({
                email,
                password,
                displayName: name
            });
            uid = userRecord.uid;
            console.log(`Created new Auth user. UID: ${uid}`);
        } else {
            throw e;
        }
    }

    // Now create/update Firestore document
    // We use the UID as the document ID for consistency with AuthProvider.jsx
    const empRef = db.collection('employees').doc(uid);
    const empDoc = await empRef.get();

    const employeeData = {
        name,
        email: email.toLowerCase(),
        role: 'employee', // User specified Nithish is ONLY a user, not admin
        department: 'IT',
        created_at: new Date().toISOString(),
        status: 'active',
        device_user_id: 101 // Assigning a temporary device ID
    };

    if (!empDoc.exists) {
        await empRef.set(employeeData);
        console.log(`Created Firestore document for ${email} with role: admin`);
    } else {
        await empRef.update({ role: 'admin' });
        console.log(`Updated existing Firestore document for ${email} to role: admin`);
    }

    console.log('Registration complete.');
}

const email = 'nithish.lasak@gmail.com';
const name = 'Nithish';
const password = 'Nithish@2026'; // Based on the screenshot

registerUser(email, name, password).then(() => process.exit(0)).catch(err => {
    console.error('Error:', err);
    process.exit(1);
});
