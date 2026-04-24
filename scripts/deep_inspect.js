import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function deepInspect(filename) {
    console.log(`\n--- Deep Inspecting ${filename} ---`);
    try {
        const buffer = fs.readFileSync(resolve(__dirname, '..', filename));
        let data;

        // Try UTF-16LE
        try {
            let content = buffer.toString('utf16le');
            if (content.startsWith('\uFEFF')) content = content.slice(1);
            data = JSON.parse(content);
        } catch (e) {
            // Try UTF-8
            let content = buffer.toString('utf8');
            if (content.startsWith('\uFEFF')) content = content.slice(1);
            data = JSON.parse(content);
        }

        if (Array.isArray(data)) {
            console.log(`Root is an array of ${data.length} items.`);
            data.forEach((item, index) => {
                if (typeof item === 'object' && item !== null) {
                    const keys = Object.keys(item);
                    console.log(`[${index}]: Keys: ${keys.join(', ')}`);
                    for (const key of keys) {
                        if (Array.isArray(item[key])) {
                            console.log(`   - ${key}: ${item[key].length} records`);
                        }
                    }
                } else {
                    console.log(`[${index}]: Type ${typeof item}`);
                }
            });
        } else {
            console.log("Root is not an array.");
            console.log("Keys:", Object.keys(data));
        }
    } catch (err) {
        console.error(`Error: ${err.message}`);
    }
}

deepInspect('full_db_dump_fixed.json');
