import { createClient } from '@supabase/supabase-js';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, setDoc, writeBatch } from 'firebase/firestore';
import dotenv from 'dotenv';
import readline from 'readline';
import fetch from 'cross-fetch';

import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const question = (query) => new Promise((resolve) => rl.question(query, resolve));

async function runMigration() {
    console.log('🚀 Supabase to Firebase Data Migration');
    console.log('--------------------------------------');

    // 1. Get Credentials
    const supabaseUrl = process.env.VITE_SUPABASE_URL || await question('Enter Supabase URL: ');
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || await question('Enter Supabase Anon Key: ');


    const firebaseConfig = {
        apiKey: process.env.VITE_FIREBASE_API_KEY,
        authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
        projectId: process.env.VITE_FIREBASE_PROJECT_ID,
        storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
        messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
        appId: process.env.VITE_FIREBASE_APP_ID,
    };

    if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
        console.error('❌ Firebase configuration missing in .env');
        process.exit(1);
    }

    const supabase = createClient(supabaseUrl, supabaseKey, {
        auth: {
            persistSession: false,
        },
        global: {
            fetch: fetch,
        },
    });
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    const tables = [
        { supabase: 'branches', firestore: 'branches' },
        { supabase: 'employees', firestore: 'employees' },
        { supabase: 'devices', firestore: 'devices' },
        { supabase: 'holidays', firestore: 'holidays' },
        { supabase: 'attendance_logs', firestore: 'attendance_logs' },
        { supabase: 'leave_requests', firestore: 'leave_requests' },
        { supabase: 'permission_requests', firestore: 'permission_requests' }
    ];

    for (const mapping of tables) {
        console.log(`\n📦 Migrating ${mapping.supabase} -> ${mapping.firestore}...`);

        let from = 0;
        let to = 999;
        let allData = [];
        let hasMore = true;

        while (hasMore) {
            try {
                const { data, error } = await supabase.from(mapping.supabase).select('*').range(from, to).order('id', { ascending: true });

                if (error) {
                    console.error(`  ❌ Error fetching from Supabase ${mapping.supabase} [${from}-${to}]:`, error.message);
                    break;
                }

                if (!data || data.length === 0) {
                    hasMore = false;
                    continue;
                }

                console.log(`  ✨ Found ${data.length} records in range ${from}-${to}. Writing to Firestore...`);

                const batchSize = 400;
                for (let i = 0; i < data.length; i += batchSize) {
                    const batch = writeBatch(db);
                    const chunk = data.slice(i, i + batchSize);

                    chunk.forEach((item) => {
                        const id = String(item.id);
                        const { id: _, ...rest } = item;
                        const docRef = doc(db, mapping.firestore, id);
                        batch.set(docRef, rest);
                    });

                    await batch.commit();
                    console.log(`  ✅ Committed batch (${chunk.length} items) for ${mapping.firestore}`);
                }
                
                allData = allData.concat(data);
                console.log(`  📊 Progress for ${mapping.firestore}: ${allData.length} total so far.`);

                if (data.length < 1000) {
                    hasMore = false;
                } else {
                    from += 1000;
                    to += 1000;
                }
            } catch (err) {
                console.error(`  ❌ Unexpected error migrating ${mapping.supabase}:`, err.message);
                hasMore = false;
            }
        }
    }

    console.log('\n🏁 Migration complete!');
    rl.close();
}

runMigration();
