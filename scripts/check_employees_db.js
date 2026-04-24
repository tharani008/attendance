import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load environment variables from the root .env file
dotenv.config({ path: path.resolve(__dirname, '../.env') });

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

async function checkEmployee() {
    console.log('Searching for Brindhaa specifically...');
    const snapshot = await getDocs(collection(db, 'employees'));
    
    snapshot.docs.forEach(doc => {
        const data = doc.data();
        const email = data.email || '';
        if (email.toLowerCase().includes('brindhaa')) {
            console.log(`MATCH FOUND:`);
            console.log(`- ID: ${doc.id}`);
            console.log(`- Email (Raw): [${email}]`);
            console.log(`- Length: ${email.length}`);
            console.log(`- Hex codes: ${Buffer.from(email).toString('hex')}`);
            console.log(`- Comparison with "brindhaa.lasak@gmail.com": ${email === "brindhaa.lasak@gmail.com"}`);
            console.log(`- Comparison with trimmed lowercase: ${email.trim().toLowerCase() === "brindhaa.lasak@gmail.com"}`);
        }
    });
}

checkEmployee().catch(console.error);
