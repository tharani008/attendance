import express from 'express';
import bodyParser from 'body-parser';
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, getDoc, getDocs, query, where, setDoc, addDoc } from 'firebase/firestore';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const logFile = path.resolve(__dirname, '../../server_debug.log');
const log = (msg) => { fs.appendFileSync(logFile, `[${new Date().toISOString()}] ${msg}\n`); console.log(msg); };

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
const app = express();
app.set('trust proxy', true);
app.use(bodyParser.text({ type: '*/*' }));

const fb = initializeApp({
    apiKey: process.env.VITE_FIREBASE_API_KEY,
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN,
    projectId: process.env.VITE_FIREBASE_PROJECT_ID,
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET,
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
    appId: process.env.VITE_FIREBASE_APP_ID,
});
const db = getFirestore(fb);
const cmds = new Map();

app.get(['/iclock/cdata', '/iclock/cdata.aspx'], (req, res) => {
    res.send('GET OPTION FROM: 1\r\nATTLOGStamp=0\r\nUSERDATAStamp=0\r\nDelay=10\r\nRealtime=1\r\n');
    const sn = req.query.SN;
    if (sn) {
        log(`Handshake SN=${sn}`);
        cmds.set(sn, [`C:1:DATA UPDATE ATTLOG`, `C:2:DATA UPDATE USERDATA`]);
        setDoc(doc(db, 'devices', sn), { sn, last_seen: new Date().toISOString(), status: 'online', ip_address: (req.ip || '').replace('::ffff:', '') }, { merge: true });
    }
});

app.get(['/iclock/getrequest', '/iclock/getrequest.aspx'], (req, res) => {
    const sn = req.query.SN;
    if (!sn) return res.send('OK');
    let q = cmds.get(sn) || [];
    if (q.length === 0) { q = [`C:101:DATA UPDATE ATTLOG`, `C:102:INFO`]; cmds.set(sn, q); }
    const c = q.shift();
    log(`Device ${sn} fetched: ${c}`);
    res.send(c);
});

app.post(['/iclock/cdata', '/iclock/cdata.aspx'], async (req, res) => {
    if (req.query.table === 'ATTLOG') {
        let n = 0;
        for (const l of req.body.split('\n')) {
            if (!l.trim()) continue;
            try {
                const p = l.replace(/\\t/g, '\t').split('\t').map(x => x.trim());
                if (p.length < 2) continue;
                const id = parseInt(p[Part[0]], 10);
                const time = p[1];
                const sn = req.query.SN || 'DEV';
                const ds = await getDoc(doc(db, 'devices', sn));
                const bid = ds.exists() ? ds.data().branch_id : null;
                const es = await getDocs(query(collection(db, 'employees'), where('device_user_id', '==', id), where('branch_id', '==', bid)));
                if (es.empty) { log(`Reject ${id} (no branch)`); continue; }
                const ts = new Date(time.replace(' ', 'T') + "+05:30").toISOString();
                const pr = await getDocs(query(collection(db, "attendance_logs"), where("device_user_id", "==", id), where("timestamp", "==", ts)));
                if (!pr.empty) continue;
                await addDoc(collection(db, 'attendance_logs'), { device_user_id: id, timestamp: ts, punch_type: 'check_in', branch_id: bid, device_sn: sn });
                log(`Saved ${id} @ ${ts}`);
                n++;
            } catch (e) { log(`Err: ${e.message}`); }
        }
        res.send(`OK: ${n}`);
    } else res.send('OK');
});

app.use(express.static(path.join(__dirname, '../../dist')));
app.get(/.*/, (req, res) => { if (!req.path.startsWith('/iclock')) res.sendFile(path.join(__dirname, '../../dist/index.html')); });

app.listen(8081, '0.0.0.0', () => log('ADMS v1.4 ON 8081'));
