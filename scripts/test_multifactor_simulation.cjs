// Use built-in fetch if available (Node 18+), otherwise require from dependencies
// Since it's a .cjs file in a "type": "module" project, we use require.

async function testPunch(mode, description) {
    console.log(`\nTesting: ${description} (Mode ${mode})`);

    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const body = `5\t${timestamp}\t0\t${mode}\n`;

    try {
        const response = await fetch(`http://localhost:8081/iclock/cdata?table=ATTLOG&SN=SIMTEST`, {
            method: 'POST',
            body: body
        });
        const text = await response.text();
        console.log(`Server Response: ${text}`);
    } catch (err) {
        console.error(`Error: ${err.message}`);
    }
}

async function runTests() {
    // 1. Test Fingerprint only (Mode 1) - Should be REJECTED (OK: 0)
    await testPunch(1, 'Fingerprint Only');

    // 2. Test Fingerprint + RFID (Mode 15) - Should be ACCEPTED (OK: 1)
    await testPunch(15, 'Finger + RFID');
}

runTests();
