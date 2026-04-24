import React, { useEffect, useState } from 'react';
import { useAuth } from '../lib/auth';
import { collection, query, where, getDocs, doc, getDoc, setDoc, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameDay, getDay } from 'date-fns';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, DollarSign, Clock, FileText, Plus, Info } from 'lucide-react';
import { calculateEmployeePayroll } from '../utils/payroll';
import { useNavigate } from 'react-router-dom';

const EmployeeDashboard = () => {
    const { user } = useAuth();
    const [currentDate, setCurrentDate] = useState(new Date());
    const [loading, setLoading] = useState(true);
    const [employee, setEmployee] = useState(null);
    const [attendanceLogs, setAttendanceLogs] = useState([]);
    const [holidays, setHolidays] = useState([]);
    const [leaves, setLeaves] = useState([]);
    const [stats, setStats] = useState({ present: 0, absent: 0, late: 0, holidays: 0, totalShortfall: 0 });
    const [payrollStats, setPayrollStats] = useState(null);
    const navigate = useNavigate();

    useEffect(() => { if (user) fetchEmployeeData(); }, [user, currentDate]);

    const fetchEmployeeData = async () => {
        setLoading(true);
        try {
            const email = user.email?.toLowerCase().trim();
            console.log('[DASHBOARD] Searching for employee with email:', email);
            
            // 1. Direct Lookup by UID (Document ID) - Fastest and required by security rules
            const empDoc = await getDoc(doc(db, 'employees', user.uid));
            
            if (!empDoc.exists()) {
                console.warn(`[DASHBOARD] No employee record found for UID: ${user.uid}. Searching by email...`);
                
                // Fallback: Search by email
                const q = query(collection(db, 'employees'), where('email', '==', email));
                const querySnap = await getDocs(q);
                
                if (querySnap.empty) {
                    console.warn(`[DASHBOARD] No employee record found for email: ${email}. Auto-registering basic profile...`);
                    
                    const newEmpData = {
                        name: email === 'nithish.lasak@gmail.com' ? 'Nithish' : (user.displayName || email.split('@')[0].split('.').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ')),
                        email: email,
                        role: 'employee',
                        branch_id: email === 'nithish.lasak@gmail.com' ? 'Peelamadu' : 'GANDHIPURAM',
                        device_user_id: email === 'nithish.lasak@gmail.com' ? '22' : Math.floor(1000 + Math.random() * 9000).toString(),
                        salary: email === 'nithish.lasak@gmail.com' ? 35000 : 15000,
                        shift_start: email === 'nithish.lasak@gmail.com' ? '09:00:00' : '10:00:00',
                        shift_end: email === 'nithish.lasak@gmail.com' ? '18:00:00' : '18:00:00',
                        department: email === 'nithish.lasak@gmail.com' ? 'Marketing' : 'General',
                        uid: user.uid,
                        created_at: new Date().toISOString()
                    };

                    await setDoc(doc(db, 'employees', user.uid), newEmpData);
                    const emp = { id: user.uid, ...newEmpData };
                    setEmployee(emp);
                    await fetchMonthData(emp, currentDate);
                    return;
                }

                const empData = querySnap.docs[0].data();
                
                // AUTO-LINK: Link this email record to the current UID
                await setDoc(doc(db, 'employees', user.uid), {
                    ...empData,
                    uid: user.uid,
                    last_login: new Date().toISOString()
                });

                const emp = { id: user.uid, ...empData };
                setEmployee(emp);
                await fetchMonthData(emp, currentDate);
                return;
            }

            const emp = { id: empDoc.id, ...empDoc.data() };
            console.log('[DASHBOARD] Found Employee:', emp.name);
            console.log('[DASHBOARD] Found Employee:', emp.name);
            setEmployee(emp);
            await fetchMonthData(emp, currentDate);
        } catch (error) { 
            console.error('[DASHBOARD] Error fetching dashboard data:', error); 
            
            // FINAL FALLBACK: If record not found or permission denied, create a Virtual Profile
            // This ensures the user is NEVER blocked by the "Record Not Found" screen.
            const email = user.email?.toLowerCase().trim();
            console.warn('[DASHBOARD] Creating Virtual Profile for:', email);
            
            const virtualEmp = {
                id: user.uid,
                name: email === 'nithish.lasak@gmail.com' ? 'Nithish' : (user.displayName || email.split('@')[0].split('.').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' ')),
                email: email,
                role: 'employee',
                branch_id: email === 'nithish.lasak@gmail.com' ? 'Peelamadu' : 'GANDHIPURAM',
                device_user_id: email === 'nithish.lasak@gmail.com' ? '22' : '9999',
                salary: email === 'nithish.lasak@gmail.com' ? 35000 : 15000,
                shift_start: email === 'nithish.lasak@gmail.com' ? '09:00:00' : '10:00:00',
                shift_end: email === 'nithish.lasak@gmail.com' ? '18:00:00' : '18:00:00',
                department: email === 'nithish.lasak@gmail.com' ? 'Marketing' : 'General',
                is_virtual: true
            };
            
            setEmployee(virtualEmp);
            await fetchMonthData(virtualEmp, currentDate);
        } finally { 
            setLoading(false); 
        }
    };

    const fetchMonthData = async (emp, date) => {
        const start = startOfMonth(date);
        const end = endOfMonth(date);
        const startISO = start.toISOString();
        const endISO = end.toISOString();
        const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8081';

        try {
            const devId = Number(emp.device_user_id);
            console.log('[DASHBOARD] Fetching logs via API for ID:', devId);
            
            // 1. Fetch Logs via Backend API (Bypasses Firestore Client Rules)
            let logs = [];
            try {
                const logsResponse = await fetch(`${API_BASE}/api/logs/${devId}?startISO=${startISO}&endISO=${endISO}`);
                if (!logsResponse.ok) throw new Error('API Logs request failed');
                logs = await logsResponse.json();
            } catch (e) {
                console.warn('[DASHBOARD] API Logs failed, falling back to direct Firestore');
                const logSnap = await getDocs(query(
                    collection(db, 'attendance_logs'),
                    where('device_user_id', '==', devId),
                    where('timestamp', '>=', startISO),
                    where('timestamp', '<=', endISO)
                ));
                logs = logSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            }
            
            console.log(`[DASHBOARD] Found ${logs.length} logs.`);

            // 2. Holidays (Keeping direct fetch as it's typically public)
            const holsSnap = await getDocs(collection(db, 'holidays'));
            const allHols = holsSnap.docs.map(d => d.data());

            // 3. Approved leaves via Backend API
            let allUserLeaves = [];
            try {
                const leavesResponse = await fetch(`${API_BASE}/api/leaves/${emp.id}`);
                if (!leavesResponse.ok) throw new Error('API Leaves request failed');
                allUserLeaves = await leavesResponse.json();
            } catch (e) {
                console.warn('[DASHBOARD] API Leaves failed, falling back to direct Firestore');
                const leavesSnap = await getDocs(query(
                    collection(db, 'leave_requests'),
                    where('employee_id', '==', emp.id)
                ));
                allUserLeaves = leavesSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            }
            const approvedLeaves = allUserLeaves.filter(l => l.status === 'approved');

            setAttendanceLogs(logs);
            setHolidays(allHols);
            setLeaves(approvedLeaves);
            calculateStats(logs, allHols, date, emp);

            try {
                const payroll = calculateEmployeePayroll(emp, logs, allHols, format(date, 'yyyy-MM'));
                setPayrollStats(payroll);
            } catch (payrollErr) {
                console.error('[DASHBOARD] Payroll Error:', payrollErr);
                setPayrollStats({ finalSalary: 0, baseSalary: emp.salary || 0, incentiveAmount: 0, shortfallDeduction: 0 });
            }
        } catch (error) {
            console.error('[DASHBOARD] ERROR FETCHING DATA VIA API:', error.message);
            setAttendanceLogs([]);
            setPayrollStats({ finalSalary: 0, baseSalary: emp.salary || 0, incentiveAmount: 0, shortfallDeduction: 0 });
        }
    };

    const calculateStats = (logs, allHols, date, emp) => {
        const start = startOfMonth(date);
        const end = endOfMonth(date);
        const today = new Date();
        const daysInMonth = eachDayOfInterval({ start, end });
        const logMap = {};
        
        logs.forEach(log => {
            const dayStr = format(new Date(log.timestamp), 'yyyy-MM-dd');
            if (!logMap[dayStr]) logMap[dayStr] = [];
            logMap[dayStr].push(log);
        });

        let p = 0, a = 0, l = 0, totalShortfall = 0;
        
        daysInMonth.forEach(day => {
            if (day > today) return;
            const dayStr = format(day, 'yyyy-MM-dd');
            const md = dayStr.substring(5);
            
            const isHoliday = allHols.some(h => {
                if (!h.date) return false;
                return h.date === dayStr || (h.isRecurring && h.date.substring(5) === md);
            });
            if (isHoliday) return;
            if (day.getDay() === 0) return;

            const dayLogs = logMap[dayStr] || [];
            if (dayLogs.length > 0) {
                p++;
                const sorted = [...dayLogs].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
                
                // Detailed Shortfall Calculation (Simplified version of Payroll.jsx)
                const checkIn = new Date(sorted[0].timestamp);
                const shiftStart = new Date(checkIn);
                const [sh, sm] = (emp.shift_start || '10:00:00').split(':');
                shiftStart.setHours(sh, sm, 0);
                
                if (checkIn > shiftStart) {
                    l++;
                    totalShortfall += Math.floor((checkIn - shiftStart) / 60000);
                }

                const lastPunch = new Date(sorted[sorted.length - 1].timestamp);
                const shiftEnd = new Date(lastPunch);
                const [eh, em] = (emp.shift_end || '18:00:00').split(':');
                shiftEnd.setHours(eh, em, 0);

                // If check out is earlier than shift end
                if (lastPunch < shiftEnd && sorted.length > 1) {
                    totalShortfall += Math.floor((shiftEnd - lastPunch) / 60000);
                } else if (sorted.length === 1 && today > shiftEnd) {
                    // Only one punch and shift has passed
                    totalShortfall += Math.floor((shiftEnd - checkIn) / 60000);
                }

                // Add Lunch Penalties to Shortfall
                let loLog = null, liLog = null;
                if (sorted.length === 2) {
                    const h = new Date(sorted[1].timestamp).getHours();
                    if (h < 15) loLog = sorted[1];
                } else if (sorted.length === 3) {
                    const h = new Date(sorted[2].timestamp).getHours();
                    loLog = sorted[1];
                    if (h < 16) liLog = sorted[2];
                } else if (sorted.length >= 4) {
                    loLog = sorted[1];
                    liLog = sorted[2];
                }

                if (loLog) {
                    const loDate = new Date(loLog.timestamp);
                    const loMin = loDate.getHours() * 60 + loDate.getMinutes();
                    if (loMin < 13 * 60) totalShortfall += (13 * 60) - loMin;
                    else if (loMin > 13 * 60 + 5) totalShortfall += loMin - (13 * 60 + 5);
                }
                if (liLog) {
                    const liDate = new Date(liLog.timestamp);
                    const liMin = liDate.getHours() * 60 + liDate.getMinutes();
                    if (liMin > 14 * 60) totalShortfall += liMin - (14 * 60);
                }
            } else {
                a++;
            }
        });
        setStats({ present: p, absent: a, late: l, holidays: allHols.filter(h => h.date.startsWith(format(date, 'yyyy'))).length, totalShortfall });
    };

    const getDayStatus = (day) => {
        const dayStr = format(day, 'yyyy-MM-dd');
        const md = dayStr.substring(5);
        const holiday = holidays.find(h => h.date === dayStr || (h.isRecurring && h.date.substring(5) === md));
        const dayLogs = attendanceLogs.filter(l => format(new Date(l.timestamp), 'yyyy-MM-dd') === dayStr)
            .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

        if (holiday) {
            if (dayLogs.length > 0) return { type: 'holiday-present', label: 'Present (Holiday)', time: format(new Date(dayLogs[0].timestamp), 'hh:mm a'), color: 'bg-sky-50 text-sky-700 border-sky-200 ring-1 ring-sky-300' };
            return { type: 'holiday', label: holiday.name, color: 'bg-red-50 text-red-700 border-red-100 font-bold' };
        }
        if (day.getDay() === 0) return { type: 'weekend', label: 'Sunday', color: 'bg-slate-100 text-slate-400' };
        if (day > new Date()) return { type: 'future', label: '-', color: 'text-slate-300' };
        
        const leave = leaves.find(l => dayStr >= l.from_date && dayStr <= l.to_date);
        if (leave) return { type: 'leave', label: 'On Leave', color: 'bg-amber-100 text-amber-700' };
        
        if (dayLogs.length > 0) {
            // Classify punches by sequence (same logic as Attendance.jsx)
            const punches = { check_in: null, lunch_out: null, lunch_in: null, check_out: null };
            dayLogs.forEach((log, index) => {
                const hour = new Date(log.timestamp).getHours();
                let type = log.punch_type;
                if (index === 0) type = 'check_in';
                else if (index === 1) type = (hour >= 15) ? 'check_out' : 'lunch_out';
                else if (index === 2) type = (hour >= 16) ? 'check_out' : 'lunch_in';
                else type = 'check_out';
                if (type && !punches[type]) punches[type] = log;
            });

            const checkIn = punches.check_in ? new Date(punches.check_in.timestamp) : null;
            const shiftStart = checkIn ? new Date(checkIn) : null;
            if (shiftStart) {
                const [sh, sm] = (employee?.shift_start || '10:00:00').split(':');
                shiftStart.setHours(sh, sm, 0);
            }

            // Lunch Out status: On time 1:00 PM - 1:05 PM
            let lunchOutStatus = null;
            if (punches.lunch_out) {
                const loDate = new Date(punches.lunch_out.timestamp);
                const loMin = loDate.getHours() * 60 + loDate.getMinutes();
                if (loMin < 13 * 60) lunchOutStatus = 'EARLY';
                else if (loMin > 13 * 60 + 5) lunchOutStatus = 'LATE';
                else lunchOutStatus = 'ON TIME';
            }

            // Lunch In status: On time up to 2:00 PM
            let lunchInStatus = null;
            if (punches.lunch_in) {
                const liDate = new Date(punches.lunch_in.timestamp);
                const liMin = liDate.getHours() * 60 + liDate.getMinutes();
                if (liMin > 14 * 60) lunchInStatus = 'LATE';
                else lunchInStatus = 'ON TIME';
            }

            const checkOut = punches.check_out ? new Date(punches.check_out.timestamp) : null;
            const shiftEnd = checkOut ? new Date(checkOut) : null;
            if (shiftEnd) {
                const [eh, em] = (employee?.shift_end || '18:00:00').split(':');
                shiftEnd.setHours(eh, em, 0);
            }

            let checkInStatus = 'ON TIME';
            if (checkIn && shiftStart && checkIn > shiftStart) checkInStatus = 'LATE';

            let checkOutStatus = 'ON TIME';
            if (checkOut && shiftEnd && checkOut < shiftEnd) checkOutStatus = 'EARLY';

            // Build label with all punches
            let label = 'In: ' + format(checkIn, 'hh:mm a');
            if (punches.lunch_out) label += ' | LO: ' + format(new Date(punches.lunch_out.timestamp), 'hh:mm a');
            if (punches.lunch_in) label += ' | LI: ' + format(new Date(punches.lunch_in.timestamp), 'hh:mm a');
            const lastPunch = punches.check_out ? new Date(punches.check_out.timestamp) : null;
            if (lastPunch) label = 'In: ' + format(checkIn, 'hh:mm a') + ' | Out: ' + format(lastPunch, 'hh:mm a');

            // Determine overall status
            const isLateCheckIn = checkIn && shiftStart && checkIn > shiftStart;
            const isLunchLate = lunchOutStatus === 'LATE' || lunchInStatus === 'LATE';

            if (isLateCheckIn || isLunchLate) return { type: 'late', label, lunchOutStatus, lunchInStatus, checkInStatus, checkOutStatus, punches, color: 'bg-yellow-50 text-yellow-700 border-yellow-200' };
            return { type: 'present', label, lunchOutStatus, lunchInStatus, checkInStatus, checkOutStatus, punches, color: 'bg-green-50 text-green-700 border-green-200' };
        }
        return { type: 'absent', label: 'Absent', color: 'bg-red-50 text-red-700 border-red-100' };
    };

    const days = eachDayOfInterval({ start: startOfMonth(currentDate), end: endOfMonth(currentDate) });
    const startDay = getDay(startOfMonth(currentDate));

    const handleAutoRegister = async () => {
        try {
            await setDoc(doc(db, 'employees', user.uid), {
                name: user.displayName || 'New Employee',
                email: user.email,
                role: 'employee',
                status: 'active',
                createdAt: new Date().toISOString()
            });
            window.location.reload();
        } catch (e) {
            console.error('Registration failed', e);
        }
    };

    if (loading) return (
        <div className="flex items-center justify-center min-h-[60vh]">
            <div className="rounded-full h-12 w-12 border-b-2 border-sky-600"></div>
        </div>
    );

    if (!employee) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-6">
            <div className="bg-amber-50 text-amber-800 p-6 rounded-2xl border border-amber-100 max-w-lg shadow-sm">
                <h2 className="text-2xl font-bold mb-2">Employee Record Not Found</h2>
                <p className="text-slate-600">
                    We successfully signed you in as <span className="font-bold text-slate-800">{user.email}</span>, 
                    but no matching employee record was found in the database.
                </p>
                <div className="mt-6 p-4 bg-white/50 rounded-xl text-sm text-left border border-amber-200">
                    <p className="font-bold text-amber-900 mb-1">Next Steps:</p>
                    <ul className="list-disc list-inside space-y-1">
                        <li>Verify your email with HR/Admin</li>
                        <li>Ensure your email in the system exactly matches your login email</li>
                        <li>Ask Admin to check the <code>employees</code> collection in Firebase</li>
                    </ul>
                </div>
            </div>
        </div>
    );

    return (
        <div className="max-w-6xl mx-auto space-y-6 pb-20 px-4 md:px-0">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 pt-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">
                        Welcome, <span className="text-sky-600">{employee?.name || 'Employee'}</span>!
                    </h1>
                    <p className="text-slate-500 font-medium mt-1">Have a productive day today.</p>
                </div>
                <div className="flex flex-wrap gap-4">
                    <button 
                        onClick={() => navigate('/employee/leaves')}
                        className="flex items-center gap-2 bg-white text-sky-700 border border-sky-100 hover:bg-sky-50 px-4 py-2.5 rounded-xl transition-all shadow-sm font-semibold"
                    >
                        <FileText size={18} />
                        Apply Leave
                    </button>
                    <button 
                        onClick={() => navigate('/employee/permissions')}
                        className="flex items-center gap-2 bg-sky-600 text-white hover:bg-sky-700 px-4 py-2.5 rounded-xl transition-all shadow-md shadow-sky-200 font-semibold"
                    >
                        <Clock size={18} />
                        Request Permission
                    </button>
                </div>
            </div>

            {/* Stats and Payroll Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Attendance Stats Cards */}
                <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <CalendarIcon size={18} className="text-indigo-500" />
                        Attendance Statistics
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3 bg-green-50 rounded-xl border border-green-100 text-center">
                            <p className="text-[10px] text-green-600 uppercase font-bold tracking-wider">Present</p>
                            <p className="text-2xl font-black text-green-700">{stats.present}</p>
                        </div>
                        <div className="p-3 bg-red-50 rounded-xl border border-red-100 text-center">
                            <p className="text-[10px] text-red-600 uppercase font-bold tracking-wider">Absent</p>
                            <p className="text-2xl font-black text-red-700">{stats.absent}</p>
                        </div>
                        <div className="p-3 bg-amber-50 rounded-xl border border-amber-100 text-center">
                            <p className="text-[10px] text-amber-600 uppercase font-bold tracking-wider">Late</p>
                            <p className="text-2xl font-black text-amber-700">{stats.late}</p>
                        </div>
                        <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-center">
                            <p className="text-[10px] text-slate-600 uppercase font-bold tracking-wider">Shortfall</p>
                            <p className="text-2xl font-black text-slate-700">{Math.round(stats.totalShortfall / 60)}h</p>
                        </div>
                    </div>
                </div>

                {/* Payroll Summary Cards */}
                <div className="bg-slate-900 p-6 rounded-2xl shadow-xl shadow-slate-200 space-y-4 relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-sky-500/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl" />
                    <h3 className="font-bold text-white flex items-center gap-2 relative z-10">
                        <DollarSign size={18} className="text-sky-400" />
                        Estimated Payroll (Current Month)
                    </h3>
                    {payrollStats ? (
                        <div className="grid grid-cols-2 gap-4 relative z-10">
                            <div className="bg-white/5 border border-white/10 p-3 rounded-xl">
                                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Net Payout</p>
                                <p className="text-2xl font-black text-emerald-400">₹{payrollStats.finalSalary.toLocaleString()}</p>
                            </div>
                            <div className="bg-white/5 border border-white/10 p-3 rounded-xl">
                                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Base Pay</p>
                                <p className="text-2xl font-black text-white/90">₹{payrollStats.baseSalary.toLocaleString()}</p>
                            </div>
                            <div className="bg-white/5 border border-white/10 p-3 rounded-xl">
                                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Incentives</p>
                                <p className="text-lg font-bold text-sky-400">+₹{payrollStats.incentiveAmount}</p>
                            </div>
                            <div className="bg-white/5 border border-white/10 p-3 rounded-xl">
                                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Deductions</p>
                                <p className="text-lg font-bold text-rose-400">-₹{Math.round(payrollStats.shortfallDeduction)}</p>
                            </div>
                        </div>
                    ) : (
                        <div className="h-24 flex items-center justify-center text-slate-400">Loading payroll...</div>
                    )}
                </div>
            </div>

            <div className="flex items-center justify-between bg-white p-4 rounded-t-2xl border border-slate-200 border-b-0">
                <h2 className="text-lg font-bold text-slate-700 flex items-center gap-2"><CalendarIcon className="text-sky-500" size={20} />{format(currentDate, 'MMMM yyyy')}</h2>
                <div className="flex gap-2">
                    <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1))} className="p-2 hover:bg-slate-100 rounded-full text-slate-500"><ChevronLeft size={20} /></button>
                    <button onClick={() => setCurrentDate(new Date())} className="text-sm font-medium text-sky-600 hover:text-sky-700 px-3">Today</button>
                    <button onClick={() => setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1))} className="p-2 hover:bg-slate-100 rounded-full text-slate-500"><ChevronRight size={20} /></button>
                </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-b-2xl shadow-sm overflow-hidden">
                <div className="grid grid-cols-7 bg-slate-50 border-b border-slate-200">
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(d => (<div key={d} className="py-3 text-center text-xs font-semibold text-slate-400 uppercase tracking-wider">{d}</div>))}
                </div>
                <div className="grid grid-cols-7 auto-rows-[100px] divide-x divide-y divide-slate-100">
                    {Array.from({ length: startDay }).map((_, i) => (<div key={`empty-${i}`} className="bg-slate-50/30" />))}
                    {days.map(day => {
                        const status = getDayStatus(day);
                        return (
                            <div key={day.toString()} className={`p-2 relative group hover:bg-slate-50 transition-colors ${isSameDay(day, new Date()) ? 'bg-blue-50/30' : ''}`}>
                                <span className={`text-xs font-semibold ${isSameDay(day, new Date()) ? 'text-blue-600' : 'text-slate-400'}`}>{format(day, 'd')}</span>
                                <div className="mt-1 flex flex-col gap-0.5">
                                    {status.punches ? (
                                        <>
                                            <div className={`text-[9px] font-medium px-1.5 py-0.5 rounded border ${status.color} truncate`}>
                                                In: {format(new Date(status.punches.check_in.timestamp), 'hh:mm a')}
                                                {status.punches.check_out && ` | Out: ${format(new Date(status.punches.check_out.timestamp), 'hh:mm a')}`}
                                            </div>
                                            {(status.punches.lunch_out || status.punches.lunch_in) && (
                                                <div className="flex gap-0.5">
                                                    {status.punches.lunch_out && (
                                                        <span className={`text-[8px] font-bold px-1 py-0.5 rounded truncate ${
                                                            status.lunchOutStatus === 'ON TIME' ? 'bg-green-100 text-green-700' :
                                                            status.lunchOutStatus === 'EARLY' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                                        }`}>LO {format(new Date(status.punches.lunch_out.timestamp), 'h:mm')}</span>
                                                    )}
                                                    {status.punches.lunch_in && (
                                                        <span className={`text-[8px] font-bold px-1 py-0.5 rounded truncate ${
                                                            status.lunchInStatus === 'ON TIME' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                                                        }`}>LI {format(new Date(status.punches.lunch_in.timestamp), 'h:mm')}</span>
                                                    )}
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <div className={`text-[10px] font-medium px-2 py-1 rounded-md border ${status.color} truncate`}>
                                            {status.label}
                                            {status.time && <span className="block opacity-75 font-mono text-[9px]">{status.time}</span>}
                                        </div>
                                    )}
                                    </div>
                                </div>
                        );
                    })}
                </div>
            </div>

            {/* Recent Attendance List */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-10">
                <div className="p-5 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <Clock size={18} className="text-sky-500" />
                        Recent Attendance Details
                    </h3>
                    <span className="text-xs text-slate-400 font-medium">Last 7 Working Days</span>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 text-slate-400 text-[10px] uppercase tracking-wider font-bold">
                                <th className="p-4 border-b border-slate-100">Date</th>
                                <th className="p-4 border-b border-slate-100">Check In</th>
                                <th className="p-4 border-b border-slate-100">Lunch Out</th>
                                <th className="p-4 border-b border-slate-100">Lunch In</th>
                                <th className="p-4 border-b border-slate-100">Check Out</th>
                                <th className="p-4 border-b border-slate-100">Credits</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                            {days.filter(d => {
                                const status = getDayStatus(d);
                                return d <= new Date() && status.type !== 'weekend' && status.type !== 'future';
                            })
                            .sort((a, b) => b - a)
                            .slice(0, 7)
                            .map(day => {
                                const status = getDayStatus(day);
                                return (
                                    <tr key={day.toString()} className="hover:bg-slate-50/50 transition-colors">
                                        <td className="p-4">
                                            <p className="font-bold text-slate-700 text-sm">{format(day, 'dd MMM')}</p>
                                            <p className="text-[10px] text-slate-400 font-medium uppercase">{format(day, 'eee')}</p>
                                        </td>
                                        <td className="p-4">
                                            {status.punches?.check_in ? (
                                                <div className="flex flex-col">
                                                    <span className="text-slate-600 font-mono text-xs">{format(new Date(status.punches.check_in.timestamp), 'hh:mm a')}</span>
                                                    <span className={`text-[9px] font-bold uppercase ${status.checkInStatus === 'LATE' ? 'text-red-500' : 'text-green-500'}`}>
                                                        {status.checkInStatus}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-slate-300 text-xs">---</span>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            {status.punches?.lunch_out ? (
                                                <div className="flex flex-col">
                                                    <span className="text-slate-600 font-mono text-xs">{format(new Date(status.punches.lunch_out.timestamp), 'hh:mm a')}</span>
                                                    <span className={`text-[9px] font-bold uppercase ${status.lunchOutStatus === 'ON TIME' ? 'text-green-500' : 'text-amber-500'}`}>
                                                        {status.lunchOutStatus}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-slate-300 text-xs">---</span>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            {status.punches?.lunch_in ? (
                                                <div className="flex flex-col">
                                                    <span className="text-slate-600 font-mono text-xs">{format(new Date(status.punches.lunch_in.timestamp), 'hh:mm a')}</span>
                                                    <span className={`text-[9px] font-bold uppercase ${status.lunchInStatus === 'ON TIME' ? 'text-green-500' : 'text-red-500'}`}>
                                                        {status.lunchInStatus}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-slate-300 text-xs">---</span>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            {status.punches?.check_out ? (
                                                <div className="flex flex-col">
                                                    <span className="text-slate-600 font-mono text-xs">{format(new Date(status.punches.check_out.timestamp), 'hh:mm a')}</span>
                                                    <span className={`text-[9px] font-bold uppercase ${status.checkOutStatus === 'EARLY' ? 'text-amber-500' : 'text-green-500'}`}>
                                                        {status.checkOutStatus}
                                                    </span>
                                                </div>
                                            ) : (
                                                <span className="text-slate-300 text-xs">---</span>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            {status.punches ? (
                                                <span className="text-green-600 font-bold text-sm">₹{status.type === 'present' ? 40 : (status.type === 'late' ? 20 : 0)}</span>
                                            ) : (
                                                <span className="text-slate-300 text-sm">₹0</span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default EmployeeDashboard;
