const admin = require('firebase-admin');
const http = require('http');

const serviceAccount = require('./adms-server/service-account.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function retrigger() {
  const leaveIds = ["QGJbVt9Uk1FAmqCKAUzV", "AAetloz0kZDPlSm9dFZB"];
  const apiUrl = "http://attendance.lasak.in/api/notify-leave";

  console.log(`Starting notification re-trigger for ${leaveIds.length} requests...`);

  for (const id of leaveIds) {
    try {
      const doc = await db.collection('leave_requests').doc(id).get();
      if (!doc.exists) {
        console.log(`[ERROR] Leave ${id} not found in Firestore.`);
        continue;
      }

      const leaveData = doc.data();
      const empId = leaveData.employee_id;
      const empDoc = await db.collection('employees').doc(empId).get();
      const empData = empDoc.exists ? empDoc.data() : { name: "Unknown Employee", email: "", branch_id: null };

      console.log(`Processing: ${id} | Employee: ${empData.name}`);

      const payload = {
        leaveId: id,
        employeeName: empData.name,
        employeeEmail: empData.email,
        leaveType: leaveData.leave_type,
        fromDate: leaveData.from_date,
        toDate: leaveData.to_date,
        reason: leaveData.reason,
        branchId: empData.branch_id
      };

      console.log(`Sending to ${apiUrl}...`);

      const postData = JSON.stringify(payload);
      const options = {
        hostname: 'attendance.lasak.in',
        port: 80,
        path: '/api/notify-leave',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData)
        }
      };

      const req = http.request(options, (res) => {
        console.log(`[ID ${id}] Status: ${res.statusCode}`);
        res.on('data', (d) => process.stdout.write(d));
      });

      req.on('error', (e) => {
        console.error(`[ID ${id}] Error: ${e.message}`);
      });

      req.write(postData);
      req.end();

    } catch (err) {
      console.error(`[FAILED] Error for ${id}:`, err.message);
    }
  }

  process.exit(0);
}

retrigger().catch(console.error);
