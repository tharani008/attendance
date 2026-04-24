const fetch = require('cross-fetch');

async function testPush() {
    // Simulate what we THINK the device sends:
    const body = `5\t2026-02-17 09:50:01\t1\t1`;
    // This matches the format "DeviceUserId \t Date Time \t Status \t VerifyMode"

    console.log('Sending push with body:', body);

    try {
        const response = await fetch('http://localhost:8081/iclock/cdata?table=ATTLOG', {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain' },
            body: body
        });
        const text = await response.text();
        console.log('Response:', text);
    } catch (err) {
        console.error('Fetch error:', err);
    }
}

testPush();
