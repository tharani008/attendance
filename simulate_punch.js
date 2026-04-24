import fetch from 'cross-fetch';

async function simulatePunch() {
    const url = 'http://localhost:8081/iclock/cdata?table=ATTLOG&SN=NFZ8253801012';
    const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19);
    // Format: "UserID[tab]Timestamp[tab]Status[tab]VerifyMode"
    // Status 1 = Check In, 2 = Check Out, etc. (but server re-calculates)
    const body = `8\t${timestamp}\t1\t1\n`;
    
    console.log(`Simulating punch for User 8 at ${timestamp}...`);
    
    try {
        const response = await fetch(url, {
            method: 'POST',
            body: body,
            headers: { 'Content-Type': 'text/plain' }
        });
        
        const text = await response.text();
        console.log('Server response:', text);
    } catch (error) {
        console.error('Error simulating punch:', error);
    }
}

simulatePunch();
