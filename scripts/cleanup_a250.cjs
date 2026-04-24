
const { initializeApp } = require("firebase/app");
const { getFirestore, doc, deleteDoc } = require("firebase/firestore");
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
    console.log("Removing Device A250900779...");
    await deleteDoc(doc(db, "devices", "A250900779"));

    const users = [1009, 1004, 1010];
    for (const id of users) {
        console.log(`Removing Employee emp_${id}...`);
        await deleteDoc(doc(db, "employees", `emp_${id}`));
    }

    console.log("Cleanup complete!");
    process.exit(0);
}
cleanup().catch(console.error);
