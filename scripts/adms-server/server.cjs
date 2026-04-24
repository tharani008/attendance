const express = require('express');
const bodyParser = require('body-parser');
const { initializeApp } = require('firebase/app');
const { getFirestore, collection, doc, getDoc, getDocs, query, where, setDoc, addDoc, updateDoc } = require('firebase/firestore');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');
const admin = require('firebase-admin');


const logFile = path.resolve(__dirname, '../../server_debug.log');

const log = (msg) => {
    console.log(msg);
    fs.appendFileSync(logFile, msg + '\n');
};

// Load environment variables from the root .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
app.set('trust proxy', true);
const PORT = process.env.PORT || process.env.ADMS_PORT || 8081;
const VERSION = '1.1.0-FIREBASE-VPS';
const nodemailer = require('nodemailer');

// Middleware to parse JSON and text bodies
app.use(bodyParser.json());
app.use(bodyParser.text({ type: '*/*' }));

// CORS - allow frontend to call /api/* endpoints
app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(200);
    next();
});


// Global Request Logger
app.use((req, res, next) => {
    log(`[${new Date().toISOString()}] Incoming Request: ${req.method} ${req.url} from ${req.ip}`);
    next();
});

// Firebase Setup
const firebaseConfig = {
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID,
};

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
    let msg = 'Missing Firebase credentials in .env';
    console.error(msg);
    log(msg);
    process.exit(1);
}

// Initialize Firebase Admin SDK for Auth management
try {
    const serviceAccountPath = path.resolve(__dirname, './service-account.json');
    if (fs.existsSync(serviceAccountPath)) {
        admin.initializeApp({
            credential: admin.credential.cert(require(serviceAccountPath))
        });
        log('[ADMIN SDK] Firebase Admin SDK initialized successfully.');
    } else {
        log('[ADMIN SDK] service-account.json not found — Auth email update disabled.');
    }
} catch (e) {
    log('[ADMIN SDK] Failed to initialize Admin SDK: ' + e.message);
}


const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);
log(`[FIREBASE CONFIG] Connected to project: ${firebaseConfig.projectId}`);

// Memory-based command queue for the device
const deviceCommands = new Map();
const lastPunchTimes = new Map();
const lastDeviceUpdate = new Map(); // Throttle Firebase writes per device
const lastSyncQueued = new Map();   // Throttle sync command re-queuing
const COOLDOWN_MINUTES = 5;         // Prevent duplicate punches within 5 minutes
const DB_WRITE_INTERVAL_MS = 5 * 60 * 1000;   // Only write device status every 5 mins
const SYNC_REQUEUE_INTERVAL_MS = 5 * 60 * 1000; // Only re-queue sync every 5 mins

// Setup Email Transporter
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT) || 587,
    secure: false, 
    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
    },
    tls: { rejectUnauthorized: false }
});

