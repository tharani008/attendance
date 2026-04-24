
const https = require('https');

const url = 'https://date.nager.at/api/v3/publicholidays/2026/IN';

https.get(url, (res) => {
    let data = '';
    res.on('data', (chunk) => { data += chunk; });
    res.on('end', () => {
        console.log(data);
    });
}).on('error', (err) => {
    console.error(err);
});
