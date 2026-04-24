
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, doc, getDoc, query, where } from 'firebase/firestore';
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

async function debugLogic() {
    const sns = ['A250900779', 'NFZ8253801012'];
    const userIds = [1, 2, 3, 4, 101, 102, 103, 104];

    console.log('--- DEVICE BRANCH MAPPINGS ---');
    for (const sn of sns) {
        const snap = await getDoc(doc(db, 'devices', sn));
        if (snap.exists()) {
            const branchId = snap.data().branch_id;
            const branchSnap = await getDoc(doc(db, 'branches', String(branchId)));
            console.log(`Device ${sn} -> Branch ID: ${branchId} (${branchSnap.exists() ? branchSnap.data().name : 'NOT FOUND'})`);
        } else {
            console.log(`Device ${sn} NOT FOUND`);
        }
    }

    console.log('\n--- EMPLOYEE MAPPINGS ---');
    for (const uid of userIds) {
        const q = query(collection(db, 'employees'), where('device_user_id', '==', uid));
        const snap = await getDocs(q);
        if (!snap.empty) {
            snap.forEach(d => {
                const data = d.data();
                console.log(`UID ${uid} -> Employee: ${data.name}, Branch ID: ${data.branch_id}`);
            });
        }
    }
    process.exit(0);
}

debugLogic().catch(err => {
    console.error(err);
    process.exit(1);
});
