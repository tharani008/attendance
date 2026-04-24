const http = require('http');

const data = "1\t2026-02-23 10:45:00\t1\t1";
const options = {
    hostname: 'localhost',
    port: 8081,
    path: '/iclock/cdata?table=ATTLOG&SN=TEST_CURL',
    method: 'POST',
    headers: {
        'Content-Type': 'text/plain',
        'Content-Length': data.length
    }
};

const req = http.request(options, (res) => {
    let body = '';
    res.on('data', (chunk) => body += chunk);
    res.on('end', () => {
        console.log('Response:', body);
    });
});

req.on('error', (e) => {
    console.error('Problem with request:', e.message);
});

req.write(data);
req.end();
