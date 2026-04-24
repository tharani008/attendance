import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../src/lib/firebase.js';
import dotenv from 'dotenv';
dotenv.config();

async function checkLogs() {
    console.log("Checking logs for Feb 10, 2026...");
    const start = "2026-02-10T00:00:00.000Z";
    const end = "2026-02-10T23:59:59.999Z";

    try {
        const q = query(
            collection(db, 'attendance_logs'),
            where('timestamp', '>=', start),
            where('timestamp', '<=', end),
            orderBy('timestamp', 'asc')
        );
        const snap = await getDocs(q);
        console.log(`Found ${snap.size} logs in range ${start} to ${end}`);

        if (snap.size === 0) {
            console.log("No logs found in that specific UTC range. Checking for any logs on that date string...");
            const allSnap = await getDocs(collection(db, 'attendance_logs'));
            const matches = allSnap.docs.filter(d => d.data().timestamp && d.data().timestamp.includes('2026-02-10'));
            console.log(`Total logs in DB: ${allSnap.size}`);
            console.log(`Logs containing '2026-02-10' in timestamp string: ${matches.length}`);
            if (matches.length > 0) {
                console.log("Sample match:", matches[0].data());
            } else {
                // Check Feb 19 for comparison
                const feb19 = allSnap.docs.filter(d => d.data().timestamp && d.data().timestamp.includes('2026-02-19'));
                console.log(`Logs containing '2026-02-19' in timestamp string: ${feb19.length}`);
                if (feb19.length > 0) {
                    console.log("Sample Feb 19 match:", feb19[0].data());
                }
            }
        } else {
            snap.forEach(doc => console.log(doc.id, doc.data()));
        }
    } catch (err) {
        console.error("Error:", err);
    }
    process.exit(0);
}

checkLogs();
