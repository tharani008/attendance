import http from 'http';

const server = http.createServer((req, res) => {
    res.writeHead(200, {'Content-Type': 'text/plain'});
    res.end('Hello World\n');
});

server.listen(8081, '0.0.0.0', () => {
    console.log('Test server listening on port 8081');
    console.log('THIS WINDOW SHOULD STAY OPEN FOREVER.');
});

process.on('exit', (code) => console.log('Exiting with code', code));
