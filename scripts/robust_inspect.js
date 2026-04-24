import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function robustParse(filename) {
    console.log(`\n--- Inspecting ${filename} ---`);
    try {
        const buffer = fs.readFileSync(resolve(__dirname, '..', filename));
        let content;

        // Try UTF-16LE
        try {
            content = buffer.toString('utf16le');
            if (content.startsWith('\uFEFF')) content = content.slice(1);
            const data = JSON.parse(content);
            console.log('Detected encoding: UTF-16LE');
            printInfo(data);
            return;
        } catch (e) { }

        // Try UTF-8
        try {
            content = buffer.toString('utf8');
            if (content.startsWith('\uFEFF')) content = content.slice(1);
            const data = JSON.parse(content);
            console.log('Detected encoding: UTF-8');
            printInfo(data);
            return;
        } catch (e) { }

        console.log('Failed to parse as simple JSON object. Checking for ndjson or other issues...');
    } catch (err) {
        console.error(`Error: ${err.message}`);
    }
}

function printInfo(data) {
    if (typeof data !== 'object' || data === null) {
        console.log(`Data is type: ${typeof data}`);
        return;
    }
    const keys = Object.keys(data);
    console.log(`Tables/Keys found: ${keys.join(', ')}`);
    for (const key of keys) {
        if (Array.isArray(data[key])) {
            console.log(`- ${key}: ${data[key].length} records`);
            if (data[key].length > 0) {
                console.log(`  Fields: ${Object.keys(data[key][0]).join(', ')}`);
            }
        } else {
            console.log(`- ${key}: object (not an array)`);
        }
    }
}

robustParse('full_db_dump.json');
robustParse('db_dump.json');
robustParse('holidays_output.json');
