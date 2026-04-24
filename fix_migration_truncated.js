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

async function fixMigration() {
    console.log('--- RE-MIGRATION START: Resolving Truncated UIDs ---');

    // 1. Fetch all Auth Users
    const authUsers = [];
    let nextPageToken;
    do {
        const listUsersResult = await admin.auth().listUsers(1000, nextPageToken);
        authUsers.push(...listUsersResult.users);
        nextPageToken = listUsersResult.pageToken;
    } while (nextPageToken);

    const emailToUid = {};
    authUsers.forEach(u => {
        if (u.email) emailToUid[u.email.toLowerCase().trim()] = u.uid;
    });

    console.log(`Found ${authUsers.length} users in Firebase Auth.`);

    // 2. Fetch all Employee documents
    const snap = await db.collection('employees').get();
    console.log(`Checking ${snap.size} employees for ID mismatches...`);

    for (const doc of snap.docs) {
        const data = doc.data();
        const currentId = doc.id;
        const email = data.email?.toLowerCase().trim();

        if (email && emailToUid[email]) {
            const correctUid = emailToUid[email];
            
            if (currentId !== correctUid) {
                console.log(`CORRECTING: ${email} | Current: ${currentId} -> Correct: ${correctUid}`);
                
                // Create new document with correct UID ID
                await db.collection('employees').doc(correctUid).set(data);
                
                // Delete the incorrect ID (truncated or old random ID)
                await db.collection('employees').doc(currentId).delete();

                // Update references in leave_requests
                const leaves = await db.collection('leave_requests').where('employee_id', '==', currentId).get();
                for (const l of leaves.docs) {
                    await l.ref.update({ employee_id: correctUid });
                    console.log(`   - Updated leave request ${l.id}`);
                }

                // Update references in permission_requests
                const perms = await db.collection('permission_requests').where('employee_id', '==', currentId).get();
                for (const p of perms.docs) {
                    await p.ref.update({ employee_id: correctUid });
                    console.log(`   - Updated permission request ${p.id}`);
                }
            } else {
                console.log(`OK: ${email} (Matches UID: ${correctUid})`);
            }
        } else {
            console.warn(`WARNING: No Auth user found for email: ${email}`);
        }
    }

    console.log('--- RE-MIGRATION COMPLETE ---');
}

fixMigration().catch(console.error);
