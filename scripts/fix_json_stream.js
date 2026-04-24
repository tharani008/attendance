import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const inputPath = resolve(__dirname, '../full_db_dump.json');
const outputPath = resolve(__dirname, '../full_db_dump_final.json');

const buffer = fs.readFileSync(inputPath);
let rawContent;

if (buffer[0] === 0xFF && buffer[1] === 0xFE) {
    rawContent = buffer.toString('utf16le');
} else {
    rawContent = buffer.toString('utf8');
}

// Strip BOM
if (rawContent.charCodeAt(0) === 0xFEFF) {
    rawContent = rawContent.slice(1);
}

// Split by JSON object boundaries.
// Looking for { ... } patterns.
// Given the error previously, it might be multiple objects like { "branches": [...] }{ "employees": [...] }
const parts = rawContent.split('}{').map((s, i, a) => {
    let part = s;
    if (i > 0) part = '{' + part;
    if (i < a.length - 1) part = part + '}';
    return JSON.parse(part);
});

// Merge all parts into one object
let finalData = {};
parts.forEach(part => {
    Object.keys(part).forEach(key => {
        if (Array.isArray(part[key])) {
            finalData[key] = [...(finalData[key] || []), ...part[key]];
        } else {
            finalData[key] = part[key];
        }
    });
});

fs.writeFileSync(outputPath, JSON.stringify(finalData, null, 2), 'utf8');
console.log(`✅ Fixed JSON structure and saved to ${outputPath}`);
console.log('Tables found:', Object.keys(finalData));
for (const key of Object.keys(finalData)) {
    if (Array.isArray(finalData[key])) {
        console.log(`- ${key}: ${finalData[key].length} records`);
    }
}
