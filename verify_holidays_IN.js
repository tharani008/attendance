import Holidays from 'date-holidays';
const hd = new Holidays('IN');
const holidays = hd.getHolidays(2026);
console.log(JSON.stringify(holidays, null, 2));
