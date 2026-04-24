import { initializeApp } from "firebase/app";
import { getFirestore, doc, writeBatch } from "firebase/firestore";
import dotenv from "dotenv";
import fs from "fs";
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

async function migrate() {
    try {
        const data = JSON.parse(fs.readFileSync(resolve(__dirname, "../full_db_dump_fixed.json"), "utf8"));

        for (const [tableName, records] of Object.entries(data)) {
            if (!Array.isArray(records) || records.length === 0) {
                console.log(`Skipping ${tableName} (empty or not an array)`);
                continue;
            }

            console.log(`Migrating ${tableName} (${records.length} records)...`);

            const batchSize = 400;
            for (let i = 0; i < records.length; i += batchSize) {
                const batch = writeBatch(db);
                const chunk = records.slice(i, i + batchSize);

                chunk.forEach((item) => {
                    const id = String(item.id || item.sn || Math.random().toString(36).substr(2, 9));
                    const docRef = doc(db, tableName, id);
                    batch.set(docRef, item);
                });

                await batch.commit();
                console.log(`  ✅ Committed batch ${Math.floor(i / batchSize) + 1} for ${tableName}`);
            }
            console.log(`  ✅ Finished ${tableName}`);
        }
        console.log("🏁 Migration complete!");
    } catch (e) {
        console.error("Migration failed:", e);
    }
}

migrate();
