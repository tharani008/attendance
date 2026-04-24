
const { initializeApp } = require("firebase/app");
const { getFirestore, doc, deleteDoc, getDoc } = require("firebase/firestore");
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

async function cleanup() {
    console.log("Deleting Device A250900779...");
    await deleteDoc(doc(db, "devices", "A250900779"));
    
    console.log("Checking Device NFZ8253801012 status...");
    const snap = await getDoc(doc(db, "devices", "NFZ8253801012"));
    if (snap.exists()) {
        console.log("NFZ8253801012 Data:", JSON.stringify(snap.data(), null, 2));
    } else {
        console.log("NFZ8253801012 NOT FOUND!");
    }
    
    process.exit(0);
}
cleanup().catch(console.error);
