import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function analyze(filename) {
    console.log(`\n🔍 Analyzing ${filename}...`);
    try {
        const buffer = fs.readFileSync(resolve(__dirname, '..', filename));
        let content;

        // Check for BOM
        if (buffer[0] === 0xFF && buffer[1] === 0xFE) {
            content = buffer.toString('utf16le');
        } else if (buffer[0] === 0xEF && buffer[1] === 0xBB && buffer[2] === 0xBF) {
            content = buffer.toString('utf8');
        } else {
            // Try UTF-8 then UTF-16
            try {
                content = buffer.toString('utf8');
                JSON.parse(content);
            } catch (e) {
                content = buffer.toString('utf16le');
            }
        }

        const data = JSON.parse(content);
        const tables = Object.keys(data);
        console.log(`Tables found: ${tables.join(', ')}`);

        for (const table of tables) {
            const records = data[table];
            if (Array.isArray(records)) {
                console.log(`- ${table}: ${records.length} records`);
                if (records.length > 0) {
                    console.log(`  Sample keys: ${Object.keys(records[0]).join(', ')}`);
                }
            } else {
                console.log(`- ${table}: ${typeof records} (not an array)`);
            }
        }
    } catch (err) {
        console.error(`❌ Error: ${err.message}`);
    }
}

analyze('full_db_dump.json');
analyze('db_dump.json');
