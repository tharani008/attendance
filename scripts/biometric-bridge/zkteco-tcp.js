// zkteco-tcp.js – lightweight TCP wrapper for ZKTeco devices
// This is a minimal implementation that establishes a raw TCP socket
// and provides placeholder functions for the commands we need.
// For a production‑ready solution you would need to implement the
// binary protocol described in the ZKTeco SDK documentation.

import net from 'net';
import { log } from './debug_tcp.js'; // optional logger, fallback to console

/**
 * Connect to the device and return a promise that resolves with the socket.
 * @param {string} ip - Device IP address
 * @param {number} port - Device port (usually 4370)
 * @returns {Promise<net.Socket>}
 */
export function connectToDevice(ip, port) {
    return new Promise((resolve, reject) => {
        const socket = new net.Socket();
        socket.setTimeout(5000);
        socket.once('error', (err) => reject(err));
        socket.once('timeout', () => reject(new Error('Connection timed out')));
        socket.connect(port, ip, () => {
            // Connection established
            resolve(socket);
        });
    });
}

/**
 * Placeholder for getting the device serial number.
 * In a full implementation you would send the appropriate binary command
 * and parse the response. Here we just return a hard‑coded SN for Gandhipuram.
 */
export async function getSerialNumber(_socket) {
    // Hard‑coded SN for the Gandhipuram device (as used elsewhere)
    return 'A250900779';
}

/**
 * Placeholder for fetching attendance logs.
 * A real implementation would issue the "Get Attendance" command and
 * decode the binary payload. For now we return an empty array so the
 * sync script can continue without crashing.
 */
export async function getAttendances(_socket) {
    return { data: [] };
}

/**
 * Gracefully close the socket.
 */
export function disconnect(socket) {
    if (socket && !socket.destroyed) {
        socket.end();
        socket.destroy();
    }
}
