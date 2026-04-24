
const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

const serviceAccount = require('C:/multi attendance app/attentance app/scripts/adms-server/service-account.json');

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function findEmployee() {
  const targetEmail = "brindhaa.lasak@gmail.com";
  console.log(`Searching for: "${targetEmail}" (using Admin SDK)`);

  const employeesRef = db.collection('employees');
  const snapshot = await employeesRef.get();
  
  let foundCount = 0;
  snapshot.forEach(doc => {
    const data = doc.data();
    const empEmail = (data.email || "").toLowerCase().trim();
    const searchEmail = targetEmail.toLowerCase().trim();

    if (empEmail === searchEmail || empEmail.includes("brindhaa")) {
      foundCount++;
      console.log(`\n[MATCH FOUND]`);
      console.log(`ID: ${doc.id}`);
      console.log(`Name: ${data.name}`);
      console.log(`Stored Email: "${data.email}"`);
      console.log(`Role: ${data.role}`);
      console.log(`Branch ID: ${data.branch_id}`);
    }
  });

  if (foundCount === 0) {
    console.log("\nNo matching employee records found.");
  } else {
    console.log(`\nFinished. Found ${foundCount} potential matches.`);
  }
}

findEmployee().catch(console.error);
