const timestampStr = '2026-02-17 15:56:00';
const date = new Date(timestampStr);
console.log('Original Date:', date.toString());
console.log('Original ISO:', date.toISOString());

// Subtract 5.5 hours
date.setMinutes(date.getMinutes() - 330);
console.log('Corrected Date:', date.toString());
console.log('Corrected ISO:', date.toISOString());
