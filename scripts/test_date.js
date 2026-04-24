const input = '2026-02-17 09:50:01';
const withT = input.replace(' ', 'T');
const withOffset = withT + '+05:30';

console.log('Input:', input);
console.log('With T:', withT);
console.log('With Offset:', withOffset);

const date = new Date(withOffset);
console.log('Date Object:', date.toString());
console.log('IOS String:', date.toISOString());

// Test scenario where input is ALREADY UTC?
const utcInput = '2026-02-17T09:50:01Z';
const dateUtc = new Date(utcInput);
console.log('UTC Input ISO:', dateUtc.toISOString());

// Test scenario where input has extra space?
const inputSpace = '2026-02-17  09:50:01';
const withTSpace = inputSpace.replace(' ', 'T'); // Replaces only first space
console.log('With T Space:', withTSpace);
const dateSpace = new Date(withTSpace + '+05:30');
console.log('Date Space ISO:', dateSpace.toISOString());
