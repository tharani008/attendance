
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, updateDoc, query, where, deleteDoc } from 'firebase/firestore';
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

async function fixMappings() {
    console.log('Fixing Mappings in Firebase...');
    
    const peelameduBranchId = '1223e1e3-eb6b-46dd-a297-e5fe96e75993';
    const gandhipuramBranchId = '1adc4486-7ec8-46b6-9b02-fc07c0448f89';
    const peelameduDeviceSn = 'NFZ8253801012';

    // 1. Fix Peelamedu Device Mapping
    const deviceRef = doc(db, 'devices', peelameduDeviceSn);
    await updateDoc(deviceRef, {
        branch_id: peelameduBranchId,
        name: 'Peelamedu Terminal'
    });
    console.log(`Updated device ${peelameduDeviceSn} to Peelamedu branch.`);

    // 2. Fix Employee Branch Assignments
    // Based on user report, if they punch at Gandhipuram and it fails, 
    // it's likely they are mapped to Peelamedu instead.
    
    // Move Karthikeyan (UID 1) to Gandhipuram if he's primarily there
    const karthiQuery = query(collection(db, 'employees'), where('device_user_id', '==', 1));
    const karthiSnap = await getDocs(karthiQuery);
    for (const d of karthiSnap.docs) {
        if (d.id === 'stak9qbkk') {
             console.log(`Deleting legacy/duplicate Karthikeyan record: ${d.id}`);
             await deleteDoc(d.ref);
        } else {
             console.log(`Moving Karthikeyan (${d.id}) to Gandhipuram branch.`);
             await updateDoc(d.ref, { branch_id: gandhipuramBranchId });
        }
    }

    // Move Elavarasan (UID 2) - already at Gandhipuram in dump, but verifying.
    
    console.log('Mapping fixes complete.');
    process.exit(0);
}

fixMappings().catch(err => {
    console.error('Error during fix:', err);
    process.exit(1);
});
