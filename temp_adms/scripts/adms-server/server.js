const express = require('express');
const bodyParser = require('body-parser');
const { createClient } = require('@supabase/supabase-js');
const dotenv = require('dotenv');
const path = require('path');

// Load environment variables from the root .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const app = express();
const PORT = process.env.ADMS_PORT || 8081;

// Middleware to parse text/plain bodies (ADMS sends data as text)
app.use(bodyParser.text({ type: '*/*' }));

// Supabase Setup
const SUPABASE_URL = process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.VITE_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('Missing Supabase credentials in .env');
    process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// Device Handshake Endpoint (iclock/cdata)
// The device sends a GET request here to check connectivity and configurations.
app.get('/iclock/cdata', (req, res) => {
    console.log('Device Handshake (GET /iclock/cdata):', req.query);
    // Standard response to acknowledge connection
    res.send('GET OPTION FROM: 1\nATTLOGStamp=1\nOpStamp=1\nPhotoStamp=1\nErrorDelay=1\nDelay=10\nTransTimes=00:00;14:05\nTransInterval=1\nTransFlag=1111111111\nRealtime=1\nEncrypt=0\n');
});

// Data Push Endpoint (iclock/cdata)
// The device POSTs attendance logs here.
app.post('/iclock/cdata', async (req, res) => {
    console.log('Received Data Push (POST /iclock/cdata)');
    const body = req.body;

    // Check if it's an attendance log push
    if (req.query.table === 'ATTLOG') {
        const lines = body.split('\n');
        let count = 0;

        for (const line of lines) {
            if (!line.trim()) continue;

            // Format usually: ID\tPin\tVerified\tTime\tStatus\tWorkCode
            // Example: 1	1001	1	2023-10-27 09:00:00	0	0
            const parts = line.split('\t');
            if (parts.length >= 4) {
                const deviceUserId = parseInt(parts[0], 10);
                const timestamp = parts[3];
                const status = parts[4]; // 0=Check-In, 1=Check-Out (varies by device)

                // Map status to punch_type
                // 0: Check-In, 1: Check-Out, 4: Overtime-In, 5: Overtime-Out
                let punchType = 'check_in';
                if (status === '1' || status === '5') punchType = 'check_out';

                try {
                    const { error } = await supabase
                        .from('attendance_logs')
                        .insert({
                            device_user_id: deviceUserId,
                            timestamp: new Date(timestamp).toISOString(),
                            punch_type: punchType
                        })
                        .maybeSingle(); // Use maybeSingle to avoid error on duplicate if RLS/constraints allow

                    if (error) {
                        // Ignore duplicate key error
                        if (error.code !== '23505') {
                            console.error(`Failed to insert log: ${line}`, error.message);
                        }
                    } else {
                        count++;
                        console.log(`Synced: User ${deviceUserId} at ${timestamp} (${punchType})`);
                    }
                } catch (err) {
                    console.error('Error processing line:', line, err);
                }
            }
        }
        res.send(`OK: ${count}`); // Acknowledge receipt
    } else {
        // Handle other data types or heartbeat
        console.log('Received non-attendance data:', body);
        res.send('OK');
    }
});

// Device Registration / Config endpoints (often requested)
app.get('/iclock/registry', (req, res) => {
    console.log('Device Registry Request:', req.query);
    res.send(`RegistryCode=RegistryCode`);
});

app.post('/iclock/registry', (req, res) => {
    console.log('Device Registry Post:', req.query);
    res.send(`RegistryCode=RegistryCode`);
});


app.listen(PORT, '0.0.0.0', () => {
    console.log(`ADMS Push Server running on port ${PORT}`);
    console.log(`Configure device Server Address to your PC's IP (e.g., 192.168.1.x)`);
});
