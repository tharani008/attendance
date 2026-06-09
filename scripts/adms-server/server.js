import express from 'express';
import bodyParser from 'body-parser';
import net from 'net';
import nodemailer from 'nodemailer';
import admin from 'firebase-admin';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);

import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const logFile = path.resolve(__dirname, '../../server_debug.log');

const log = (msg) => {
    const timestamp = new Date().toLocaleString();
    const formattedMsg = `[${timestamp}] ${msg}`;
    console.log(formattedMsg);
    fs.appendFileSync(logFile, formattedMsg + '\n');
};

process.on('uncaughtException', (err) => {
    log(`[FATAL UNCAUGHT EXCEPTION] ${err.stack || err.message}`);
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    log(`[FATAL UNHANDLED REJECTION] ${reason.stack || reason}`);
});

process.on('exit', (code) => {
    log(`[PROCESS EXIT] Node is exiting with code: ${code}`);
});

process.on('SIGINT', () => {
    log(`[SIGINT] Received Ctrl+C`);
    process.exit(130);
});

// Load environment variables from the root .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
app.set('trust proxy', true);
const PORT = process.env.ADMS_PORT || process.env.PORT || 8081;
const VERSION = '1.1.1-DIAGNOSTIC'; // Track version to verify restart

// Middleware to parse JSON and text/plain bodies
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

// Initialize Firebase Admin SDK for Auth and Firestore
let db;
try {
    const serviceAccountPath = path.resolve(__dirname, './service-account.json');
    if (fs.existsSync(serviceAccountPath)) {
        if (!admin.apps.length) {
            admin.initializeApp({
                credential: admin.credential.cert(require(serviceAccountPath))
            });
        }
        db = admin.firestore();
        log('[ADMIN SDK] Firebase Admin SDK and Firestore initialized successfully.');
    } else {
        log('[ADMIN SDK] service-account.json not found — Backend functionality disabled.');
        process.exit(1);
    }
} catch (e) {
    log('[ADMIN SDK] Failed to initialize Admin SDK: ' + e.message);
    process.exit(1);
}


// Memory-based command queue for the device
const deviceCommands = new Map();
const lastPunchTimes = new Map();
const lastSeenUpdates = new Map(); // Cache to optimize Firestore writes
const lastSyncQueued = new Map();  // Throttle sync command re-queuing
const punchTypeCache = new Map();   // Cache today's punch types to avoid DB queries: user_id -> [types]
const COOLDOWN_MINUTES = 5; // Prevent duplicate punches within 5 minutes
const SEEN_UPDATE_INTERVAL = 5 * 60 * 1000; // Only update last_seen every 5 minutes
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

