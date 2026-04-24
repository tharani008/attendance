import Holidays from 'date-holidays';
const hd = new Holidays('IN', 'TN');
const holidays = hd.getHolidays(2026); // No filter
console.log(JSON.stringify(holidays, null, 2));
