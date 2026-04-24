
const admin = require('firebase-admin');
const serviceAccount = require('./adms-server/service-account.json');

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();
const auth = admin.auth();

async function debugEmployee() {
    const targetEmail = "brindhaa.lasak@gmail.com";
    console.log(`--- Debugging: ${targetEmail} ---`);

    // 1. Check Auth
    try {
        const user = await auth.getUserByEmail(targetEmail);
        console.log(`\n[AUTH USER FOUND]`);
        console.log(`UID: ${user.uid}`);
        console.log(`Auth Email: "${user.email}"`);
    } catch (err) {
        console.log(`\n[AUTH USER NOT FOUND] for "${targetEmail}": ${err.message}`);
        // Try to list users to find similar
        const listUsers = await auth.listUsers(10);
        console.log("Listing first 10 users in Auth:");
        listUsers.users.forEach(u => console.log(` - "${u.email}" (${u.uid})`));
    }

    // 2. Check Firestore
    console.log(`\n--- Searching Firestore ---`);
    const employeesRef = db.collection('employees');
    const snapshot = await employeesRef.get();

    snapshot.forEach(doc => {
        const data = doc.data();
        const rawEmail = data.email || "";

        if (rawEmail.toLowerCase().includes("brindhaa")) {
            console.log(`\n[FIRESTORE MATCH]`);
            console.log(`ID: ${doc.id}`);
            console.log(`Name: ${data.name}`);
            console.log(`Stored Email (Raw): [${rawEmail}]`);
            console.log(`Stored Email Length: ${rawEmail.length}`);

            // Check for hidden characters (hex)
            let hex = "";
            for (let i = 0; i < rawEmail.length; i++) {
                hex += rawEmail.charCodeAt(i).toString(16).padStart(2, '0') + " ";
            }
            console.log(`Hex: ${hex}`);
        }
    });

    process.exit(0);
}

debugEmployee().catch(console.error);
