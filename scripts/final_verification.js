import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function checkAll() {
    const files = ['full_db_dump.json', 'db_dump.json'];

    for (const file of files) {
        console.log(`\n--- Verification of ${file} ---`);
        try {
            const buffer = fs.readFileSync(resolve(__dirname, '..', file));
            let content;

            // Try UTF-16LE first as we suspect it
            try {
                content = buffer.toString('utf16le');
                const test = JSON.parse(content);
                console.log('Successfully parsed as UTF-16LE');
            } catch (e) {
                content = buffer.toString('utf8');
                const test = JSON.parse(content);
                console.log('Successfully parsed as UTF-8');
            }

            const data = JSON.parse(content);
            for (const table of Object.keys(data)) {
                if (Array.isArray(data[table])) {
                    console.log(`${table}: ${data[table].length} records`);
                    if (data[table].length > 0) {
                        const first = data[table][0];
                        console.log(`  Sample (id: ${first.id || 'N/A'}): ${JSON.stringify(Object.keys(first))}`);
                    }
                }
            }
        } catch (err) {
            console.error(`Failed to process ${file}: ${err.message}`);
        }
    }
}

checkAll();
