// Native fetch supported in Node 18+

const SERVER_URL = 'http://localhost:8081/iclock/cdata?table=ATTLOG&SN=NFZ8253801012';

// Format: DeviceUserID \t Timestamp \t Status \t VerifyMode \t WorkCode \t Reserved \t Reserved
// Status: 0=CheckIn, 1=CheckOut, 4=OvertimeIn, 5=OvertimeOut
// VerifyMode: 1=Fingerprint, 4=RFID, 15=RFID+Finger (varies by device)

const pad = (n) => n.toString().padStart(2, '0');

const now = new Date();
const timestamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

// Simulate User 9 (Brindha) Single-Factor Fingerprint - Should be REJECTED
const log1 = `9\t${timestamp}\t0\t1\t0\t0\t0`;

// Simulate User 9 (Brindha) Multi-Factor (Finger + Card) - Should be ACCEPTED
const later = new Date(now.getTime() + 5 * 60000);
const timestampLater = `${later.getFullYear()}-${pad(later.getMonth() + 1)}-${pad(later.getDate())} ${pad(later.getHours())}:${pad(later.getMinutes())}:${pad(later.getSeconds())}`;
const log2 = `9\t${timestampLater}\t1\t15\t0\t0\t0`;

const body = `${log1}\n${log2}`;

console.log('Sending Simulation Data to:', SERVER_URL);
console.log('Body:\n', body);

try {
    const response = await fetch(SERVER_URL, {
        method: 'POST',
        headers: {
            'Content-Type': 'text/plain'
        },
        body: body
    });

    const text = await response.text();
    console.log('Response Status:', response.status);
    console.log('Response Body:', text);

    if (response.ok && text.startsWith('OK')) {
        console.log('SUCCESS: Server accepted logs!');
    } else {
        console.error('FAILURE: Server rejected logs or is down.');
    }
} catch (error) {
    console.error('ERROR: Could not connect to server.', error.message);
    console.log('Possible causes:');
    console.log('1. Server is not running (npm start)');
    console.log('2. Server running on different port');
    console.log('3. Firewall blocking localhost');
}
