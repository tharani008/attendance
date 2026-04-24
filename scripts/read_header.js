import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const buffer = fs.readFileSync(resolve(__dirname, '../full_db_dump.json'));
console.log('Buffer length:', buffer.length);
console.log('First 10 bytes:', buffer.slice(0, 10));

try {
    const utf16 = buffer.toString('utf16le');
    console.log('--- UTF-16LE Header (500 chars) ---');
    console.log(utf16.substring(0, 500));
} catch (e) {
    console.log('UTF-16LE read failed');
}

try {
    const utf8 = buffer.toString('utf8');
    console.log('--- UTF-8 Header (500 chars) ---');
    console.log(utf8.substring(0, 500));
} catch (e) {
    console.log('UTF-8 read failed');
}
