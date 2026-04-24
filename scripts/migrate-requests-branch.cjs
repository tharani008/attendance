const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

const serviceAccountPath = path.join(__dirname, 'adms-server', 'service-account.json');
const serviceAccount = JSON.parse(fs.readFileSync(serviceAccountPath, 'utf8'));

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function migrateBranchIds() {
    console.log('--- STARTING REQUEST MIGRATION (branch_id) ---');

    // 1. Fetch all employees to cache their branch_id
    const empSnap = await db.collection('employees').get();
    const empBranchMap = {};
    empSnap.docs.forEach(doc => {
        empBranchMap[doc.id] = doc.data().branch_id || null;
    });
    console.log(`Cached branch info for ${empSnap.size} employees.`);

    // 2. Migrate leave_requests
    const leaveSnap = await db.collection('leave_requests').get();
    let leaveCount = 0;
    for (const doc of leaveSnap.docs) {
        const data = doc.data();
        if (!data.branch_id && data.employee_id) {
            const branchId = empBranchMap[data.employee_id];
            if (branchId) {
                await doc.ref.update({ branch_id: branchId });
                leaveCount++;
            }
        }
    }
    console.log(`Updated ${leaveCount} leave requests with branch_id.`);

    // 3. Migrate permission_requests
    const permSnap = await db.collection('permission_requests').get();
    let permCount = 0;
    for (const doc of permSnap.docs) {
        const data = doc.data();
        if (!data.branch_id && data.employee_id) {
            const branchId = empBranchMap[data.employee_id];
            if (branchId) {
                await doc.ref.update({ branch_id: branchId });
                permCount++;
            }
        }
    }
    console.log(`Updated ${permCount} permission requests with branch_id.`);

    console.log('--- MIGRATION COMPLETE ---');
}

migrateBranchIds().catch(console.error);
