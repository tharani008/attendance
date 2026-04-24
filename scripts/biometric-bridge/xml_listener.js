import net from 'net';
import fs from 'fs';

const PORT = 8082;
const logFile = 'device_xml_dump.log';

const server = net.createServer((socket) => {
    let rawBuffer = Buffer.from([]);
    console.log(`[${new Date().toISOString()}] Connection from: ${socket.remoteAddress}`);
    
    socket.on('data', (data) => {
        rawBuffer = Buffer.concat([rawBuffer, data]);
        const str = rawBuffer.toString('ascii');
        console.log(`Received chunk. Total length: ${rawBuffer.length}`);
        
        // Log to file for deep inspection
        fs.appendFileSync(logFile, `--- PUSH EVENT at ${new Date().toISOString()} ---\n`);
        fs.appendFileSync(logFile, str + '\n\n');
        
        // Sometimes the device needs a simple ACK response to clear the log
        // Try sending an HTTP 200 just in case it's actually wrapping XML in HTTP
        if (str.includes('HTTP')) {
             socket.write('HTTP/1.1 200 OK\r\nContent-Length: 2\r\n\r\nOK');
        } else {
             socket.write('OK\r\n');
        }
    });

    socket.on('error', (err) => console.error('Socket error:', err.message));
    socket.on('close', () => console.log('Connection closed.'));
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`XML Dump Listener running on 0.0.0.0:${PORT}`);
    fs.writeFileSync(logFile, '--- XML LOG START ---\n');
});
