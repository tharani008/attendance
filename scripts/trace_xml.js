
import net from 'net';
import fs from 'fs';

const PORT = 8083; // Use a different port for tracing, then we can redirect device if needed
// Or just stop the main server and run this one on 8082

const server = net.createServer((socket) => {
    console.log('Connection from', socket.remoteAddress);
    socket.on('data', (data) => {
        console.log('Received:', data.toString());
        fs.writeFileSync('/tmp/raw_packet.txt', data.toString());
        fs.writeFileSync('/tmp/raw_packet.bin', data);
        
        // Try a simpler OK
        socket.write('OK');
        setTimeout(() => socket.destroy(), 100);
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log('Trace server on', PORT);
});
