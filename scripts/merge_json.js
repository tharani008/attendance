import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const inputPath = resolve(__dirname, '../full_db_dump.json');
const outputPath = resolve(__dirname, '../full_db_dump_fixed.json');

const buffer = fs.readFileSync(inputPath);
// UTF-16LE with BOM
const content = buffer.toString('utf16le').replace(/^\uFEFF/, '');

// The content is likely { "branches": [...] }{ "employees": [...] }
// We can split it by looking for "}{" and fixing the braces.
const rawParts = content.split('}{');
let parts = [];

rawParts.forEach((part, i) => {
    let jsonStr = part;
    if (i > 0) jsonStr = '{' + jsonStr;
    if (i < rawParts.length - 1) jsonStr = jsonStr + '}';

    try {
        parts.push(JSON.parse(jsonStr));
    } catch (e) {
        console.error(`Failed to parse part ${i}:`, e.message);
        // Try to find the last valid index of }
        const lastBrace = jsonStr.lastIndexOf('}');
        if (lastBrace !== -1) {
            try {
                parts.push(JSON.parse(jsonStr.substring(0, lastBrace + 1)));
            } catch (e2) {
                console.error(`Second attempt for part ${i} failed.`);
            }
        }
    }
});

let finalData = {};
parts.forEach(obj => {
    Object.keys(obj).forEach(key => {
        if (Array.isArray(obj[key])) {
            finalData[key] = [...(finalData[key] || []), ...obj[key]];
        } else {
            finalData[key] = obj[key];
        }
    });
});

fs.writeFileSync(outputPath, JSON.stringify(finalData, null, 2), 'utf8');
console.log(`✅ Fixed structure and saved to ${outputPath}`);
console.log('Final Tables:', Object.keys(finalData));
for (const key of Object.keys(finalData)) {
    if (Array.isArray(finalData[key])) {
        console.log(`- ${key}: ${finalData[key].length} records`);
    }
}
