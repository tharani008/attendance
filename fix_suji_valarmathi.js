
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, query, where, getDocs, updateDoc, doc } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '.env') });

const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function fixSujiData() {
    try {
        console.log("--- Starting Suji / Valarmathi Data Fix ---");

        // 1. Find the employee record(s) related to ID 23 or name 'Valarmathi'
        const empSnap = await getDocs(collection(db, 'employees'));
        let targetDocId = null;
        let currentName = "";

        empSnap.forEach(d => {
            const data = d.data();
            const name = (data.name || "").toLowerCase();
            if (data.device_user_id === 23 || name.includes("valarmathi") || name.includes("cleaning")) {
                console.log(`Found matching record: ${d.id} | Name: ${data.name} | ID: ${data.device_user_id}`);
                targetDocId = d.id;
                currentName = data.name;
            }
        });

        if (targetDocId) {
            console.log(`Updating record ${targetDocId} name from "${currentName}" to "Suji"...`);
            await updateDoc(doc(db, 'employees', targetDocId), {
                name: "Suji",
                last_updated: new Date().toISOString()
            });
            console.log("Update successful!");
        } else {
            console.log("No matching employee record found for ID 23 or Valarmathi.");
        }

        console.log("--- Done ---");
        process.exit(0);
    } catch (error) {
        console.error("Error during fix:", error);
        process.exit(1);
    }
}

fixSujiData();
