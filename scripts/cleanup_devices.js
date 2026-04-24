
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, deleteDoc, doc } from 'firebase/firestore';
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

async function cleanupDuplicates() {
    console.log('Cleaning up duplicate device entries...');
    const snapshot = await getDocs(collection(db, 'devices'));
    
    // We want to keep documents where the ID matches the Serial Number (sn)
    // because that's what the server uses.
    for (const d of snapshot.docs) {
        const data = d.data();
        if (d.id !== data.sn) {
            console.log(`Deleting duplicate entry with auto-ID: ${d.id} (SN: ${data.sn})`);
            await deleteDoc(d.ref);
        } else {
            console.log(`Keeping correct entry with SN-ID: ${d.id}`);
        }
    }
    console.log('Cleanup complete.');
    process.exit(0);
}

cleanupDuplicates().catch(err => {
    console.error(err);
    process.exit(1);
});
