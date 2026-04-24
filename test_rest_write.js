import fetch from 'cross-fetch';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
const apiKey = process.env.VITE_FIREBASE_API_KEY;

async function testRestWrite() {
    console.log(`Testing REST write for project ${projectId}...`);
    const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/attendance_logs?key=${apiKey}`;
    
    const body = {
        fields: {
            device_user_id: { integerValue: 888 },
            timestamp: { stringValue: new Date().toISOString() },
            punch_type: { stringValue: 'rest_test' },
            device_sn: { stringValue: 'REST_SN' }
        }
    };

    try {
        const res = await fetch(url, {
            method: 'POST',
            body: JSON.stringify(body),
            headers: { 'Content-Type': 'application/json' }
        });
        const data = await res.json();
        console.log('REST response:', JSON.stringify(data, null, 2));
    } catch (e) {
        console.error('REST error:', e);
    }
}

testRestWrite();
