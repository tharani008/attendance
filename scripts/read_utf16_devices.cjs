
const fs = require('fs');
const path = require('path');
const file = path.resolve(__dirname, '../all_devices.json');
const content = fs.readFileSync(file, 'utf16le');
console.log(content);
