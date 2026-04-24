// Raw TCP connection test to Gandhipuram biometric device
import net from 'net';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEVICE_IP = process.env.BIOMETRIC_DEVICE_IP || '192.168.5.100';
const DEVICE_PORT = 4370;

const socket = new net.Socket();

socket.setTimeout(5000);

socket.connect(DEVICE_PORT, DEVICE_IP, () => {
    console.log('✅ Connected to', DEVICE_IP + ':' + DEVICE_PORT);
    socket.end();
});

socket.on('error', (err) => {
    console.error('❌ Connection error:', err.message);
});

socket.on('timeout', () => {
    console.error('❌ Connection timed out');
    socket.destroy();
});
