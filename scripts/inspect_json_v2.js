import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function inspect(filename) {
    console.log(`--- Inspecting ${filename} ---`);
    try {
        let buffer = fs.readFileSync(resolve(__dirname, '..', filename));

        // Strip UTF-8 BOM if present
        if (buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
            buffer = buffer.slice(3);
        }

        // Try UTF-8 first
        let content = buffer.toString('utf8');
        let data;
        try {
            data = JSON.parse(content);
        } catch (e) {
            console.log('UTF-8 parse failed, trying UTF-16...');
            content = buffer.toString('utf16le');
            data = JSON.parse(content);
        }

        console.log('Tables found:', Object.keys(data));
        if (data.employees && data.employees.length > 0) {
            console.log('Employee fields:', Object.keys(data.employees[0]));
            // Look for admin
            const admin = data.employees.find(e => e.email && e.email.includes('admin'));
            if (admin) {
                console.log('Found admin employee:', JSON.stringify(admin, null, 2));
            } else {
                console.log('No admin employee found in this file.');
                console.log('First employee sample:', JSON.stringify(data.employees[0], null, 2));
            }
        }
    } catch (err) {
        console.error(`Error inspecting ${filename}:`, err.message);
    }
}

inspect('full_db_dump.json');
inspect('db_dump.json');
inspect('holidays_output.json');
inspect('all_devices.json');
