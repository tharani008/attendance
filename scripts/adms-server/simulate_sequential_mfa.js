// Sequential MFA Simulation
const SERVER_URL = 'http://localhost:8081/iclock/cdata?table=ATTLOG&SN=NFZ8253801012';

const pad = (n) => n.toString().padStart(2, '0');
const now = new Date();
const ts = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

async function sendPunch(mode) {
    const body = `9\t${ts}\t0\t${mode}\t0\t0\t0`;
    console.log(`\n>>> Sending Punch (Mode ${mode}): ${body}`);

    try {
        const response = await fetch(SERVER_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: body
        });
        const text = await response.text();
        console.log(`<<< Response Status: ${response.status}`);
        console.log(`<<< Response Body: ${text}`);
        return text;
    } catch (err) {
        console.error('Error sending punch:', err.message);
    }
}

async function runSequence() {
    console.log("=== STARTING SEQUENTIAL MFA SIMULATION ===");

    console.log("\n[TEST 1] Finger Scan Only (Should be PENDING, OK:0)");
    await sendPunch(1);

    console.log("\n[TEST 2] RFID Scan follow-up (Should be COMPLETED, OK:1)");
    await sendPunch(4);

    console.log("\n[TEST 3] RFID Scan without Finger (Should be REJECTED, OK:0)");
    await sendPunch(4);

    console.log("\n=== SIMULATION COMPLETE ===");
}

runSequence();
