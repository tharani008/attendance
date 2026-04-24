const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

const serviceAccountPath = path.resolve(__dirname, '../scripts/adms-server/service-account.json');
if (!fs.existsSync(serviceAccountPath)) {
    console.error('Service account not found!');
    process.exit(1);
}

admin.initializeApp({
    credential: admin.credential.cert(require(serviceAccountPath))
});

const db = admin.firestore();

async function cleanup() {
    // 1. Cleanup Leave Requests
    const leavesSnap = await db.collection('leave_requests').get();
    console.log(`Found ${leavesSnap.size} leave_requests records.`);

    let leaveCount = 0;
    for (const doc of leavesSnap.docs) {
        const data = doc.data();
        // Delete records from testing phase (Mar 2026)
        if (data.from_date && data.from_date.startsWith('2026-03')) {
            await doc.ref.delete();
            console.log(`Deleted leave_request: ${doc.id} for ${data.employee_id} (${data.from_date})`);
            leaveCount++;
        }
    }
    console.log(`Leave cleanup complete. Deleted ${leaveCount} records.`);

    // 2. Cleanup Permission Requests (Optional but good for fresh production start)
    const permSnap = await db.collection('permission_requests').get();
    console.log(`Found ${permSnap.size} permission_requests records.`);
    let permCount = 0;
    for (const doc of permSnap.docs) {
        const data = doc.data();
        if (data.date && data.date.startsWith('2026-03')) {
            await doc.ref.delete();
            console.log(`Deleted permission_request: ${doc.id} for ${data.employee_id} (${data.date})`);
            permCount++;
        }
    }
    console.log(`Permission cleanup complete. Deleted ${permCount} records.`);

    process.exit(0);
}

cleanup();
