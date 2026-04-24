import Holidays from 'date-holidays';
const hd = new Holidays('IN', 'TN');
const holidays = hd.getHolidays(2026).filter(h => h.type === 'public');
console.log(JSON.stringify(holidays, null, 2));
