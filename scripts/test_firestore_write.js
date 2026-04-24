import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc } from "firebase/firestore";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, "../.env") });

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

async function testWrite() {
    try {
        console.log("Testing write to 'test_collection/test_doc'...");
        await setDoc(doc(db, "test_collection", "test_doc"), {
            message: "Hello Firestore!",
            timestamp: new Date().toISOString()
        });
        console.log("✅ Write successful!");
    } catch (e) {
        console.error("❌ Write failed:", e.message);
        if (e.message.includes("permission")) {
            console.log("Tip: Please check your Firestore Security Rules. They should be in 'Test Mode' or allow public writes for now.");
        }
    }
}

testWrite();
