import fs from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const inputPath = resolve(__dirname, '../full_db_dump.json');
const outputPath = resolve(__dirname, '../full_db_dump_fixed.json');

const buffer = fs.readFileSync(inputPath);

// Check for UTF-16LE BOM
let content;
if (buffer[0] === 0xFF && buffer[1] === 0xFE) {
    console.log('Detected UTF-16LE BOM. Converting...');
    content = buffer.toString('utf16le');
} else {
    console.log('No UTF-16LE BOM detected. Trying UTF-8...');
    content = buffer.toString('utf8');
}

// Strip any BOM at start of string
if (content.charCodeAt(0) === 0xFEFF) {
    content = content.slice(1);
}

fs.writeFileSync(outputPath, content, 'utf8');
console.log(`✅ Converted to ${outputPath} as standard UTF-8.`);
