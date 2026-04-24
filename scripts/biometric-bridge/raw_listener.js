import net from 'net';

const PORT = 8082;

const server = net.createServer((socket) => {
    console.log(`[${new Date().toISOString()}] Connection received from: ${socket.remoteAddress}:${socket.remotePort}`);
    
    socket.on('data', (data) => {
        console.log(`[RAW DATA] Length: ${data.length} bytes`);
        console.log(`[HEX]`, data.toString('hex'));
        console.log(`[ASCII]`, data.toString('ascii').replace(/[^\x20-\x7E]/g, '.'));
    });

    socket.on('error', (err) => {
        console.error('Socket error:', err.message);
    });
    
    socket.on('close', () => {
        console.log('Connection closed.');
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`Raw Binary Listener running on 0.0.0.0:${PORT}`);
    console.log(`Waiting for the biometric device to push events...`);
});
