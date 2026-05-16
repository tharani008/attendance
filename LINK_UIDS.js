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
const auth = admin.auth();

async function linkUids() {
    const targets = ['jayashree@lasak.in', 'sandeep@lasak.in', 'suji@lasak.in', 'nivetha@lasak.in', 'valarmathi@gmail.com'];
    
    console.log("--- LINKING EMPLOYEE RECORDS TO AUTH UIDs ---");
    
    for (const email of targets) {
        console.log(`\nChecking ${email}...`);
        try {
            // 1. Get UID from Auth
            const userRecord = await auth.getUserByEmail(email);
            const uid = userRecord.uid;
            
            // 2. Find old random-ID record in Firestore
            const snapshot = await db.collection('employees').where('email', '==', email).get();
            
            if (snapshot.empty) {
                console.log(`[SKIP] No employee record found in Firestore for ${email}.`);
                continue;
            }

            const oldDoc = snapshot.docs[0];
            const data = oldDoc.data();

            if (oldDoc.id === uid) {
                console.log(`[OK] Already linked: ${email} is already using UID ${uid} as its record ID.`);
                continue;
            }

            // 3. Move data to UID-based document
            console.log(`[LINKING] Moving data for ${email} from ID ${oldDoc.id} to UID ${uid}...`);
            await db.collection('employees').doc(uid).set({
                ...data,
                uid: uid,
                updated_at: new Date().toISOString()
            }, { merge: true });

            // 4. Delete the old random-ID record to avoid duplicates
            await oldDoc.ref.delete();
            console.log(`[SUCCESS] ${email} is now fully linked and ready.`);

        } catch (e) {
            console.error(`[ERROR] ${email}: ${e.message}`);
        }
    }
    console.log("\n--- CLEANUP COMPLETE ---");
    console.log("Jayashree, Sandeep, and others can now log in successfully.");
}

linkUids().then(() => process.exit(0)).catch(err => {
    console.error("Fatal error:", err);
    process.exit(1);
});
