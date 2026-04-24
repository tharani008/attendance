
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

async function cleanupQueueClearer() {
    const q = query(collection(db, 'employees'), where('name', '==', 'Queue Clearer (Auto)'));
    const snap = await getDocs(q);
    if (snap.empty) {
        console.log('No "Queue Clearer (Auto)" employee found.');
    } else {
        for (const empDoc of snap.docs) {
            await deleteDoc(doc(db, 'employees', empDoc.id));
            console.log('Deleted Queue Clearer employee:', empDoc.id);
        }
    }
}

cleanupQueueClearer().catch(console.error);
