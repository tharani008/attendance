import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const data = JSON.parse(fs.readFileSync(resolve(__dirname, '../db_dump.json'), 'utf8'));

if (Array.isArray(data.employees)) {
    console.log(`Found ${data.employees.length} employees in db_dump.json:`);
    data.employees.forEach((emp, i) => {
        console.log(`[${i + 1}] ${emp.name} (${emp.email || 'no email'})`);
    });
} else {
    console.log('employees is not an array or missing in db_dump.json');
}
