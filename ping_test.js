import http from 'http';

http.get('http://localhost:8081/ping', (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => console.log('Ping response:', data));
}).on('error', err => {
    console.error('Ping failed:', err.message);
});
