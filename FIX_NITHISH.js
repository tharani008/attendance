import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Load Service Account
const serviceAccountPath = path.resolve(__dirname, './scripts/adms-server/service-account.json');
if (!fs.existsSync(serviceAccountPath)) {
    console.error("ERROR: service-account.json not found in scripts/adms-server/");
    process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

// 2. Initialize Admin SDK
if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();
const auth = admin.auth();

async function runFix() {
    const email = 'nithish.lasak@gmail.com';
    const name = 'Nithish';
    const password = 'Nithish@2026';

    console.log(`\n==========================================`);
    console.log(`   FIXING ACCOUNT: ${email}`);
    console.log(`==========================================\n`);

    try {
        // 3. Create/Get Auth User
        let uid;
        try {
            const userRecord = await auth.getUserByEmail(email);
            uid = userRecord.uid;
            console.log(`[AUTH] User already exists. UID: ${uid}`);
        } catch (e) {
            if (e.code === 'auth/user-not-found') {
                const userRecord = await auth.createUser({
                    email,
                    password,
                    displayName: name
                });
                uid = userRecord.uid;
                console.log(`[AUTH] Created new user. UID: ${uid}`);
            } else throw e;
        }

        // 4. Create/Update Employee Record in Firestore
        // Use UID as document ID to match the app's requirement
        await db.collection('employees').doc(uid).set({
            name,
            email: email.toLowerCase(),
            role: 'employee',
            department: 'IT',
            device_user_id: 101,
            created_at: new Date().toISOString(),
            status: 'active'
        }, { merge: true });

        console.log(`[FIRESTORE] Employee record linked to UID: ${uid}`);
        console.log(`\n✅ SUCCESS! Nithish can now login.`);
        console.log(`==========================================\n`);

    } catch (err) {
        console.error(`\n❌ ERROR: ${err.message}`);
        console.log(`==========================================\n`);
    }
}

runFix().then(() => process.exit(0));
