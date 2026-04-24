
const { initializeApp } = require("firebase/app");
const { getFirestore, doc, setDoc } = require("firebase/firestore");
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

const BRANCH_ID = "1223e1e3-eb6b-46dd-a297-e5fe96e75993"; // Peelamadu

async function migrate() {
    console.log("Registering Device A250900779 (Hardware Alias)...");
    await setDoc(doc(db, "devices", "A250900779"), {
        sn: "A250900779",
        name: "Peelamadu Hardware Link",
        branch_id: BRANCH_ID,
        status: "online",
        last_seen: new Date().toISOString()
    }, { merge: true });

    console.log("Ready!");
    process.exit(0);
}

migrate().catch(console.error);
