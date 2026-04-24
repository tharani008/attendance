const timestampWithZ = '2026-02-17 09:50:01Z';
const normalized = timestampWithZ.replace(' ', 'T');
const withOffset = normalized + '+05:30';

console.log('Input:', timestampWithZ);
console.log('Normalized:', normalized);
console.log('With Offset:', withOffset);

const date = new Date(withOffset);
console.log('Date ISO:', date.toISOString());

// Test without Z
const timestampNoZ = '2026-02-17 09:50:01';
const withOffsetNoZ = timestampNoZ.replace(' ', 'T') + '+05:30';
const dateNoZ = new Date(withOffsetNoZ);
console.log('No Z ISO:', dateNoZ.toISOString());
