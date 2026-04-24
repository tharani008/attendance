import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

async function testQuery() {
    const targetEmail = 'brindhaa.lasak@gmail.com';
    console.log(`Testing query for email: "${targetEmail}"`);
    
    const q = query(collection(db, 'employees'), where('email', '==', targetEmail));
    const snapshot = await getDocs(q);
    
    if (snapshot.empty) {
        console.log('Query returned EMPTY snapshot.');
    } else {
        console.log('Query returned Success!');
        snapshot.docs.forEach(doc => {
            console.log(`- ID: ${doc.id}, Data:`, doc.data());
        });
    }
}

testQuery().catch(console.error);
