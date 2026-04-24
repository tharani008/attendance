
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, query, where, deleteDoc, doc } from 'firebase/firestore';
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

async function deleteHema() {
    const q = query(collection(db, 'employees'), where('device_user_id', '==', 1009));
    const snap = await getDocs(q);
    if (snap.empty) {
        console.log('No employee with ID 1009 found.');
    } else {
        for (const empDoc of snap.docs) {
            await deleteDoc(doc(db, 'employees', empDoc.id));
            console.log('Deleted employee hema (ID 1009):', empDoc.id);
        }
    }
}

deleteHema().catch(console.error);
