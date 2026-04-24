import dgram from 'dgram';

const DEVICE_IP = '192.168.5.100';
const DEVICE_PORT = 4370;

const createUDPHeader = (command, sessionId, replyId, data) => {
    const dataBuffer = Buffer.from(data || []);
    const buf = Buffer.alloc(8 + dataBuffer.length);
    buf.writeUInt16LE(command, 0);
    buf.writeUInt16LE(0, 2);
    buf.writeUInt16LE(sessionId, 4);
    buf.writeUInt16LE(replyId, 6);
    buf.set(dataBuffer, 8);
    return buf;
};

const client = dgram.createSocket('udp4');

client.on('message', (msg, rinfo) => {
    console.log(`Received UDP from ${rinfo.address}:${rinfo.port}`);
    console.log('Data: ', msg.toString('hex'));
    client.close();
});

client.on('error', (err) => {
    console.error(`UDP error:\n${err.stack}`);
    client.close();
});

// Send Connect Command (0x03E8 = 1000)
const connectCmd = createUDPHeader(1000, 0, 0, []);
console.log('Sending UDP Connect: ', connectCmd.toString('hex'));

client.send(connectCmd, DEVICE_PORT, DEVICE_IP, (err) => {
    if (err) {
        console.error('Failed to send: ', err);
        client.close();
    }
});

setTimeout(() => {
    console.log('UDP timeout');
    client.close();
}, 5000);
