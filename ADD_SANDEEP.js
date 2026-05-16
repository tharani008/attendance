import admin from 'firebase-admin';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Use your existing service account
const servicePath = path.resolve(__dirname, './scripts/adms-server/service-account.json');
if (!fs.existsSync(servicePath)) {
    console.error("Service account file not found at:", servicePath);
    process.exit(1);
}

const serviceAccount = JSON.parse(fs.readFileSync(servicePath, 'utf8'));

if (!admin.apps.length) {
    admin.initializeApp({
        credential: admin.credential.cert(serviceAccount)
    });
}

const db = admin.firestore();

async function addSandeep() {
    console.log("Adding Sandeep to the database...");
    
    const sandeepData = {
        name: "Sandeep",
        email: "sandeep@lasak.in",
        department: "IT",
        role: "employee",
        branch_id: "1223e1e3-eb6b-46dd-a297-e5fe96e75993", // Peelamedu
        salary: 0,
        salary_type: "Monthly",
        allowed_leaves: 1,
        shift_start: "10:00:00",
        shift_end: "18:00:00",
        created_at: new Date().toISOString()
    };

    const docRef = await db.collection('employees').add(sandeepData);
    console.log(`Success! Sandeep added with ID: ${docRef.id}`);
    console.log("Sandeep should now be able to see his dashboard.");
}

addSandeep().then(() => process.exit(0)).catch(e => {
    console.error("Error adding Sandeep:", e);
    process.exit(1);
});
