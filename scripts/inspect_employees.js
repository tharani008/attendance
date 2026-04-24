import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dumpPath = path.resolve(__dirname, '../full_db_dump_fixed.json');

try {
    const data = JSON.parse(fs.readFileSync(dumpPath, 'utf8'));
    console.log("Names of first 10 employees in dump:");
    data.employees.slice(0, 10).forEach(emp => {
        console.log(`- ID: ${emp.id}, Name: ${emp.name}, Email: ${emp.email}`);
    });
} catch (e) {
    console.error("Error:", e.message);
}
