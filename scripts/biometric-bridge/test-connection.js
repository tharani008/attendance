// Minimal test to verify ZKLib connection to Gandhipuram device
import ZKLib from 'node-zklib';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Load env (if any)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEVICE_IP = process.env.BIOMETRIC_DEVICE_IP || '192.168.5.100';
const DEVICE_PORT = 4370;

const zk = new ZKLib(DEVICE_IP, DEVICE_PORT, 10000, 4000);

(async () => {
    try {
        await zk.createSocket();
        console.log('✅ Connection established to', DEVICE_IP + ':' + DEVICE_PORT);
        await zk.disconnect();
    } catch (e) {
        console.error('❌ Connection failed:', e.message || e);
    }
})();
