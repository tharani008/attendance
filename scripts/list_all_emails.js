import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";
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

async function listEmails() {
    try {
        const querySnapshot = await getDocs(collection(db, "employees"));
        const emails = [];
        querySnapshot.forEach((doc) => {
            const data = doc.data();
            if (data.email) emails.push(data.email);
        });
        console.log("EMAILS_START");
        emails.forEach(e => console.log(e));
        console.log("EMAILS_END");
    } catch (e) {
        console.error("Error:", e);
    }
}

listEmails();