// Email API Endpoint
app.post('/api/send-email', async (req, res) => {
    try {
        const { to, subject, html, replyTo } = req.body;
        
// --- DIAGNOSTIC AND NOTIFICATION ROUTES (TOP PRIORITY) ---

// 1. Simple GET test for diagnostic browser check
app.get('/api/test-email', (req, res) => {
    res.json({ 
        status: 'Server is Live!', 
        time: new Date().toLocaleString(),
        smtp_configured: !!process.env.SMTP_USER,
        node_env: process.env.NODE_ENV || 'production',
        port: process.env.PORT || 8081
    });
});

// 2. POST Test Email Endpoint
app.post('/api/test-email', async (req, res) => {
    try {
        const { to } = req.body;
        const recipient = to || process.env.SMTP_USER;
        log(`[TEST EMAIL] Sending to ${recipient}`);
        const mailOptions = {
            from: `Lasak Testing <${process.env.SMTP_USER}>`,
            to: recipient,
            subject: "SMTP Test Result - Lasak Attendance",
            html: `<h2>SMTP Successful!</h2><p>Time: ${new Date().toLocaleString()}</p>`
        };
        const info = await transporter.sendMail(mailOptions);
        res.status(200).json({ success: true, messageId: info.messageId });
    } catch (error) {
        log(`[TEST EMAIL ERROR] ${error.message}`);
        res.status(500).json({ error: error.message });
    }
});

// 3. Email API Endpoint
app.post('/api/send-email', async (req, res) => {
    try {
        const { to, subject, html, replyTo } = req.body;
        if (!to || !subject || !html) return res.status(400).json({ error: 'Missing fields' });
        const mailOptions = {
            from: `Lasak Attendance <${process.env.SMTP_USER}>`,
            to: Array.isArray(to) ? to.join(', ') : to,
            subject, html,
            replyTo: replyTo || process.env.SMTP_USER
        };
        const info = await transporter.sendMail(mailOptions);
        res.status(200).json({ success: true, messageId: info.messageId });
    } catch (error) {
        log(`[EMAIL ERROR] ${error.message}`);
        res.status(500).json({ error: error.message });
    }
});

// Dedicated Leave Notification Endpoint
app.post('/api/notify-leave', async (req, res) => {
    try {
        const { leaveId, employeeName, employeeEmail, leaveType, fromDate, toDate, reason, branchId } = req.body;
        
        if (!employeeName || !leaveType || !fromDate || !toDate) {
            return res.status(400).json({ error: 'Missing required leave details' });
        }

        log(`[NOTIFY] Processing leave notification for ${employeeName} (${leaveId || 'New'}) in branch ${branchId || 'Global'}`);

        // Fetch all employees with admin-related roles
        const employeesSnap = await getDocs(collection(db, 'employees'));
        log(`[NOTIFY DEBUG] Checking ${employeesSnap.docs.length} total employees for admin roles...`);

        const notifyEmails = new Set();
        
        // Always include the main SMTP user as a reliable fallback
        if (process.env.SMTP_USER) notifyEmails.add(process.env.SMTP_USER.toLowerCase().trim());

        employeesSnap.docs.forEach(doc => {
            const empData = doc.data();
            const role = (empData.role || '').toLowerCase().trim();
            const email = (empData.email || '').toLowerCase().trim();
            
            // Notify if role is 'admin', 'manager', 'branch_admin', or 'branch admin'
            const isAdminRole = ['admin'].includes(role);
            
            if (isAdminRole && email) {
                notifyEmails.add(email);
                log(`[NOTIFY DEBUG] Added admin/manager: ${empData.name} (${email})`);
            }
        });

        const recipients = Array.from(notifyEmails);
        if (recipients.length === 0) {
            log(`[NOTIFY] No recipients found.`);
            return res.status(200).json({ success: true, message: 'No recipients found' });
        }

        const portalUrl = process.env.VITE_API_URL || 'http://attendance.lasak.in';
        
        const mailOptions = {
            from: `"Lasak Attendance" <${process.env.SMTP_USER}>`,
            to: recipients.join(', '),
            subject: `Leave Request: ${employeeName} (${leaveType})`,
            replyTo: employeeEmail || process.env.SMTP_USER,
            html: `
                <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
                    <div style="background-color: #0284c7; padding: 24px; text-align: center;">
                        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 600;">New Leave Request</h1>
                    </div>
                    <div style="padding: 32px; background-color: #ffffff;">
                        <p style="margin-top: 0; font-size: 16px;">Hello Administrator,</p>
                        <p style="color: #64748b; font-size: 14px;">A new leave request has been submitted and requires your review.</p>
                        
                        <div style="background-color: #f8fafc; border-radius: 8px; padding: 20px; margin: 24px 0; border: 1px solid #f1f5f9;">
                            <table style="width: 100%; border-collapse: collapse;">
                                <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-size: 13px; width: 100px;">Employee</td>
                                    <td style="padding: 8px 0; color: #0f172a; font-weight: 600; font-size: 14px;">${employeeName}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-size: 13px;">Leave Type</td>
                                    <td style="padding: 8px 0; color: #0284c7; font-weight: 600; font-size: 14px;">${leaveType}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-size: 13px;">Dates</td>
                                    <td style="padding: 8px 0; color: #0f172a; font-weight: 600; font-size: 14px;">${fromDate} &rarr; ${toDate}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 0 8px 0; color: #64748b; font-size: 13px; vertical-align: top;">Reason</td>
                                    <td style="padding: 12px 0 8px 0; color: #334155; font-size: 14px; line-height: 1.5;">${reason || 'No reason provided'}</td>
                                </tr>
                            </table>
                        </div>
                        
                        <div style="text-align: center; margin-top: 32px;">
                            <a href="${portalUrl}/admin/leaves" style="background-color: #0284c7; color: #ffffff; padding: 12px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; display: inline-block;">Review in Admin Portal</a>
                        </div>
                    </div>
                    <div style="background-color: #f8fafc; padding: 16px; text-align: center; border-top: 1px solid #f1f5f9;">
                        <p style="color: #94a3b8; font-size: 12px; margin: 0;">&copy; ${new Date().getFullYear()} Lasak Attendance System</p>
                    </div>
                </div>
            `
        };

        const info = await transporter.sendMail(mailOptions);
        log(`[NOTIFY SUCCESS] Leave notification sent to ${recipients.join(', ')} (ID: ${info.messageId})`);
        res.status(200).json({ success: true, messageId: info.messageId });
    } catch (error) {
        log(`[NOTIFY ERROR] Failed to send leave notification: ${error.message}`);
        res.status(500).json({ error: error.message });
    }
});

app.post('/api/notify-permission', async (req, res) => {
    try {
        const { permissionId, employeeName, employeeEmail, date, startTime, endTime, reason, branchId } = req.body;
        
        if (!employeeName || !date || !startTime || !endTime) {
            return res.status(400).json({ error: 'Missing required permission details' });
        }

        log(`[NOTIFY] Processing permission notification for ${employeeName} in branch ${branchId || 'Global'}`);

        // Fetch all employees with admin-related roles
        const employeesSnap = await getDocs(collection(db, 'employees'));
        log(`[NOTIFY DEBUG] Checking ${employeesSnap.docs.length} total employees for admin roles...`);

        const notifyEmails = new Set();
        
        // Always include the main SMTP user as a reliable fallback
        if (process.env.SMTP_USER) notifyEmails.add(process.env.SMTP_USER.toLowerCase().trim());

        employeesSnap.docs.forEach(doc => {
            const empData = doc.data();
            const role = (empData.role || '').toLowerCase().trim();
            const email = (empData.email || '').toLowerCase().trim();
            
            // Notify if role is 'admin', 'manager', 'branch_admin', or 'branch admin'
            const isAdminRole = ['admin'].includes(role);
            
            if (isAdminRole && email) {
                notifyEmails.add(email);
                log(`[NOTIFY DEBUG] Added admin/manager: ${empData.name} (${email})`);
            }
        });

        const recipients = Array.from(notifyEmails);
        if (recipients.length === 0) {
            return res.status(200).json({ success: true, message: 'No recipients found' });
        }

        const portalUrl = process.env.VITE_API_URL || 'http://attendance.lasak.in';

        const mailOptions = {
            from: `"Lasak Attendance" <${process.env.SMTP_USER}>`,
            to: recipients.join(', '),
            subject: `Permission Request: ${employeeName}`,
            replyTo: employeeEmail || process.env.SMTP_USER,
            html: `
                <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
                    <div style="background-color: #0f172a; padding: 24px; text-align: center;">
                        <h1 style="color: #ffffff; margin: 0; font-size: 24px; font-weight: 600;">New Permission Request</h1>
                    </div>
                    <div style="padding: 32px; background-color: #ffffff;">
                        <p style="margin-top: 0; font-size: 16px;">Hello Administrator,</p>
                        <p style="color: #64748b; font-size: 14px;">A new short permission request has been submitted.</p>
                        
                        <div style="background-color: #f8fafc; border-radius: 8px; padding: 20px; margin: 24px 0; border: 1px solid #f1f5f9;">
                            <table style="width: 100%; border-collapse: collapse;">
                                <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-size: 13px; width: 100px;">Employee</td>
                                    <td style="padding: 8px 0; color: #0f172a; font-weight: 600; font-size: 14px;">${employeeName}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-size: 13px;">Date</td>
                                    <td style="padding: 8px 0; color: #0f172a; font-weight: 600; font-size: 14px;">${date}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 0; color: #64748b; font-size: 13px;">Time Slot</td>
                                    <td style="padding: 8px 0; color: #e11d48; font-weight: 600; font-size: 14px;">${startTime} &rarr; ${endTime}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 12px 0 8px 0; color: #64748b; font-size: 13px; vertical-align: top;">Reason</td>
                                    <td style="padding: 12px 0 8px 0; color: #334155; font-size: 14px; line-height: 1.5;">${reason || 'No reason provided'}</td>
                                </tr>
                            </table>
                        </div>
                        
                        <div style="text-align: center; margin-top: 32px;">
                            <a href="${portalUrl}/admin/permissions" style="background-color: #0f172a; color: #ffffff; padding: 12px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 15px; display: inline-block;">Review in Admin Portal</a>
                        </div>
                    </div>
                    <div style="background-color: #f8fafc; padding: 16px; text-align: center; border-top: 1px solid #f1f5f9;">
                        <p style="color: #94a3b8; font-size: 12px; margin: 0;">&copy; ${new Date().getFullYear()} Lasak Attendance System</p>
                    </div>
                </div>
            `
        };

        const info = await transporter.sendMail(mailOptions);
        log(`[NOTIFY SUCCESS] Permission notification sent to ${recipients.join(', ')} (ID: ${info.messageId})`);
        res.status(200).json({ success: true, messageId: info.messageId });
    } catch (error) {
        log(`[NOTIFY ERROR] Failed to send permission notification: ${error.message}`);
        res.status(500).json({ error: error.message });
    }
});

// Update Firebase Auth email when admin changes employee email
app.post('/api/update-auth-email', async (req, res) => {
    try {
        const { oldEmail, newEmail } = req.body;
        if (!oldEmail || !newEmail) {
            return res.status(400).json({ error: 'oldEmail and newEmail are required' });
        }
        if (oldEmail.toLowerCase() === newEmail.toLowerCase()) {
            return res.status(200).json({ success: true, message: 'Email unchanged' });
        }
        // Look up user by old email in Firebase Auth
        const userRecord = await admin.auth().getUserByEmail(oldEmail);
        // Update their email
        await admin.auth().updateUser(userRecord.uid, { email: newEmail });
        log(`[AUTH UPDATE] Email changed: ${oldEmail} → ${newEmail} (uid: ${userRecord.uid})`);
        res.status(200).json({ success: true, uid: userRecord.uid });
    } catch (error) {
        // If user not found in Auth, it's not a fatal error — just log it
        if (error.code === 'auth/user-not-found') {
            log(`[AUTH UPDATE] User ${req.body?.oldEmail} not in Firebase Auth — skipping Auth update.`);
            return res.status(200).json({ success: true, message: 'User not in Auth, Firestore-only update' });
        }
        log(`[AUTH UPDATE ERROR] ${error.message}`);
        res.status(500).json({ error: error.message });
    }
});


// Live Log Viewer Endpoint
app.get('/logs', (req, res) => {
    try {
        const lines = fs.readFileSync(logFile, 'utf8').split('\n');
        const last200 = lines.slice(-200).join('\n');
        res.setHeader('Content-Type', 'text/plain');
        res.send(last200);
    } catch (e) {
        res.status(500).send('Could not read log file: ' + e.message);
    }
});

// Debug Endpoint
app.get('/debug-env', async (req, res) => {
    const keys = Object.keys(process.env).filter(k => k.startsWith('VITE_') || k.startsWith('ADMS_'));
    const debug = {};
    keys.forEach(k => {
        const val = process.env[k];
        debug[k] = val ? `...${val.slice(-4)}` : 'MISSING';
    });

    let dbTest = 'PENDING';
    try {
        await setDoc(doc(db, 'devices', 'PROBE_CLOUD'), {
            last_seen: new Date().toISOString(),
            status: 'probe'
        }, { merge: true });
        dbTest = 'SUCCESS';
    } catch (e) {
        dbTest = 'ERROR: ' + e.message;
    }

    res.json({
        version: VERSION,
        port: PORT,
        db_test: dbTest,
        env_keys: debug
    });
});

async function findTodayPunches(deviceUserId) {
    const today = new Date().toISOString().split('T')[0];
    const q = query(
        collection(db, "attendance_logs"),
        where("device_user_id", "==", Number(deviceUserId))
    );
    const snap = await getDocs(q);
    return snap.docs
        .map(d => d.data())
        .filter(data => data.timestamp.startsWith(today))
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}

// Device Handshake
app.get(['/iclock/cdata', '/iclock/cdata.aspx'], async (req, res) => {
    log(`Device Handshake (GET /iclock/cdata): ${JSON.stringify(req.query)}`);
    res.send('GET OPTION FROM: 1\r\nATTLOGStamp=0\r\nUSERDATAStamp=0\r\nOpStamp=0\r\nPhotoStamp=0\r\nErrorDelay=1\r\nDelay=10\r\nTransTimes=00:00;14:05\r\nTransInterval=1\r\nTransFlag=1111111111\r\nRealtime=1\r\nEncrypt=0\r\n');

    const sn = req.query.SN;
    if (sn) {
        // Queue sync commands only once per SYNC_REQUEUE_INTERVAL_MS to avoid infinite loops
        const lastSync = lastSyncQueued.get(sn) || 0;
        if (Date.now() - lastSync > SYNC_REQUEUE_INTERVAL_MS) {
            deviceCommands.set(sn, [
                `C:${Math.floor(Date.now()/1000)}:DATA UPDATE ATTLOG`,
                `C:${Math.floor(Date.now()/1000)+1}:DATA UPDATE USERDATA`
            ]);
            lastSyncQueued.set(sn, Date.now());
            log(`[SYNC] Queued log pull for device ${sn}`);
        }

        // Track device status in MEMORY ONLY — no Firebase writes to avoid quota exhaustion
        lastDeviceUpdate.set(sn, Date.now());
    }
});

// Data Push
app.post(['/iclock/cdata', '/iclock/cdata.aspx'], async (req, res) => {
    const body = req.body;
    log(`[INFO] Received POST to ${req.url}. Query: ${JSON.stringify(req.query)}`);

    if (req.query.table === 'ATTLOG') {
        const lines = body.split('\n');
        let count = 0;

        for (const line of lines) {
            if (!line.trim()) continue;

            try {
                const normalizedLine = line.replace(/\\t/g, '\t');
                let parts = normalizedLine.split('\t');
                if (parts.length < 4) parts = normalizedLine.split(/ +/);

                const cleanParts = parts.map(p => p.trim());
                let deviceUserId = parseInt(cleanParts[0], 10);
                let timestamp = null;
                let status = null;
                let verifyMode = 0;

                const dateRegex = /^\d{4}-\d{2}-\d{2}/;
                let timeIndex = -1;
                for (let i = 0; i < cleanParts.length; i++) {
                    if (dateRegex.test(cleanParts[i])) {
                        timestamp = cleanParts[i];
                        timeIndex = i;
                        if (i + 1 < cleanParts.length && /^\d{2}:\d{2}:\d{2}/.test(cleanParts[i + 1])) {
                            timestamp += ' ' + cleanParts[i + 1];
                            timeIndex = i + 1;
                        }
                        break;
                    }
                }

                if (deviceUserId && timestamp && !isNaN(new Date(timestamp).getTime())) {
                    status = cleanParts[timeIndex + 1];
                    const possibleModeIndices = [timeIndex + 2, cleanParts.length - 1];
                    for (const idx of possibleModeIndices) {
                        if (cleanParts[idx]) {
                            const val = parseInt(cleanParts[idx], 10);
                            if (!isNaN(val) && val > 0) {
                                verifyMode = val;
                                break;
                            }
                        }
                    }

                    log(`[DEBUG] Received User: ${deviceUserId}, Time: ${timestamp}, Mode: ${verifyMode}, Status: ${status}`);

                    const sn = req.query.SN || 'DEVICE';
                    const deviceSnap = await getDoc(doc(db, 'devices', sn));

                    if (!deviceSnap.exists() && sn !== 'DEVICE') {
                        log(`[REJECTED] Unknown device ${sn}.`);
                        continue;
                    }

                    const effectiveBranchId = deviceSnap.exists() ? deviceSnap.data().branch_id : null;

                    const empRef = collection(db, 'employees');
                    const empQuery = query(empRef, where('device_user_id', '==', deviceUserId));
                    const empSnap = await getDocs(empQuery);

                    const matchingEmpDoc = empSnap.docs.find(d => {
                        const data = d.data();
                        if (effectiveBranchId) {
                            return data.branch_id === effectiveBranchId;
                        }
                        return true;
                    });

                    if (!matchingEmpDoc) {
                        log(`[REJECTED] User ${deviceUserId} not found in database for branch ${effectiveBranchId || 'Unassigned'}.`);
                        continue;
                    }
                    const employee = matchingEmpDoc.data();

                    if (verifyMode === 3) {
                        log(`[REJECTED] User ${deviceUserId} attempted Password/PIN punch.`);
                        continue;
                    }

                    // Use PUNCH TIMESTAMP for cooldown — not server time.
                    // This ensures batch uploads (all arriving at once) are correctly processed
                    // based on actual scan time differences, not when the device uploaded them.
                    const punchTimeMs = new Date(timestamp.replace(' ', 'T') + (process.env.ADMS_TIMEZONE_OFFSET || '+05:30')).getTime();
                    const lastPunchTime = lastPunchTimes.get(deviceUserId) || 0;
                    if (Math.abs(punchTimeMs - lastPunchTime) < (COOLDOWN_MINUTES * 60 * 1000)) {
                        log(`[IGNORED] User ${deviceUserId} punch at ${timestamp} is within cooldown of previous punch.`);
                        continue;
                    }
                    lastPunchTimes.set(deviceUserId, punchTimeMs);

                    const offset = process.env.ADMS_TIMEZONE_OFFSET || '+05:30';
                    const [offsetHours, offsetMins] = offset.replace('+', '').split(':').map(Number);
                    const nowLocal = new Date(now + (offsetHours * 3600000) + (offsetMins * 60000));

                    const punchDate = new Date(timestamp.replace(' ', 'T') + offset);
                    const curHour = punchDate.getHours();
                    const curMin = punchDate.getMinutes();
                    const isLunchTime = (curHour === 13) || (curHour === 14 && curMin === 0);

                    const punches = await findTodayPunches(deviceUserId);
                    const existingTypes = punches.map(p => p.punch_type);

                    const finalDate = process.env.ADMS_USE_SERVER_TIME === 'true'
                        ? new Date().toISOString()
                        : new Date(timestamp.replace(' ', 'T') + offset).toISOString();

                    // Check for exact duplicate timestamp
                    if (punches.some(p => p.timestamp === finalDate)) {
                        log(`[IGNORED] User ${deviceUserId} punch at ${finalDate} already exists.`);
                        continue;
                    }

                    const punchCount = existingTypes.length;

                    let punchType = null;
                    if (punchCount === 0) {
                        punchType = 'check_in';
                    } else if (punchCount === 1) {
                        // 2nd punch: Check Out if after 3:00 PM, else Lunch Out
                        if (curHour >= 15) {
                            punchType = 'check_out';
                        } else {
                            punchType = 'lunch_out';
                        }
                    } else if (punchCount === 2) {
                        // 3rd punch: Check Out if after 4:00 PM, else Lunch In
                        if (curHour >= 16) {
                            punchType = 'check_out';
                        } else {
                            punchType = 'lunch_in';
                        }
                    } else {
                        // 4th or more punch is always Check Out
                        punchType = 'check_out';
                    }

                    if (!punchType) {
                        log(`[IGNORED] User ${deviceUserId} already has all relevant punches.`);
                        continue;
                    }

                    await addDoc(collection(db, 'attendance_logs'), {
                        device_user_id: deviceUserId,
                        timestamp: finalDate,
                        punch_type: punchType,
                        verify_mode: verifyMode,
                        branch_id: employee.branch_id,
                        device_sn: sn
                    });

                    log(`[SUCCESS] User ${deviceUserId} punch recorded (${punchType}).`);
                    count++;
                }
            } catch (err) {
                log(`[ERROR] Processing line failed: ${err.message}`);
            }
        }
        res.send(`OK: ${count}`);
    } else if (req.query.table === 'USER') {
        const lines = req.body.split('\n');
        let count = 0;
        for (const line of lines) {
            if (!line.trim()) continue;
            const parts = line.replace(/\\t/g, '\t').split('\t');
            if (parts.length >= 2) {
                const deviceUserId = parseInt(parts[0], 10);
                const name = parts[1].trim();
                const rfid = parts[5] ? parts[5].trim() : null;

                if (deviceUserId && name) {
                    try {
                        const sn = req.query.SN || 'DEVICE';
                        const deviceSnap = await getDoc(doc(db, 'devices', sn));
                        const effectiveBranchId = deviceSnap.exists() ? deviceSnap.data().branch_id : null;

                        const empRef = collection(db, 'employees');
                        let empQuery = query(empRef, where('device_user_id', '==', deviceUserId));
                        if (effectiveBranchId) {
                            empQuery = query(empRef, where('device_user_id', '==', deviceUserId), where('branch_id', '==', effectiveBranchId));
                        }
                        const empSnap = await getDocs(empQuery);

                        const upsertData = {
                            device_user_id: deviceUserId,
                            name: name,
                            branch_id: effectiveBranchId
                        };
                        if (rfid && rfid !== '0') upsertData.rfid = rfid;

                        if (empSnap.empty) {
                            upsertData.fingerprint_count = 1;
                            await addDoc(empRef, upsertData);
                        } else {
                            await updateDoc(empSnap.docs[0].ref, upsertData);
                        }
                        count++;
                    } catch (err) {
                        log(`[ERROR] Sync user ${name} failed: ${err.message}`);
                    }
                }
            }
        }
        res.send(`OK: ${count}`);
    } else {
        res.send('OK');
    }
});

app.get(['/iclock/getrequest', '/iclock/getrequest.aspx'], (req, res) => {
    const sn = req.query.SN;
    if (sn) {
        // Track device status in MEMORY ONLY — no Firebase writes to avoid quota exhaustion
        lastDeviceUpdate.set(sn, Date.now());
        // Do NOT re-queue sync commands here — only queue from the handshake endpoint
    }

    const commands = deviceCommands.get(sn) || [];
    if (commands.length > 0) {
        const cmd = commands.shift();
        log(`Device ${sn} fetched command: ${cmd}`);
        res.send(cmd);
    } else {
        res.send('OK');
    }
});

app.post(['/iclock/devicecmd', '/iclock/devicecmd.aspx'], (req, res) => {
    log(`Device Command Result: ${JSON.stringify(req.query)} ${JSON.stringify(req.body)}`);
    res.send('OK');
});

app.get(['/iclock/registry', '/iclock/registry.aspx'], (req, res) => {
    log(`Device Registry Request: ${JSON.stringify(req.query)}`);
    res.send(`RegistryCode=RegistryCode`);
});

app.post(['/iclock/registry', '/iclock/registry.aspx'], (req, res) => {
    log(`Device Registry Post: ${JSON.stringify(req.query)}`);
    res.send(`RegistryCode=RegistryCode`);
});

app.use(express.static(path.join(__dirname, '../../dist')));
app.get(/.*/, (req, res) => {
    if (req.path.startsWith('/iclock')) return res.status(404).send('Not Found');
    res.sendFile(path.join(__dirname, '../../dist/index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
    log(`ADMS Push Server ${VERSION} (Firebase) running on port ${PORT}`);
});
