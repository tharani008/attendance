
const fs = require('fs');
const path = require('path');
const file = path.resolve(__dirname, '../all_employees_dump_final.json');
const content = fs.readFileSync(file, 'utf8');
const data = JSON.parse(content);
const ids = [1009, 1004, 1010];
const results = data.filter(e => ids.includes(Number(e.device_user_id)));
console.log(JSON.stringify(results, null, 2));
