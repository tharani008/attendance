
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

async function listBranchEmployees() {
    const branchId = "1223e1e3-eb6b-46dd-a297-e5fe96e75993";
    console.log("Listing employees for branch:", branchId);
    const q = query(collection(db, "employees"), where("branch_id", "==", branchId));
    const snap = await getDocs(q);
    console.log(`Found ${snap.size} employees.`);
    snap.forEach(d => {
        const data = d.data();
        console.log(`- ${data.name} (DevID: ${data.device_user_id})`);
    });
    process.exit(0);
}
listBranchEmployees();
