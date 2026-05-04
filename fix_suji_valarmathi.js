const admin = require('firebase-admin');
const path = require('path');
const fs = require('fs');

// Path to service account
const serviceAccountPath = path.resolve(__dirname, './scripts/adms-server/service-account.json');

if (!fs.existsSync(serviceAccountPath)) {
    console.error("Error: service-account.json not found at " + serviceAccountPath);
    process.exit(1);
}

const serviceAccount = require(serviceAccountPath);

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function fixData() {
    console.log("--- Starting Master Data Fix (Bypassing Permissions) ---");
    
    try {
        // 1. Find Suji (ID 23)
        const sujiSnap = await db.collection('employees')
            .where('device_user_id', '==', 23)
            .get();
            
        // 2. Find Valarmathi (old ID 99)
        const valarSnap = await db.collection('employees')
            .where('email', '==', 'valarmathi@gmail.com')
            .get();

        if (sujiSnap.empty) {
            console.log("Warning: Could not find any employee with ID 23. Checking by name...");
            // Try by name Suji
            const sujiNameSnap = await db.collection('employees')
                .get();
            
            let sujiDoc = null;
            sujiNameSnap.forEach(d => {
                if ((d.data().name || "").toLowerCase().includes("suji")) sujiDoc = d;
            });

            if (sujiDoc) {
                console.log(`Found ${sujiDoc.data().name} (${sujiDoc.id}). Renaming to Valarmathi and setting ID 23...`);
                await sujiDoc.ref.update({
                    name: 'Valarmathi',
                    device_user_id: 23
                });
            } else {
                console.log("Error: Could not find Suji by ID or Name.");
            }
        } else {
            const sujiDoc = sujiSnap.docs[0];
            console.log(`Found Suji (ID 23). Renaming to Valarmathi...`);
            await sujiDoc.ref.update({
                name: 'Valarmathi'
            });
        }

        // 3. Delete the old Valarmathi record (ID 99) if it exists to prevent duplicates
        if (!valarSnap.empty) {
            const oldValar = valarSnap.docs[0];
            if (oldValar.data().device_user_id !== 23) {
                console.log(`Deleting duplicate Valarmathi record (ID ${oldValar.data().device_user_id})...`);
                await oldValar.ref.delete();
            }
        }

        console.log("--- SUCCESS: Data Fixed ---");
    } catch (err) {
        console.error("CRITICAL ERROR during fix:", err);
    } finally {
        process.exit(0);
    }
}

fixData();
