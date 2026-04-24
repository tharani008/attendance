
const { initializeApp } = require("firebase/app");
const { getFirestore, collection, getDocs } = require("firebase/firestore");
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

async function probe() {
    console.log("Probing for devices in project:", firebaseConfig.projectId);
    const commonNames = ["devices", "employees", "branches", "attendance_logs"];
    for (const name of commonNames) {
        try {
            const snap = await getDocs(collection(db, name));
            console.log(`Collection [${name}]: ${snap.size} documents.`);
            if (name === "devices" && snap.size > 0) {
                snap.forEach(d => console.log(`  Device ID: ${d.id}, SN: ${d.data().sn}, Name: ${d.data().name}`));
            }
        } catch (err) {
            console.log(`Collection [${name}]: FAILED (${err.message})`);
        }
    }
    process.exit(0);
}
probe();
