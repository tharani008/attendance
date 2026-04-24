import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc, collection, getDocs, query, where } from 'firebase/firestore';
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

const checkDevice = async (sn) => {
    console.log(`Checking Device SN: ${sn}...`);
    const deviceRef = doc(db, 'devices', sn);
    const snap = await getDoc(deviceRef);
    if (snap.exists()) {
        const data = snap.data();
        console.log(`Device Data:`, JSON.stringify(data, null, 2));
        if (data.branch_id) {
            const branchSnap = await getDoc(doc(db, 'branches', data.branch_id));
            if (branchSnap.exists()) {
                console.log(`Branch: ${branchSnap.data().name}`);
            } else {
                console.log(`Branch ID ${data.branch_id} NOT FOUND!`);
            }
        }
    } else {
        console.log(`Device ${sn} not found in Firestore!`);
    }

    console.log(`\nListing all devices...`);
    const allDevices = await getDocs(collection(db, 'devices'));
    allDevices.forEach(d => {
        console.log(`- ${d.id} (Branch: ${d.data().branch_id})`);
    });
};

const sn = process.argv[2] || 'NFZ8253801012';
checkDevice(sn).then(() => process.exit(0)).catch(e => {
    console.error(e);
    process.exit(1);
});
