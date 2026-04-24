import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, writeBatch } from 'firebase/firestore';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

dotenv.config();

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

// Simple CSV to JSON parser
function parseCSV(content) {
    const lines = content.split('\n').filter(line => line.trim());
    const headers = lines[0].split(',').map(h => h.trim());
    return lines.slice(1).map(line => {
        const values = line.split(',').map(v => v.trim().replace(/^"|"$/g, ''));
        const obj = {};
        headers.forEach((header, i) => {
            let val = values[i];
            // Basic type conversion
            if (val === 'true') val = true;
            else if (val === 'false') val = false;
            else if (val === 'null' || val === '') val = null;
            else if (!isNaN(val) && val !== null) val = Number(val);
            obj[header] = val;
        });
        return obj;
    });
}

async function importFile(filename, collectionName) {
    const filePath = path.join(process.cwd(), 'data_exports', filename);
    if (!fs.existsSync(filePath)) {
        console.log(`⚠️ Skip: ${filename} not found in /data_exports folder.`);
        return;
    }

    console.log(`📦 Importing ${filename} to ${collectionName}...`);
    const content = fs.readFileSync(filePath, 'utf8');
    const data = parseCSV(content);

    if (data.length === 0) {
        console.log('  ℹ️ File is empty.');
        return;
    }

    console.log(`  ✨ Found ${data.length} records. Writing to Firestore...`);

    const batchSize = 400;
    for (let i = 0; i < data.length; i += batchSize) {
        const batch = writeBatch(db);
        const chunk = data.slice(i, i + batchSize);

        chunk.forEach((item) => {
            const id = String(item.id);
            const { id: _, ...rest } = item;
            const docRef = doc(db, collectionName, id);
            batch.set(docRef, rest);
        });

        await batch.commit();
        console.log(`  ✅ Committed batch ${Math.floor(i / batchSize) + 1}`);
    }
}

async function run() {
    console.log('🚀 Firebase CSV Import Utility');
    console.log('------------------------------');

    if (!fs.existsSync('data_exports')) {
        fs.mkdirSync('data_exports');
    }

    const files = [
        { file: 'branches.csv', collection: 'branches' },
        { file: 'employees.csv', collection: 'employees' },
        { file: 'devices.csv', collection: 'devices' },
        { file: 'holidays.csv', collection: 'holidays' },
        { file: 'attendance_logs.csv', collection: 'attendance_logs' },
        { file: 'leave_requests.csv', collection: 'leave_requests' },
        { file: 'permission_requests.csv', collection: 'permission_requests' }
    ];

    for (const mapping of files) {
        await importFile(mapping.file, mapping.collection);
    }

    console.log('\n🏁 Import process finished.');
}

run();
