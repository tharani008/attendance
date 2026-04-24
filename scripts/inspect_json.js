import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const data = JSON.parse(fs.readFileSync(resolve(__dirname, '../full_db_dump.json'), 'utf16le'));

console.log('Tables found:', Object.keys(data));

if (data.employees && data.employees.length > 0) {
    console.log('Employee fields:', Object.keys(data.employees[0]));
    console.log('First employee sample:', JSON.stringify(data.employees[0], null, 2));
} else {
    console.log('No employees found or empty array.');
}
