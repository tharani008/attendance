const { initializeApp } = require('firebase/app');
const { getFirestore, collection, getDocs } = require('firebase/firestore');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');

// Try both env files
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '.env.production') });

const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID
};

console.log("Using Project ID:", firebaseConfig.projectId);

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function listAll() {
    console.log("Fetching all employees...");
    const empSnap = await getDocs(collection(db, 'employees'));
    console.log(`Found ${empSnap.size} employees.`);
    empSnap.docs.forEach(doc => {
        const d = doc.data();
        console.log(` - ${d.name} (${d.email}) | ID: ${d.device_user_id}`);
    });

    console.log("\nChecking for Holidays...");
    const holsSnap = await getDocs(collection(db, 'holidays'));
    holsSnap.docs.forEach(doc => {
        const h = doc.data();
        if (!h.date) {
            console.log("CRITICAL: Holiday missing 'date' field:", JSON.stringify(h));
        }
    });
}

listAll().catch(console.error);
