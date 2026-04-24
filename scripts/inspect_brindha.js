import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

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

async function inspectBrindha() {
    const snap = await getDocs(collection(db, "employees"));
    let output = "Inspecting all employees for email match...\n";
    let matched = false;
    snap.forEach(doc => {
        const data = doc.data();
        const email = data.email || "";
        
        if (email.toLowerCase().includes("brindha")) {
            output += `Name: [${data.name}], Email: [${email}], Email Length: ${email.length}\n`;
            output += `Raw email chars: ${email.split('').map(c => c.charCodeAt(0)).join(',')}\n`;
            output += `Trimmed matching 'brindhaa.lasak@gmail.com'? ${email.toLowerCase().trim() === 'brindhaa.lasak@gmail.com'}\n`;
            output += `JSON stringified: ${JSON.stringify(data)}\n`;
            output += '---\n';
            matched = true;
        }
    });
    if (!matched) {
        output += "No email containing 'brindha' found.\n";
    }
    fs.writeFileSync(path.resolve(__dirname, 'brindha_detailed_out.txt'), output, 'utf8');
    console.log("Written to brindha_detailed_out.txt");
    process.exit(0);
}
inspectBrindha();
