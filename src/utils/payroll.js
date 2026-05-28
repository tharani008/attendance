import { format, startOfMonth, endOfMonth, getDaysInMonth } from 'date-fns';

/**
 * Calculates payroll for an employee based on attendance logs and holiday data.
 * Same logic as used in Payroll.jsx for consistency.
 */
export const calculateEmployeePayroll = (emp, logs, allHolidays, selectedMonth) => {
    const start = startOfMonth(new Date(selectedMonth));
    const end = endOfMonth(new Date(selectedMonth));
    const totalDaysInMonth = getDaysInMonth(new Date(selectedMonth));

    // Identify holidays and sundays
    const holidayDates = new Set();
    const sundaySet = new Set();
    let d = new Date(start);
    while (d <= end) {
        const dateStr = format(d, 'yyyy-MM-dd');
        const md = dateStr.substring(5);
        const isHoliday = allHolidays.some(h => {
            if (!h.date) return false;
            return h.date === dateStr || 
                   (h.isRecurring && h.date.substring(5) === md);
        });
        if (isHoliday) holidayDates.add(dateStr);
        if (d.getDay() === 0) sundaySet.add(dateStr);
        d.setDate(d.getDate() + 1);
    }

    // Process Attendance logs
    const attendanceMap = {};
    logs.forEach(log => {
        const dateStr = format(new Date(log.timestamp), 'yyyy-MM-dd');
        if (!attendanceMap[dateStr]) attendanceMap[dateStr] = [];
        attendanceMap[dateStr].push(log);
    });

    const presentDays = Object.keys(attendanceMap).length;
    const baseSalary = Number(emp.salary) || 0;
    let finalSalary = 0;

    let totalShortfallMinutes = 0;
    let totalLunchPenaltyMinutes = 0;
    let totalIncentiveAmount = 0;
    const shortfallBreakdown = {};
    const lunchPenaltyBreakdown = {};
    const incentiveBreakdown = {};

    Object.entries(attendanceMap).forEach(([dateStr, dayLogs]) => {
        // Skip shortfall/incentive calculation if it's a Sunday or Holiday
        if (sundaySet.has(dateStr) || holidayDates.has(dateStr)) return;

        // Sort logs by timestamp
        dayLogs.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

        // Shift Start/End
        const [sH, sM, sS] = (emp.shift_start || '10:00:00').split(':').map(Number);
        const shiftStart = new Date(dayLogs[0].timestamp);
        shiftStart.setHours(sH, sM, sS || 0, 0);

        const [eH, eM, eS] = (emp.shift_end || '19:00:00').split(':').map(Number);
        const shiftEnd = new Date(dayLogs[0].timestamp);
        shiftEnd.setHours(eH, eM, eS || 0, 0);

        const checkInLog = dayLogs[0];
        let lunchOutLog = null;
        let lunchInLog = null;
        let checkOutLog = null;

        if (dayLogs.length === 2) {
            const h = new Date(dayLogs[1].timestamp).getHours();
            if (h >= 15) checkOutLog = dayLogs[1];
            else lunchOutLog = dayLogs[1];
        } else if (dayLogs.length === 3) {
            const h = new Date(dayLogs[2].timestamp).getHours();
            lunchOutLog = dayLogs[1];
            if (h >= 16) checkOutLog = dayLogs[2];
            else lunchInLog = dayLogs[2];
        } else if (dayLogs.length >= 4) {
            lunchOutLog = dayLogs[1];
            lunchInLog = dayLogs[2];
            checkOutLog = dayLogs[dayLogs.length - 1];
        }

        // 1. Late In Shortfall
        const lateMin = Math.max(0, (new Date(checkInLog.timestamp) - shiftStart) / 60000);
        
        // 2. Early Out Shortfall
        const lastAvailablePunch = new Date(dayLogs[dayLogs.length - 1].timestamp);
        const earlyMin = Math.max(0, (shiftEnd - lastAvailablePunch) / 60000);

        // 3. Lunch Penalties
        let lunchPenaltyMin = 0;
        if (lunchOutLog) {
            const loTime = new Date(lunchOutLog.timestamp);
            const loMin = loTime.getHours() * 60 + loTime.getMinutes();
            if (loMin < 13 * 60) lunchPenaltyMin += Math.max(0, (13 * 60) - loMin);
            else if (loMin > 13 * 60 + 5) lunchPenaltyMin += Math.max(0, loMin - (13 * 60 + 5));
        }
        if (lunchInLog) {
            const liTime = new Date(lunchInLog.timestamp);
            const liMin = liTime.getHours() * 60 + liTime.getMinutes();
            if (liMin > 14 * 60) lunchPenaltyMin += Math.max(0, liMin - (14 * 60));
        }

        if (lunchPenaltyMin > 0) {
            totalLunchPenaltyMinutes += lunchPenaltyMin;
        }

        const dailyShortfall = lateMin + earlyMin + lunchPenaltyMin;

        // Incentives: ₹10 per on-time punch
        let dailyIncentive = 0;
        if (lateMin <= 0) dailyIncentive += 10;
        if (checkOutLog && earlyMin <= 0) dailyIncentive += 10;
        if (lunchOutLog) {
            const loTime = new Date(lunchOutLog.timestamp);
            const loMin = loTime.getHours() * 60 + loTime.getMinutes();
            if (loMin >= 13 * 60 && loMin <= 13 * 60 + 5) dailyIncentive += 10;
        }
        if (lunchInLog) {
            const liTime = new Date(lunchInLog.timestamp);
            const liMin = liTime.getHours() * 60 + liTime.getMinutes();
            if (liMin <= 14 * 60) dailyIncentive += 10;
        }

        if (dailyShortfall > 0) {
            shortfallBreakdown[dateStr] = dailyShortfall / 60;
            totalShortfallMinutes += dailyShortfall;
        }

        if (dailyIncentive > 0) {
            incentiveBreakdown[dateStr] = dailyIncentive;
            totalIncentiveAmount += dailyIncentive;
        }

        if (lunchPenaltyMin > 0) {
            lunchPenaltyBreakdown[dateStr] = lunchPenaltyMin / 60;
        }
    });

    // Effective Deductible Days
    let holidaysNotWorked = 0;
    holidayDates.forEach(date => {
        if (!attendanceMap[date] && !sundaySet.has(date)) holidaysNotWorked++;
    });

    let sundaysNotWorked = 0;
    sundaySet.forEach(date => {
        if (!attendanceMap[date]) sundaysNotWorked++;
    });

    const rawAbsent = Math.max(0, totalDaysInMonth - presentDays);
    let realAbsentDays = 0;
    const allowedLeaves = Number(emp.allowed_leaves) || 0;
    let chargeableLeaves = 0;

    let dailyRate = 0;
    if (emp.salary_type === 'Daily') {
        finalSalary = baseSalary * presentDays;
        dailyRate = baseSalary;
        realAbsentDays = Math.max(0, totalDaysInMonth - presentDays);
    } else {
        dailyRate = baseSalary / totalDaysInMonth;
        
        // If they only work a few days (5 days or less), they get strictly paid for the days they actually worked (plus allowed leaves).
        // Sundays and Holidays are not paid during their absent periods.
        if (presentDays <= 5 && presentDays > 0) {
            realAbsentDays = totalDaysInMonth - presentDays;
            chargeableLeaves = Math.max(0, realAbsentDays - allowedLeaves);
            const fullDayDeduction = chargeableLeaves * dailyRate;
            finalSalary = baseSalary - fullDayDeduction;
        } else {
            realAbsentDays = Math.max(0, rawAbsent - holidaysNotWorked - sundaysNotWorked);
            chargeableLeaves = Math.max(0, realAbsentDays - allowedLeaves);
            const fullDayDeduction = chargeableLeaves * dailyRate;
            finalSalary = baseSalary - fullDayDeduction;
        }
    }

    // If the employee didn't come at all, they should not get any salary
    if (presentDays === 0) {
        finalSalary = 0;
    }

    const hourlyRate = dailyRate / 8;
    const shortfallDeduction = 0; // Set to 0 to disable Late/Early deductions as requested
    const lunchPenaltyDeduction = 0; // Set to 0 to disable Lunch penalty deductions as requested
    const totalDeduction = 0; 

    finalSalary = Math.max(0, (finalSalary - totalDeduction) + totalIncentiveAmount);

    return {
        presentDays,
        totalDaysInMonth,
        absentDays: realAbsentDays,
        rawAbsent,
        holidaysNotWorked,
        sundaysNotWorked,
        shortfallMinutes: totalShortfallMinutes,
        shortfallBreakdown,
        shortfallDeduction,
        lunchPenaltyMinutes: totalLunchPenaltyMinutes,
        lunchPenaltyBreakdown,
        lunchPenaltyDeduction,
        incentiveAmount: totalIncentiveAmount,
        incentiveBreakdown,
        allowedLeaves,
        chargeableLeaves,
        finalSalary: Math.round(finalSalary),
        baseSalary,
        totalHolidaysInMonth: holidayDates.size,
        totalSundaysInMonth: sundaySet.size
    };
};