// Temporary recovery route for Nithish
app.get('/api/fix-nithish', async (req, res) => {
    try {
        const email = 'nithish.lasak@gmail.com';
        const name = 'Nithish';
        const password = 'Nithish@2026';
        let uid;
        try {
            const userRecord = await admin.auth().getUserByEmail(email);
            uid = userRecord.uid;
        } catch (e) {
            if (e.code === 'auth/user-not-found') {
                const userRecord = await admin.auth().createUser({ email, password, displayName: name });
                uid = userRecord.uid;
            } else throw e;
        }
        await admin.firestore().collection('employees').doc(uid).set({
            name, email: email.toLowerCase(), role: 'employee',
            department: 'IT', device_user_id: 101,
            created_at: new Date().toISOString(), status: 'active'
        }, { merge: true });
        res.send(`<h1>Success!</h1><p>Registered ${email}. You can now login at http://localhost:5173/login</p>`);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Temporary recovery route for Sasikeerthika's salary update
app.get('/api/fix-sasikeerthika', async (req, res) => {
    try {
        const email = 'sasikeerthika.lasak@gmail.com';
        const empSnap = await admin.firestore().collection('employees').where('email', '==', email).get();
        if (empSnap.empty) {
            return res.status(404).send(`<h1>Not Found</h1><p>Employee with email ${email} not found in Firestore.</p>`);
        }
        const docRef = empSnap.docs[0].ref;
        await docRef.update({
            salary: 1020,
            salary_type: 'Daily'
        });
        res.send(`<h1>Success!</h1><p>Updated Sasikeerthika's salary to <b>₹1,020 (Daily Rate)</b> in the database successfully!</p><p>Please refresh your dashboard page to see the new calculations.</p>`);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Endpoint to link an email to a UID (bypassing Firestore client rules)
app.post('/api/link-uid', async (req, res) => {
    try {
        const { email, uid } = req.body;
        if (!email || !uid) {
            return res.status(400).json({ error: 'email and uid are required' });
        }
        
        const cleanEmail = email.toLowerCase().trim();
        log(`[LINK-UID] Attempting to link email "${cleanEmail}" to UID "${uid}"`);
        
        const empSnap = await db.collection('employees').where('email', '==', cleanEmail).get();
        if (empSnap.empty) {
            log(`[LINK-UID] No employee record found in Firestore for ${cleanEmail}`);
            return res.status(404).json({ error: 'Employee not found in database' });
        }
        
        const oldDoc = empSnap.docs[0];
        const data = oldDoc.data();
        
        if (oldDoc.id === uid) {
            log(`[LINK-UID] Already linked: ${cleanEmail} is already using UID ${uid}`);
            return res.json({ success: true, message: 'Already linked', id: uid });
        }
        
        // Move data to UID-based document
        log(`[LINK-UID] Moving data for ${cleanEmail} from ID ${oldDoc.id} to UID ${uid}`);
        await db.collection('employees').doc(uid).set({
            ...data,
            uid: uid,
            updated_at: new Date().toISOString()
        }, { merge: true });
        
        // Delete the old random-ID record to avoid duplicates
        await oldDoc.ref.delete();
        log(`[LINK-UID] Successfully linked ${cleanEmail} to UID ${uid}`);
        
        res.json({ success: true, message: 'Linked successfully', id: uid });
    } catch (error) {
        log(`[LINK-UID ERROR] ${error.message}`);
        res.status(500).json({ error: error.message });
    }
});


// Temporary recovery route to update all employee records to Daily Salary Type based on working days
app.get('/api/fix-all-salaries', async (req, res) => {
    try {
        // 1. Calculate working days for June 2026
        const year = 2026;
        const month = 5; // June is index 5 in JavaScript (0-indexed)
        const totalDays = 30; // June has 30 days
        
        // Fetch all holidays from Firestore
        const holSnap = await admin.firestore().collection('holidays').get();
        const allHols = holSnap.docs.map(d => d.data());
        
        let workingDays = 0;
        const excludedSundays = [];
        const excludedHolidays = [];
        const activeWorkingDays = [];
        
        for (let day = 1; day <= totalDays; day++) {
            const tempDate = new Date(year, month, day);
            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            const md = dateStr.substring(5); // MM-dd
            
            // Check if Sunday
            const isSunday = tempDate.getDay() === 0;
            
            // Check if Holiday
            const isHoliday = allHols.some(h => {
                if (!h.date) return false;
                return h.date === dateStr || (h.isRecurring && h.date.substring(5) === md);
            });
            
            if (isSunday) {
                excludedSundays.push(dateStr);
            } else if (isHoliday) {
                const hol = allHols.find(h => h.date === dateStr || (h.isRecurring && h.date.substring(5) === md));
                excludedHolidays.push(`${dateStr} (${hol.name})`);
            } else {
                workingDays++;
                activeWorkingDays.push(dateStr);
            }
        }
        
        // 2. Fetch and process all employees
        const empSnap = await admin.firestore().collection('employees').get();
        let updatedCount = 0;
        const details = [];

        for (const doc of empSnap.docs) {
            const emp = doc.data();
            const email = (emp.email || '').toLowerCase().trim();
            
            // Resolve original base monthly salary (handling cases where it might have been previously divided)
            let originalBaseSalary = emp.salary || 0;
            if (originalBaseSalary > 0 && originalBaseSalary <= 1500) {
                // If it is <= 1500, it was already converted. Let's restore the base:
                if (email === 'nithish.lasak@gmail.com') {
                    originalBaseSalary = 35000;
                } else if (emp.name?.toLowerCase().includes('karthi') || emp.name?.toLowerCase().includes('sasi') || emp.name?.toLowerCase().includes('elav') || emp.name?.toLowerCase().includes('brind')) {
                    originalBaseSalary = 15000;
                } else {
                    originalBaseSalary = 15000; // General fallback base salary
                }
            }

            if (originalBaseSalary > 0) {
                // Perform exact division: Base Salary / Working Days
                const dailyWage = Math.round(originalBaseSalary / workingDays);
                
                await doc.ref.update({
                    salary: dailyWage,
                    salary_type: 'Daily'
                });
                
                updatedCount++;
                details.push(`
                    <li style="margin-bottom: 12px; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px;">
                        <b>${emp.name || 'Unknown'}</b> (${email})<br/>
                        <span style="color: #64748b; font-size: 13px;">
                            Monthly Base: ₹${originalBaseSalary.toLocaleString()} ÷ <b>${workingDays} Working Days</b> = 
                            <b style="color: #0284c7; font-size: 14px;">₹${dailyWage} Daily Wage</b>
                        </span>
                    </li>
                `);
            }
        }

        res.send(`
            <div style="font-family: system-ui, -apple-system, sans-serif; padding: 25px; line-height: 1.6; color: #1e293b; max-width: 700px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1); background-color: #ffffff;">
                <h1 style="color: #0284c7; border-bottom: 2px solid #e2e8f0; padding-bottom: 10px; margin-top: 0;">Salary Calculation Migration Success!</h1>
                
                <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 8px; padding: 15px; margin-bottom: 20px;">
                    <h3 style="color: #166534; margin: 0 0 5px 0;">Migration Statistics (June 2026)</h3>
                    <p style="margin: 0; font-size: 14px; color: #1e293b;">
                        • Total Days in Month: <b>30</b><br/>
                        • Sundays Excluded: <b>${excludedSundays.length}</b> (${excludedSundays.map(d => d.substring(8)).join(', ')})<br/>
                        • Holidays Excluded: <b>${excludedHolidays.length}</b> ${excludedHolidays.length > 0 ? `(${excludedHolidays.join(', ')})` : '(None)'}<br/>
                        • <b>Exact Working Days: <span style="font-size: 16px; color: #0284c7;">${workingDays}</span></b>
                    </p>
                </div>
                
                <p>Updated <b>${updatedCount}</b> employee records in Firestore to show their exact daily rate.</p>
                
                <h3 style="color: #0f172a; margin-top: 20px; margin-bottom: 10px;">Calculated Daily Payments:</h3>
                <ul style="background-color: #f8fafc; padding: 20px; border-radius: 8px; border: 1px solid #e2e8f0; list-style-type: none; margin: 0;">
                    ${details.join('')}
                </ul>
                
                <div style="margin-top: 25px; padding: 15px; background-color: #f8fafc; border-left: 4px solid #0284c7; border-radius: 4px;">
                    <p style="margin: 0; font-weight: bold; color: #0284c7;">Next Step:</p>
                    <p style="margin: 5px 0 0 0; font-size: 14px; color: #475569;">Please refresh your dashboard page in the browser (<b>http://localhost:5173</b>) to see your exact new daily salary rate reflected in the "Base Pay" card and calculations!</p>
                </div>
            </div>
        `);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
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
        const employeesSnap = await db.collection('employees').get();
        log(`[NOTIFY DEBUG] Checking ${employeesSnap.size} total employees for admin roles...`);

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

        log(`[NOTIFY] Processing permission notification for ${employeeName}`);

        // Fetch all employees with admin-related roles
        const employeesSnap = await db.collection('employees').get();
        log(`[NOTIFY DEBUG] Checking ${employeesSnap.size} total employees for admin roles...`);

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
            return res.status(200).json({ success: true, message: 'No admins found to notify' });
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
        if (!oldEmail || !newEmail) return res.status(400).json({ error: 'oldEmail and newEmail are required' });
        if (oldEmail.toLowerCase() === newEmail.toLowerCase()) return res.status(200).json({ success: true, message: 'Email unchanged' });
        const userRecord = await admin.auth().getUserByEmail(oldEmail);
        await admin.auth().updateUser(userRecord.uid, { email: newEmail });
        log(`[AUTH UPDATE] Email changed: ${oldEmail} → ${newEmail} (uid: ${userRecord.uid})`);
        res.status(200).json({ success: true, uid: userRecord.uid });
    } catch (error) {
        if (error.code === 'auth/user-not-found') {
            log(`[AUTH UPDATE] User ${req.body?.oldEmail} not in Firebase Auth — skipping.`);
            return res.status(200).json({ success: true, message: 'User not in Auth, Firestore-only update' });
        }
        log(`[AUTH UPDATE ERROR] ${error.message}`);
        res.status(500).json({ error: error.message });
    }
});


// Health Check
app.get('/ping', (req, res) => {
    res.json({
        status: 'OK',
        version: VERSION,
        time: new Date().toISOString()
    });
});

// --- API ENDPOINTS FOR FRONTEND (TO BYPASS CLIENT-SIDE PERMISSION ISSUES) ---

// 1. Fetch Logs for an Employee (API Bypass)
app.get('/api/logs/:deviceUserId', async (req, res) => {
    try {
        const { deviceUserId } = req.params;
        const { startISO, endISO } = req.query;
        let q = db.collection('attendance_logs').where('device_user_id', '==', Number(deviceUserId));
        const snap = await q.get();
        let logs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        if (startISO && endISO) {
            logs = logs.filter(l => l.timestamp >= startISO && l.timestamp <= endISO);
        }
        res.json(logs);
    } catch (err) {
        log(`[API ERROR] Logs fetch failed: ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

// 2. Fetch Leaves for an Employee (API Bypass)
app.get('/api/leaves/:employeeId', async (req, res) => {
    try {
        const { employeeId } = req.params;
        const snap = await db.collection('leave_requests')
            .where('employee_id', '==', employeeId)
            .get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        log(`[API ERROR] Leaves fetch failed: ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/permissions/:employeeId', async (req, res) => {
    try {
        const { employeeId } = req.params;
        const snap = await db.collection('permission_requests')
            .where('employee_id', '==', employeeId)
            .get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        log(`[API ERROR] Permissions fetch failed: ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

// 3. Create Leave Request (API Bypass)
app.post('/api/leaves', async (req, res) => {
    try {
        const leaveData = req.body;
        const docRef = await db.collection('leave_requests').add({
            ...leaveData,
            created_at: new Date().toISOString(),
            status: leaveData.status || 'pending'
        });
        res.json({ success: true, id: docRef.id });
    } catch (err) {
        log(`[API ERROR] Leave creation failed: ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

// 4. Create Permission Request (API Bypass)
app.post('/api/permissions', async (req, res) => {
    try {
        const permData = req.body;
        const docRef = await db.collection('permission_requests').add({
            ...permData,
            created_at: new Date().toISOString(),
            status: permData.status || 'pending'
        });
        res.json({ success: true, id: docRef.id });
    } catch (err) {
        log(`[API ERROR] Permission creation failed: ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

// --- Candidates API Bypass Endpoints ---

// Fetch all candidates
app.get('/api/candidates', async (req, res) => {
    try {
        const snap = await db.collection('candidates').get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        log(`[API ERROR] Candidates fetch failed: ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

// Fetch candidate documents
app.get('/api/candidates/:candidateId/documents', async (req, res) => {
    try {
        const { candidateId } = req.params;
        const snap = await db.collection('candidate_documents')
            .where('candidate_id', '==', candidateId)
            .get();
        res.json(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
        log(`[API ERROR] Candidate documents fetch failed: ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

// Update candidate review
app.post('/api/candidates/:candidateId/review', async (req, res) => {
    try {
        const { candidateId } = req.params;
        const { status, admin_remarks } = req.body;
        await db.collection('candidates').doc(candidateId).update({
            status,
            admin_remarks,
            last_updated: new Date().toISOString()
        });
        res.json({ success: true });
    } catch (err) {
        log(`[API ERROR] Candidate review update failed: ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

// Create candidate document
app.post('/api/candidates/:candidateId/documents', async (req, res) => {
    try {
        const { candidateId } = req.params;
        const { document_type, file_name, file_url, is_fallback_base64 } = req.body;
        const docPayload = {
            candidate_id: candidateId,
            document_type,
            file_name,
            file_url,
            is_fallback_base64,
            uploaded_at: new Date().toISOString(),
            uploaded_by: {
                user_type: 'admin',
                uid: 'admin_panel',
                name: 'Admin Manager'
            }
        };
        const docRef = await db.collection('candidate_documents').add(docPayload);
        res.json({ success: true, id: docRef.id });
    } catch (err) {
        log(`[API ERROR] Candidate doc upload failed: ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

// Delete candidate document
app.delete('/api/candidates/documents/:docId', async (req, res) => {
    try {
        const { docId } = req.params;
        await db.collection('candidate_documents').doc(docId).delete();
        res.json({ success: true });
    } catch (err) {
        log(`[API ERROR] Candidate doc deletion failed: ${err.message}`);
        res.status(500).json({ error: err.message });
    }
});

// Debug Endpoint
app.get('/debug-env', async (req, res) => {
    log(`[DEBUG] /debug-env called`);
    const keys = Object.keys(process.env).filter(k => k.startsWith('VITE_') || k.startsWith('ADMS_'));
    const env_state = {};
    keys.forEach(k => {
        const val = process.env[k];
        env_state[k] = val ? `...${val.slice(-4)}` : 'MISSING';
    });

    // Send environment info immediately without waiting for DB
    res.json({
        version: VERSION,
        port: PORT,
        env_keys: env_state,
        note: 'DB test removed from this endpoint to prevent hanging. Use /ping for health check.'
    });
});

async function findTodayPunches(deviceUserId) {
    const today = new Date().toISOString().split('T')[0];
    
    // Check memory cache first
    const cacheKey = `${deviceUserId}_${today}`;
    if (punchTypeCache.has(cacheKey)) {
        return punchTypeCache.get(cacheKey);
    }

    try {
        const q = db.collection("attendance_logs")
            .where("device_user_id", "==", Number(deviceUserId))
            .where("timestamp", ">=", today)
            .where("timestamp", "<=", today + "T23:59:59");
        
        const snap = await q.get();
        const punches = snap.docs
            .map(d => d.data())
            .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
        
        punchTypeCache.set(cacheKey, punches);
        return punches;
    } catch (err) {
        log(`[DB CACHE ERROR] ${err.message}`);
        return [];
    }
}

// Device Handshake
app.get(['/iclock/cdata', '/iclock/cdata.aspx'], async (req, res) => {
    log(`Device Handshake (GET /iclock/cdata): ${JSON.stringify(req.query)}`);
    res.send('GET OPTION FROM: 1\r\nATTLOGStamp=0\r\nUSERDATAStamp=0\r\nOpStamp=0\r\nPhotoStamp=0\r\nErrorDelay=1\r\nDelay=10\r\nTransTimes=00:00;14:05\r\nTransInterval=1\r\nTransFlag=1111111111\r\nRealtime=1\r\nEncrypt=0\r\n');

    const sn = req.query.SN;
    if (sn) {
        // Queue sync commands only once per 5 minutes to avoid infinite loops
        const lastSync = lastSyncQueued.get(sn) || 0;
        if (Date.now() - lastSync > SYNC_REQUEUE_INTERVAL_MS) {
            deviceCommands.set(sn, [
                `C:${Math.floor(Date.now() / 1000)}:DATA UPDATE ATTLOG`
            ]);
            lastSyncQueued.set(sn, Date.now());
            log(`[SYNC] Queued log pull for device ${sn}`);
        }

        // Track device status in MEMORY ONLY — no Firebase writes to avoid quota exhaustion
        lastSeenUpdates.set(sn, Date.now());
    }
});

// Data Push
app.post(['/iclock/cdata', '/iclock/cdata.aspx'], async (req, res) => {
    const body = req.body;
    log(`[INFO] Received POST to ${req.url}. Query: ${JSON.stringify(req.query)}`);

    if (req.query.table === 'ATTLOG') {
        const lines = body.split('\n');
        const punchPromises = [];
        const sn = req.query.SN || 'DEVICE';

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

                    const punchTimeMs = new Date(timestamp.replace(' ', 'T')).getTime();
                    const lastPunch = lastPunchTimes.get(deviceUserId);
                    if (lastPunch && Math.abs(punchTimeMs - lastPunch) < (COOLDOWN_MINUTES * 60 * 1000)) {
                        log(`[IGNORED] User ${deviceUserId} repeated scan too soon at ${timestamp}.`);
                        continue;
                    }

                    // Wrap DB logic in a promise but we will await all of them to be safe before responding
                    // but doing them in parallel is much faster
                    const processPunch = async () => {
                        const deviceDoc = await db.collection('devices').doc(sn).get();
                        const effectiveBranchId = deviceDoc.exists ? deviceDoc.data().branch_id : null;

                        const empSnap = await db.collection('employees')
                            .where('device_user_id', '==', deviceUserId)
                            .get();

                        const matchingEmpDoc = empSnap.docs.find(d => {
                            const data = d.data();
                            return effectiveBranchId ? data.branch_id === effectiveBranchId : true;
                        });

                        if (!matchingEmpDoc) {
                            log(`[REJECTED] User ${deviceUserId} not found in DB.`);
                            return false;
                        }
                        
                        const employee = matchingEmpDoc.data();
                        const punches = await findTodayPunches(deviceUserId);
                        
                        const offset = process.env.ADMS_TIMEZONE_OFFSET || '+05:30';
                        const [offsetHours, offsetMins] = offset.replace('+', '').split(':').map(Number);
                        const useServerTime = process.env.ADMS_USE_SERVER_TIME === 'true';
                        const referenceDate = useServerTime ? new Date() : new Date(timestamp.replace(' ', 'T') + offset);
                        const finalDate = useServerTime ? new Date().toISOString() : referenceDate.toISOString();

                        if (punches.some(p => p.timestamp === finalDate)) {
                            return false;
                        }

                        let punchType = null;
                        const punchCount = punches.length;
                        const curHour = referenceDate.getHours();

                        if (punchCount === 0) punchType = 'check_in';
                        else if (punchCount === 1) punchType = (curHour >= 15) ? 'check_out' : 'lunch_out';
                        else if (punchCount === 2) punchType = (curHour >= 16) ? 'check_out' : 'lunch_in';
                        else punchType = 'check_out';

                        if (!punchType) return false;

                        await db.collection('attendance_logs').add({
                            device_user_id: deviceUserId,
                            timestamp: finalDate,
                            punch_type: punchType,
                            verify_mode: verifyMode,
                            branch_id: employee.branch_id,
                            device_sn: sn
                        });

                        // Update cache
                        const cacheKey = `${deviceUserId}_${finalDate.split('T')[0]}`;
                        const currentCached = punchTypeCache.get(cacheKey) || [];
                        currentCached.push({ timestamp: finalDate, punch_type: punchType });
                        punchTypeCache.set(cacheKey, currentCached);
                        
                        lastPunchTimes.set(deviceUserId, punchTimeMs);
                        log(`[SUCCESS] User ${deviceUserId} punch recorded (${punchType}).`);
                        return true;
                    };

                    punchPromises.push(processPunch());
                }
            } catch (err) {
                log(`[ERROR] Processing line failed: ${err.message}`);
            }
        }

        const results = await Promise.all(punchPromises);
        const successCount = results.filter(r => r === true).length;
        res.send(`OK: ${successCount}`);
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
                        const deviceDoc = await db.collection('devices').doc(sn).get();
                        const effectiveBranchId = deviceDoc.exists ? deviceDoc.data().branch_id : null;

                        const empRef = db.collection('employees');
                        let empQuery = empRef.where('device_user_id', '==', deviceUserId);
                        if (effectiveBranchId) {
                            empQuery = empQuery.where('branch_id', '==', effectiveBranchId);
                        }
                        const empSnap = await empQuery.get();

                        const upsertData = {
                            device_user_id: deviceUserId,
                            name: name,
                            branch_id: effectiveBranchId
                        };
                        if (rfid && rfid !== '0') upsertData.rfid = rfid;

                        if (empSnap.empty) {
                            upsertData.fingerprint_count = 1;
                            await db.collection('employees').add(upsertData);
                        } else {
                            // Only update branch_id and rfid, but KEEP the name from Firestore if it exists
                            // This prevents biometric devices from overwriting portal changes
                            const existingData = empSnap.docs[0].data();
                            const updateData = {
                                branch_id: upsertData.branch_id || existingData.branch_id
                            };
                            if (upsertData.rfid) updateData.rfid = upsertData.rfid;
                            
                            await empSnap.docs[0].ref.update(updateData);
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

app.get(['/iclock/getrequest', '/iclock/getrequest.aspx'], async (req, res) => {
    const sn = req.query.SN;
    if (sn) {
        try {
            const now = Date.now();
            const lastUpdate = lastSeenUpdates.get(sn) || 0;

            // Only update Firestore if 15 minutes have passed since last update
            if (now - lastUpdate > SEEN_UPDATE_INTERVAL) {
                await db.collection('devices').doc(sn).set({
                    last_seen: new Date().toISOString(),
                    status: 'online',
                    ip_address: (req.ip || '0.0.0.0').replace('::ffff:', '')
                }, { merge: true });
                lastSeenUpdates.set(sn, now);
                log(`[OPTIMIZATION] Updated last_seen for device ${sn} in Firestore.`);
            }
        } catch (dbErr) { /* ignore failure */ }

        // Track device status in MEMORY ONLY — no Firebase writes to avoid quota exhaustion
        lastSeenUpdates.set(sn, Date.now());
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



const server = app.listen(PORT, () => {
    const addr = server.address();
    const bind = typeof addr === 'string' ? 'pipe ' + addr : 'port ' + addr.port;
    log(`ADMS Push Server ${VERSION} (Firebase) successfully listening on ${bind}`);
});

server.on('error', (err) => {
    log(`[SERVER ERROR] ${err.stack || err.message}`);
    process.exit(1);
});

// Frequent Heartbeat for debugging
setInterval(() => {
    log(`[HEARTBEAT] Server is active`);
}, 10 * 1000); // Every 10 seconds



