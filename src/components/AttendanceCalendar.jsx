import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, getDay, parseISO } from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react';

const AttendanceCalendar = ({ employee }) => {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [loading, setLoading] = useState(true);

    // Data States
    const [attendanceLogs, setAttendanceLogs] = useState([]);
    const [holidays, setHolidays] = useState([]);
    const [leaves, setLeaves] = useState([]);
    const [stats, setStats] = useState({ present: 0, absent: 0, late: 0, holidays: 0, sundays: 0 });

    useEffect(() => {
        if (employee) {
            fetchMonthData(employee, currentDate);
        }
    }, [employee, currentDate]);

    const fetchMonthData = async (emp, date) => {
        setLoading(true);
        const start = startOfMonth(date);
        const end = endOfMonth(date);

        // Fetch Attendance (handle both string and number IDs for compatibility)
        const devId = emp.device_user_id;
        const qConstraints = [where('device_user_id', 'in', [Number(devId), String(devId)])];
        const logsSnap = await getDocs(query(collection(db, 'attendance_logs'), ...qConstraints));

        const logs = logsSnap.docs
            .map(d => d.data())
            .filter(log => {
                if (!log.timestamp) return false;
                const logDate = new Date(log.timestamp);
                return logDate >= start && logDate <= end;
            })
            .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

        // Fetch Holidays
        const holsSnap = await getDocs(query(
            collection(db, 'holidays'),
            where('date', '>=', format(start, 'yyyy-MM-dd')),
            where('date', '<=', format(end, 'yyyy-MM-dd'))
        ));
        const hols = holsSnap.docs.map(d => d.data());

        // Fetch Approved Leaves
        const leavesSnap = await getDocs(query(
            collection(db, 'leave_requests'),
            where('employee_id', '==', emp.id),
            where('status', '==', 'approved')
        ));
        const userLeaves = leavesSnap.docs.map(d => d.data());

        setAttendanceLogs(logs);
        setHolidays(hols);
        setLeaves(userLeaves);
        calculateStats(logs, hols, date, emp);
        setLoading(false);
    };

    const calculateStats = (logs, hols, date, emp) => {
        const start = startOfMonth(date);
        const end = endOfMonth(date);
        const today = new Date();
        const daysInMonth = eachDayOfInterval({ start, end });

        // Process logs for mapping
        const logMap = {};
        logs.forEach(log => {
            const dayStr = format(new Date(log.timestamp), 'yyyy-MM-dd');
            if (!logMap[dayStr]) logMap[dayStr] = [];
            logMap[dayStr].push(log);
        });

        // Process Holidays
        const holidaySet = new Set(hols.map(h => h.date));

        let p = 0, a = 0, l = 0, hCount = 0, sCount = 0;

        daysInMonth.forEach(day => {
            if (day > today) return; // Don't count future
            const dayStr = format(day, 'yyyy-MM-dd');

            if (holidaySet.has(dayStr)) {
                hCount++;
                if (logMap[dayStr]) p++;
                return;
            }
            if (day.getDay() === 0) { // Sunday
                sCount++;
                if (logMap[dayStr]) p++;
                return;
            }

            if (logMap[dayStr]) {
                p++;
                // Check Late
                const firstPunch = logMap[dayStr][0]; // Assuming sorted
                const punchTime = new Date(firstPunch.timestamp);

                // Shift Logic
                let shiftStart = new Date(punchTime);
                const [sh, sm] = (emp.shift_start || '10:00:00').split(':');
                shiftStart.setHours(sh, sm, 0);

                if (punchTime > shiftStart) l++;
            } else {
                a++;
            }
        });

        setStats({ present: p, absent: a, late: l, holidays: hols.length, sundays: sCount });
    };

    const getDayStatus = (day) => {
        const dayStr = format(day, 'yyyy-MM-dd');

        // 1. Holiday?
        const holiday = holidays.find(h => h.date === dayStr);
        if (holiday) return { type: 'holiday', label: holiday.name, color: 'bg-blue-100 text-blue-700' };

        // 2. Sunday?
        if (day.getDay() === 0) return { type: 'weekend', label: 'Sunday', color: 'bg-slate-100 text-slate-400' };

        // 3. Future?
        if (day > new Date()) return { type: 'future', label: '-', color: 'text-slate-300' };

        // 4. Leave?
        const leave = leaves.find(l => dayStr >= l.from_date && dayStr <= l.to_date);
        if (leave) return { type: 'leave', label: 'On Leave', color: 'bg-amber-100 text-amber-700' };

        // 5. Attendance?
        const dayLogs = attendanceLogs.filter(l => format(new Date(l.timestamp), 'yyyy-MM-dd') === dayStr);
        if (dayLogs.length > 0) {
            // Check Late
            const firstLog = dayLogs[0];
            const punchTime = new Date(firstLog.timestamp);
            let shiftStart = new Date(punchTime);
            const [sh, sm] = (employee?.shift_start || '10:00:00').split(':');
            shiftStart.setHours(sh, sm, 0);

            const isLate = punchTime > shiftStart;

            if (isLate) return { type: 'late', label: 'Late', time: format(punchTime, 'HH:mm'), color: 'bg-yellow-50 text-yellow-700 border-yellow-200' };
            return { type: 'present', label: 'Present', time: format(punchTime, 'HH:mm'), color: 'bg-sky-50 text-sky-700 border-sky-200' };
        }

        // 6. Absent
        return { type: 'absent', label: 'Absent', color: 'bg-red-50 text-red-700 border-red-100' };
    };

    const nextMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    const prevMonth = () => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));

    const days = eachDayOfInterval({
        start: startOfMonth(currentDate),
        end: endOfMonth(currentDate)
    });

    const startDay = getDay(startOfMonth(currentDate)); // 0 = Sunday

    if (!employee) return <div className="text-center p-8 text-slate-400">Loading employee data...</div>;

    return (
        <div className="space-y-6">
            {/* Header / Stats */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h2 className="text-xl font-bold text-slate-800">{employee.name}</h2>
                    <p className="text-slate-500 text-sm">Attendance Overview</p>
                </div>

                {/* Mini Stats */}
                <div className="flex gap-3 flex-wrap">
                    <div className="px-3 py-1.5 bg-sky-50 rounded-lg border border-sky-100 text-center">
                        <p className="text-[10px] text-sky-600 uppercase font-bold">Present</p>
                        <p className="text-lg font-bold text-sky-800">{stats.present}</p>
                    </div>
                    <div className="px-3 py-1.5 bg-red-50 rounded-lg border border-red-100 text-center">
                        <p className="text-[10px] text-red-600 uppercase font-bold">Absent</p>
                        <p className="text-lg font-bold text-red-800">{stats.absent}</p>
                    </div>
                    <div className="px-3 py-1.5 bg-yellow-50 rounded-lg border border-yellow-100 text-center">
                        <p className="text-[10px] text-yellow-600 uppercase font-bold">Late</p>
                        <p className="text-lg font-bold text-yellow-800">{stats.late}</p>
                    </div>
                </div>
            </div>

            {/* Calendar Controls */}
            <div className="flex items-center justify-between bg-white p-4 rounded-t-2xl border border-slate-200 border-b-0">
                <h2 className="text-lg font-bold text-slate-700 flex items-center gap-2">
                    <CalendarIcon className="text-sky-500" size={20} />
                    {format(currentDate, 'MMMM yyyy')}
                </h2>
                <div className="flex gap-2">
                    <button onClick={prevMonth} className="p-2 hover:bg-slate-100 rounded-full text-slate-500"><ChevronLeft size={20} /></button>
                    <button onClick={today => setCurrentDate(new Date())} className="text-sm font-medium text-sky-600 hover:text-sky-700 px-3">Today</button>
                    <button onClick={nextMonth} className="p-2 hover:bg-slate-100 rounded-full text-slate-500"><ChevronRight size={20} /></button>
                </div>
            </div>

            {/* Calendar Grid */}
            <div className="bg-white border border-slate-200 rounded-b-2xl shadow-sm overflow-hidden">
                {/* Days Header */}
                <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (
                        <div key={d} className="py-3 text-center text-xs font-semibold text-slate-400 uppercase tracking-wider">
                            {d}
                        </div>
                    ))}
                </div>

                {/* Days Grid */}
                <div className="grid grid-cols-7 auto-rows-[100px] divide-x divide-y divide-slate-100">
                    {/* Empty Slots for start of month */}
                    {Array.from({ length: startDay }).map((_, i) => (
                        <div key={`empty-${i}`} className="bg-slate-50/30" />
                    ))}

                    {days.map(day => {
                        const status = getDayStatus(day);
                        return (
                            <div key={day.toString()} className={`p-2 relative group hover:bg-slate-50 transition-colors ${isSameDay(day, new Date()) ? 'bg-blue-50/30' : ''}`}>
                                <span className={`text-xs font-semibold ${isSameDay(day, new Date()) ? 'text-blue-600' : 'text-slate-400'}`}>
                                    {format(day, 'd')}
                                </span>

                                <div className="mt-1 flex flex-col gap-1">
                                    {/* Status Badge */}
                                    <div className={`text-[10px] font-medium px-2 py-1 rounded-md border ${status.color} truncate`}>
                                        {status.label}
                                        {status.time && <span className="block opacity-75 font-mono text-[9px]">{status.time}</span>}
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default AttendanceCalendar;
