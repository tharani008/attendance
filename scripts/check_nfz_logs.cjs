
const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs, query, where } = require("firebase/firestore");
const dotenv = require("dotenv");
const path = require("path");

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

async function checkNFZ() {
    console.log("Checking logs for Device NFZ8253801012...");
    const q = query(collection(db, "attendance_logs"), where("device_sn", "==", "NFZ8253801012"));
    const snap = await getDocs(q);
    console.log(`Found ${snap.size} logs for NFZ.`);
    snap.forEach(d => {
        const data = d.data();
        console.log(`- [${data.timestamp}] User: ${data.device_user_id}, Type: ${data.punch_type}`);
    });
    
    console.log("\nChecking Peelamadu Branch ID...");
    const bSnap = await getDocs(query(collection(db, "branches"), where("name", "==", "Peelamadu")));
    if (!bSnap.empty) {
        console.log(`Branch ID: ${bSnap.docs[0].id}`);
    } else {
        console.log("Peelamadu branch not found!");
    }
    
    process.exit(0);
}
checkNFZ();
