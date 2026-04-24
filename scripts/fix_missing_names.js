import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, updateDoc, doc } from "firebase/firestore";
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

async function fixNames() {
    try {
        console.log("🔍 Scanning for employees missing a 'name' field...");
        const snapshot = await getDocs(collection(db, "employees"));
        let updatedCount = 0;

        for (const empDoc of snapshot.docs) {
            const data = empDoc.data();
            if (data.name === undefined || data.name === null || data.name.trim() === '') {
                // Determine a fallback name
                let fallbackName = "Unknown Employee";
                if (data.email) {
                    fallbackName = data.email.split('@')[0];
                } else if (data.device_user_id) {
                    fallbackName = `Device User ${data.device_user_id}`;
                }

                await updateDoc(doc(db, "employees", empDoc.id), {
                    name: fallbackName
                });
                updatedCount++;
                console.log(`✅ Fixed: ${empDoc.id} -> ${fallbackName}`);
            }
        }
        console.log(`\n🎉 Process completed! Fixed ${updatedCount} records.`);
    } catch (e) {
        console.error("❌ Error fixing names:", e.message);
    }
}

fixNames();
