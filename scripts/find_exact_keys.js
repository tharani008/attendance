import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const buffer = fs.readFileSync(resolve(__dirname, '../full_db_dump.json'));
const content = buffer.toString('utf16le');

console.log('--- raw keys matching "employees" ---');
// Match anything like "employees", "public.employees", etc.
const regex = /"([^"]*employees[^"]*)"\s*:/g;
let match;
const foundKeys = new Set();
while ((match = regex.exec(content)) !== null) {
    foundKeys.add(match[1]);
}
console.log('Keys found:', Array.from(foundKeys));

for (const key of foundKeys) {
    const tableRegex = new RegExp(`"${key.replace('.', '\\.')}"\\s*:\\s*\\[([\\s\\S]*?)\\]`, 'g');
    let tableMatch;
    let count = 0;
    while ((tableMatch = tableRegex.exec(content)) !== null) {
        try {
            const records = JSON.parse(`[${tableMatch[1]}]`);
            count += records.length;
        } catch (e) { }
    }
    console.log(`- ${key}: ${count} total records found in dump`);
}
