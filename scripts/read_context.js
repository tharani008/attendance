import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const buffer = fs.readFileSync(resolve(__dirname, '../full_db_dump.json'));
const content = buffer.toString('utf16le');

const index = content.indexOf('"employees"');
if (index !== -1) {
    console.log('--- Context around "employees" ---');
    console.log(content.substring(index - 50, index + 300));

    const secondIndex = content.indexOf('"employees"', index + 1);
    if (secondIndex !== -1) {
        console.log('--- Context around second "employees" ---');
        console.log(content.substring(secondIndex - 50, secondIndex + 300));
    }
} else {
    console.log('"employees" not found');
}
