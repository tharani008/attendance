import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dumpPath = path.resolve(__dirname, '../full_db_dump_fixed.json');

try {
    const data = JSON.parse(fs.readFileSync(dumpPath, 'utf8'));
    console.log("📂 JSON Dump Inventory:");
    console.log("----------------------");
    for (const [key, value] of Object.entries(data)) {
        if (Array.isArray(value)) {
            console.log(`📝 ${key.padEnd(20)}: ${value.length} records`);
        } else {
            console.log(`❓ ${key.padEnd(20)}: Not an array type`);
        }
    }
} catch (e) {
    console.error("❌ Error reading JSON dump:", e.message);
}
