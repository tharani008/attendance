import admin from 'firebase-admin';
import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Admin SDK
const serviceAccountPath = path.resolve(__dirname, './adms-server/service-account.json');
if (!fs.existsSync(serviceAccountPath)) {
    console.error('service-account.json not found!');
    process.exit(1);
}

admin.initializeApp({
    credential: admin.credential.cert(require(serviceAccountPath))
});

const db = admin.firestore();

async function migrate() {
    console.log('Starting Migration: Mapping Employees to Firebase UIDs...');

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

    // 2. Fetch all Employees
    const employeesSnap = await db.collection('employees').get();
    console.log(`Found ${employeesSnap.size} employees in Firestore.`);

    const idMapping = {}; // Old ID -> New UID

    for (const doc of employeesSnap.docs) {
        const data = doc.data();
        const oldId = doc.id;
        const email = data.email?.toLowerCase().trim();

        if (email && emailToUid[email]) {
            const newUid = emailToUid[email];
            idMapping[oldId] = newUid;

            if (oldId !== newUid) {
                console.log(`Migrating ${data.name} (${email}): ${oldId} -> ${newUid}`);
                
                // Create new doc with UID
                await db.collection('employees').doc(newUid).set(data);
                
                // Delete old doc
                await db.collection('employees').doc(oldId).delete();
            } else {
                console.log(`Skipping ${data.name} - already uses UID.`);
            }
        } else {
            console.warn(`No Auth user found for email: ${email} (Employee: ${data.name})`);
        }
    }

    // 3. Update Leave Requests
    console.log('Updating Leave Requests references...');
    const leavesSnap = await db.collection('leave_requests').get();
    for (const doc of leavesSnap.docs) {
        const data = doc.data();
        const oldEmpId = data.employee_id;
        if (idMapping[oldEmpId]) {
            await doc.ref.update({ employee_id: idMapping[oldEmpId] });
            console.log(`Updated leave_request ${doc.id} for employee ${oldEmpId} -> ${idMapping[oldEmpId]}`);
        }
    }

    // 4. Update Permission Requests (if collection exists)
    try {
        console.log('Updating Permission Requests references...');
        const permissionsSnap = await db.collection('permission_requests').get();
        for (const doc of permissionsSnap.docs) {
            const data = doc.data();
            const oldEmpId = data.employee_id;
            if (idMapping[oldEmpId]) {
                await doc.ref.update({ employee_id: idMapping[oldEmpId] });
                console.log(`Updated permission_request ${doc.id} for employee ${oldEmpId} -> ${idMapping[oldEmpId]}`);
            }
        }
    } catch (e) {
        console.log('No permission_requests collection found or error updating.');
    }

    console.log('Migration Complete!');
}

migrate().catch(console.error);
