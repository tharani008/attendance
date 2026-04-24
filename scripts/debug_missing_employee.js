
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, query, where } from "firebase/firestore";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../attentance app/.env") });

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

async function findEmployee() {
    const targetEmail = "brindhaa.lasak@gmail.com";
    console.log(`Searching for: "${targetEmail}"`);

    const colRef = collection(db, "employees");
    const snap = await getDocs(colRef);
    
    let foundCount = 0;
    snap.forEach(doc => {
        const data = doc.data();
        const empEmail = data.email || "";
        
        const isExact = empEmail === targetEmail;
        const isCaseInsensitive = empEmail.toLowerCase().trim() === targetEmail.toLowerCase().trim();
        const isPartial = empEmail.toLowerCase().includes("brindhaa");

        if (isCaseInsensitive || isPartial) {
            foundCount++;
            console.log(`\n[MATCH FOUND]`);
            console.log(`ID: ${doc.id}`);
            console.log(`Name: ${data.name}`);
            console.log(`Stored Email: "${empEmail}"`);
            console.log(`Exact Match: ${isExact}`);
            console.log(`Case/Trim Match: ${isCaseInsensitive}`);
            console.log(`Partial Match: ${isPartial}`);
        }
    });

    if (foundCount === 0) {
        console.log("\nNo matching employee records found in the entire collection.");
    } else {
        console.log(`\nFinished. Found ${foundCount} potential matches.`);
    }

    process.exit(0);
}

findEmployee().catch(err => {
    console.error("Error:", err);
    process.exit(1);
});
