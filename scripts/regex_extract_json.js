import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const inputPath = resolve(__dirname, '../full_db_dump.json');
const outputPath = resolve(__dirname, '../full_db_dump_fixed.json');

const buffer = fs.readFileSync(inputPath);
// Full read as UTF-16LE without stripping yet.
const content = buffer.toString('utf16le');

const tableKeys = ["branches", "employees", "devices", "holidays", "attendance_logs", "leave_requests", "permission_requests"];
let finalData = {};

tableKeys.forEach(key => {
    console.log(`Searching for all instances of "${key}"...`);
    // Regex for: "key": [ ... ]
    // Use a non-greedy match for the content between brackets.
    // Note: This assumes simple JSON structures for these records (no nested arrays of objects containing brackets in the same way).
    const regex = new RegExp(`"${key}"\\s*:\\s*\\[([\\s\\S]*?)\\]`, 'g');
    let match;
    let tableRecords = [];

    while ((match = regex.exec(content)) !== null) {
        let chunkStr = match[1].trim();
        if (!chunkStr) continue;

        try {
            // Attempt to parse the record set.
            const records = JSON.parse(`[${chunkStr}]`);
            tableRecords = [...tableRecords, ...records];
            console.log(`  ✅ Found block with ${records.length} records`);
        } catch (e) {
            console.error(`  ❌ Failed to parse a block for ${key}: ${e.message.substring(0, 50)}...`);
            // Attempt to fix common issues if any, but usually JSON.parse is strict.
        }
    }

    if (tableRecords.length > 0) {
        finalData[key] = tableRecords;
        console.log(`➡️ Total ${key} integrated: ${tableRecords.length} records`);
    } else {
        console.log(`❓ Table ${key} not found or empty.`);
    }
});

fs.writeFileSync(outputPath, JSON.stringify(finalData, null, 2), 'utf8');
console.log(`🏁 Saved all integrated tables to ${outputPath}`);
