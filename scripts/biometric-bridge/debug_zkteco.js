import net from 'net';

const DEVICE_IP = '192.168.5.100';
const DEVICE_PORT = 4370;

const createTCPHeader = (command, sessionId, replyId, data) => {
    const dataBuffer = Buffer.from(data || []);
    const buf = Buffer.alloc(8 + dataBuffer.length);
    buf.writeUInt16LE(command, 0); // command
    buf.writeUInt16LE(0, 2); // chksum
    buf.writeUInt16LE(sessionId, 4); // session
    buf.writeUInt16LE(replyId, 6); // reply

    const reqData = Buffer.alloc(8 + buf.length);
    reqData.write('5050827d', 'hex');
    reqData.writeUInt16LE(buf.length, 4);
    buf.copy(reqData, 8);
    return reqData;
};

const socket = new net.Socket();
socket.setTimeout(5000);

socket.connect(DEVICE_PORT, DEVICE_IP, () => {
    console.log('TCP Connected. Sending CMD_CONNECT...');
    const connectCmd = createTCPHeader(1000, 0, 0, []); // 1000 = CMD_CONNECT
    console.log('Sending: ', connectCmd.toString('hex'));
    socket.write(connectCmd);
});

socket.on('data', (data) => {
    console.log('Received: ', data.toString('hex'));
    socket.end();
});

socket.on('error', (err) => {
    console.error('Socket error: ', err);
});

socket.on('timeout', () => {
    console.error('Socket timeout');
    socket.destroy();
});
