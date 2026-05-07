import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, getDoc, addDoc, updateDoc, deleteDoc, doc, orderBy, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { format } from 'date-fns';
import { Search, Plus, Edit2, Trash2, X } from 'lucide-react';
import { useAuth } from '../lib/auth';
const cn = (...classes) => classes.filter(Boolean).join(' ');

const Attendance = () => {
    const { role, user, branchId } = useAuth();
    const [logs, setLogs] = useState([]);
    const [employees, setEmployees] = useState({});
    const [branches, setBranches] = useState({});
    const [loading, setLoading] = useState(true);
    const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [searchTerm, setSearchTerm] = useState('');
    const [holidayName, setHolidayName] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingLog, setEditingLog] = useState(null);
    const [employeesList, setEmployeesList] = useState([]);
    const [formData, setFormData] = useState({
        device_user_id: '', date: format(new Date(), 'yyyy-MM-dd'),
        time: format(new Date(), 'HH:mm:ss'), punch_type: 'check_in'
    });

    const isAdminView = role === 'superadmin' || role === 'admin' || role === 'manager' || role === 'branch_admin';
    const isReadOnly = role === 'manager'; // Manager can only view, not edit

    useEffect(() => { if (user) fetchData(); }, [selectedDate, user]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // Fetch branches for mapping (Only for non-employees if possible, but keep fallback)
            const bMap = {};
            if (role !== 'employee') {
                try {
                    const branchSnap = await getDocs(collection(db, 'branches'));
                    branchSnap.docs.forEach(d => { bMap[d.id] = d.data().name; });
                } catch (bErr) {
                    console.warn('[ATTENDANCE] Could not fetch branches:', bErr.message);
                }
            }
            setBranches(bMap);

            // Fetch employees for mapping (Only for non-employees, as employees usually lack access to full list)
            let empMap = {};
            let empData = [];
            let currentUserDeviceId = null;

            if (role !== 'employee') {
                let empConstraints = [];
                if (role === 'branch_admin' && branchId) empConstraints.push(where('branch_id', '==', branchId));
                const empSnap = await getDocs(empConstraints.length > 0 ? query(collection(db, 'employees'), ...empConstraints) : collection(db, 'employees'));
                empData = empSnap.docs.map(d => ({ id: d.id, ...d.data() }));
                setEmployeesList(empData);
                empData.forEach(emp => { if (emp.device_user_id) empMap[emp.device_user_id] = emp; });
            } else {
                // For employees, just use their own record
                const empDoc = await getDoc(doc(db, 'employees', user.uid));
                if (empDoc.exists()) {
                    const emp = { id: empDoc.id, ...empDoc.data() };
                    currentUserDeviceId = emp.device_user_id;
                    empMap[emp.device_user_id] = emp;
                    setEmployeesList([emp]);
                }
            }
            setEmployees(empMap);

            // Fetch logs for the selected date
            const start = new Date(selectedDate);
            if (isNaN(start.getTime())) {
                console.error('Invalid start date:', selectedDate);
                setLoading(false);
                return;
            }
            start.setHours(0, 0, 0, 0);
            const end = new Date(selectedDate);
            end.setHours(23, 59, 59, 999);

            let logs = [];
            const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8081';

            if (role === 'employee') {
                try {
                    const response = await fetch(`${API_BASE}/api/logs/${currentUserDeviceId}?startISO=${start.toISOString()}&endISO=${end.toISOString()}`);
                    if (response.ok) {
                        logs = await response.json();
                    } else {
                        throw new Error('API failed');
                    }
                } catch (e) {
                    console.warn('Backend API unreachable, falling back to direct Firestore fetch');
                    const logConstraints = [
                        where('device_user_id', '==', Number(currentUserDeviceId)),
                        where('timestamp', '>=', start.toISOString()),
                        where('timestamp', '<=', end.toISOString()),
                        orderBy('timestamp', 'asc')
                    ];
                    const logSnap = await getDocs(query(collection(db, 'attendance_logs'), ...logConstraints));
                    logs = logSnap.docs.map(d => ({ id: d.id, ...d.data() }));
                }
            } else if (role === 'branch_admin' && branchId) {
                const logConstraints = [
                    where('branch_id', '==', branchId),
                    where('timestamp', '>=', start.toISOString()),
                    where('timestamp', '<=', end.toISOString()),
                    orderBy('timestamp', 'asc')
                ];
                const logSnap = await getDocs(query(collection(db, 'attendance_logs'), ...logConstraints));
                logs = logSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            } else {
                const logConstraints = [where('timestamp', '>=', start.toISOString()), where('timestamp', '<=', end.toISOString()), orderBy('timestamp', 'asc')];
                const logSnap = await getDocs(query(collection(db, 'attendance_logs'), ...logConstraints));
                logs = logSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            }
            
            let logData = logs.filter(l => !l.ignored).sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

            // Secondary safety filter (optional since API already filters)
            if (role === 'employee' && currentUserDeviceId) {
                const targetId = Number(currentUserDeviceId);
                logData = logData.filter(l => Number(l.device_user_id) === targetId);
            } else if (role === 'branch_admin' && branchId) {
                logData = logData.filter(l => l.branch_id === branchId);
            }

            // Fetch Holiday Status
            const holsSnap = await getDocs(collection(db, 'holidays'));
            const monthDay = selectedDate.substring(5);
            const todayHoliday = holsSnap.docs.find(d => {
                const h = d.data();
                return h.date === selectedDate || (h.isRecurring && h.date.substring(5) === monthDay);
            });
            setHolidayName(todayHoliday ? todayHoliday.data().name : null);

            // Group logs by employee
            const grouped = {};
            logData.forEach(log => {
                const devId = log.device_user_id;
                if (!grouped[devId]) grouped[devId] = { checkIns: [], checkOuts: [], lunchIns: [], lunchOuts: [], raw: [] };
                grouped[devId].raw.push(log);
                if (log.punch_type === 'check_in') grouped[devId].checkIns.push(log);
                else if (log.punch_type === 'check_out') grouped[devId].checkOuts.push(log);
                else if (log.punch_type === 'lunch_in') grouped[devId].lunchIns.push(log);
                else if (log.punch_type === 'lunch_out') grouped[devId].lunchOuts.push(log);
            });

            const processedLogs = Object.entries(grouped).map(([devId, data]) => {
                const emp = empMap[Number(devId)] || empMap[devId];

                const sortedPunches = [...data.raw].sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

                const punches = {
                    check_in: null,
                    lunch_out: null,
                    lunch_in: null,
                    check_out: null
                };


                sortedPunches.forEach((log, index) => {
                    const timeDate = new Date(log.timestamp);
                    const hour = timeDate.getHours();

                    let type = log.punch_type;

                    // Re-classify based on sequence for consistent UI
                    if (index === 0) type = 'check_in';
                    else if (index === 1) {
                        type = (hour >= 15) ? 'check_out' : 'lunch_out';
                    } else if (index === 2) {
                        type = (hour >= 16) ? 'check_out' : 'lunch_in';
                    } else {
                        type = 'check_out';
                    }

                    if (type && !punches[type]) {
                        punches[type] = log;
                    }
                });

                const createPunchObj = (log, targetTimeStr, isAfter = true, type = 'shift') => {
                    if (!log) return null;
                    const logDate = new Date(log.timestamp);
                    const target = new Date(selectedDate);
                    const [th, tm] = targetTimeStr.split(':').map(Number);
                    target.setHours(th, tm, 0);
                    // Compare at minute precision only — ignore seconds on both sides
                    const logDateNoSec = new Date(logDate);
                    logDateNoSec.setSeconds(0, 0);


                    if (type === 'lunch_out') {
                        // For Lunch Out: On time is 1:00 PM to 1:05 PM
                        const minutes = logDate.getHours() * 60 + logDate.getMinutes();
                        if (minutes < 13 * 60) return { ...log, status: 'EARLY' };
                        if (minutes > 13 * 60 + 5) return { ...log, status: 'LATE' };
                        return { ...log, status: 'ON TIME' };
                    }
                    if (type === 'lunch_in') {
                        // For Lunch In: On time if at or before 2:00 PM, Late if after 2:00 PM
                        const minutes = logDate.getHours() * 60 + logDate.getMinutes();
                        if (minutes > 14 * 60) return { ...log, status: 'LATE' };
                        return { ...log, status: 'ON TIME' };
                    }

                    const isOnTime = isAfter ? logDateNoSec >= target : logDateNoSec <= target;

                    const status = isOnTime ? 'ON TIME' : (isAfter ? 'EARLY' : 'LATE');
                    return { id: log.id, timestamp: log.timestamp, isOnTime, ...log, status };
                };

                const shiftStartStr = emp?.shift_start || '10:00:00';
                const firstIn = createPunchObj(punches.check_in, shiftStartStr, false);

                const shiftEndStr = emp?.shift_end || '18:00:00';
                const lastOut = createPunchObj(punches.check_out, shiftEndStr, true);
                
                const lunchOut = createPunchObj(punches.lunch_out, '13:00:00', false, 'lunch_out');
                const lunchIn = createPunchObj(punches.lunch_in, '14:00:00', true, 'lunch_in');

                // Calculate Daily Credits (₹10 per on-time punch)
                let credits = 0;
                if (firstIn?.status === 'ON TIME') credits += 10;
                if (lastOut?.status === 'ON TIME') credits += 10;
                if (lunchOut?.status === 'ON TIME') credits += 10;
                if (lunchIn?.status === 'ON TIME') credits += 10;

                return {
                    device_user_id: devId,
                    employee: emp || null,
                    firstIn,
                    lastOut,
                    lunchIn,
                    lunchOut,
                    credits,
                    raw: data.raw
                };
            });

            setLogs(processedLogs);
        } catch (error) {
            console.error('Error fetching attendance data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAddLog = async (e) => {
        e.preventDefault();
        try {
            const timestamp = new Date(`${formData.date}T${formData.time}`);
            const emp = employeesList.find(em => String(em.device_user_id) === String(formData.device_user_id));
            const logData = {
                device_user_id: Number(formData.device_user_id),
                timestamp: timestamp.toISOString(),
                punch_type: formData.punch_type,
                branch_id: emp?.branch_id || null,
                source: 'manual'
            };
            if (editingLog) {
                await updateDoc(doc(db, 'attendance_logs', editingLog.id), logData);
                alert('Log updated!');
            } else {
                await addDoc(collection(db, 'attendance_logs'), logData);
                alert('Log added!');
            }
            setIsModalOpen(false);
            setEditingLog(null);
            fetchData();
        } catch (error) { alert('Error: ' + error.message); }
    };

    const handleDeleteLog = async (logId) => {
        if (!window.confirm('Delete this log?')) return;
        try {
            await deleteDoc(doc(db, 'attendance_logs', logId));
            fetchData();
        } catch (error) { alert('Error deleting log: ' + error.message); }
    };

    const handleDeleteRow = async (rawLogs) => {
        if (!rawLogs || rawLogs.length === 0) return;
        if (!window.confirm(`Delete all ${rawLogs.length} punches for this employee?`)) return;
        
        try {
            const batch = writeBatch(db);
            rawLogs.forEach(log => {
                batch.delete(doc(db, 'attendance_logs', log.id));
            });
            await batch.commit();
            alert('Attendance row deleted successfully');
            fetchData();
        } catch (error) {
            alert('Error deleting row: ' + error.message);
        }
    };

    const filteredLogs = logs.filter(entry => {
        if (!searchTerm) return true;
        const empName = entry.employee?.name?.toLowerCase() || '';
        return empName.includes(searchTerm.toLowerCase()) || String(entry.device_user_id).includes(searchTerm);
    });


    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800">Attendance</h1>
                    {holidayName && <p className="text-sm text-red-500 font-medium mt-1">🎉 Today is a holiday: {holidayName}</p>}
                </div>
                <div className="flex flex-wrap gap-3 items-center">
                    <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input type="text" placeholder="Search employee..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                    </div>
                    <input type="date" value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} className="px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                    {isAdminView && !isReadOnly && (
                        <button onClick={() => { setEditingLog(null); setFormData({ device_user_id: '', date: selectedDate, time: format(new Date(), 'HH:mm:ss'), punch_type: 'check_in' }); setIsModalOpen(true); }} className="flex items-center space-x-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-lg transition-colors shadow-sm text-sm">
                            <Plus size={18} /><span>Add Log</span>
                        </button>
                    )}
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-sky-50/50 border-b border-sky-100">
                                <th className="p-4 font-semibold text-sky-900 text-sm">Employee</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Branch</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Check In</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Lunch Out</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Lunch In</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Check Out</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Credits</th>
                                {isAdminView && !isReadOnly && <th className="p-4 font-semibold text-sky-900 text-sm text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="6" className="p-8 text-center text-slate-400 text-sm">Loading attendance...</td></tr>
                            ) : filteredLogs.length === 0 ? (
                                <tr><td colSpan="6" className="p-8 text-center text-slate-400 text-sm">No attendance records for {selectedDate}.</td></tr>
                            ) : (
                                filteredLogs.map((entry, idx) => (
                                    <tr key={idx} className="border-b border-sky-50/30 hover:bg-sky-50/50 transition-colors">
                                        <td className="p-4">
                                            <div className="flex items-center space-x-3">
                                                <div className="h-8 w-8 rounded-full bg-sky-100 flex items-center justify-center text-sky-600 font-bold text-xs">
                                                    {entry.employee?.name?.charAt(0) || '?'}
                                                </div>
                                                <div>
                                                    <p className="font-medium text-slate-900">{entry.employee?.name || 'Unknown'}</p>
                                                    <p className="text-xs text-slate-400">ID: {entry.device_user_id}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4 text-slate-500 text-sm">{branches[entry.employee?.branch_id] || '-'}</td>
                                        <td className="p-4">
                                            {entry.firstIn ? (
                                                <div className="flex flex-col space-y-1">
                                                    <div className="flex items-center space-x-2">
                                                        <span className="text-slate-600 font-mono text-sm">{format(new Date(entry.firstIn.timestamp), 'hh:mm a')}</span>
                                                        {isAdminView && !isReadOnly && (
                                                            <div className="flex space-x-1">
                                                                <button onClick={() => { setEditingLog(entry.firstIn); setFormData({ device_user_id: entry.firstIn.device_user_id, date: format(new Date(entry.firstIn.timestamp), 'yyyy-MM-dd'), time: format(new Date(entry.firstIn.timestamp), 'HH:mm:ss'), punch_type: entry.firstIn.punch_type }); setIsModalOpen(true); }} className="p-1 text-slate-400 hover:text-blue-600 transition-colors"><Edit2 size={12} /></button>
                                                                <button onClick={() => handleDeleteLog(entry.firstIn.id)} className="p-1 text-slate-400 hover:text-red-600 transition-colors"><Trash2 size={12} /></button>
                                                            </div>
                                                        )}
                                                    </div>
                                                     <span className={cn("text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border inline-block w-fit",
                                                        entry.firstIn.status === 'ON TIME' ? "bg-green-50 text-green-600 border-green-100" : 
                                                        entry.firstIn.status === 'LATE' ? "bg-red-50 text-red-600 border-red-100" : "bg-amber-50 text-amber-600 border-amber-100")}>
                                                        {entry.firstIn.status}
                                                    </span>
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td className="p-4">
                                            {entry.lunchOut ? (
                                                <div className="flex flex-col space-y-1">
                                                    <div className="flex items-center space-x-2">
                                                        <span className="text-slate-600 font-mono text-sm">{format(new Date(entry.lunchOut.timestamp), 'hh:mm a')}</span>
                                                        {isAdminView && !isReadOnly && (
                                                            <div className="flex space-x-1">
                                                                <button onClick={() => { setEditingLog(entry.lunchOut); setFormData({ device_user_id: entry.lunchOut.device_user_id, date: format(new Date(entry.lunchOut.timestamp), 'yyyy-MM-dd'), time: format(new Date(entry.lunchOut.timestamp), 'HH:mm:ss'), punch_type: entry.lunchOut.punch_type }); setIsModalOpen(true); }} className="p-1 text-slate-400 hover:text-blue-600 transition-colors"><Edit2 size={12} /></button>
                                                                <button onClick={() => handleDeleteLog(entry.lunchOut.id)} className="p-1 text-slate-400 hover:text-red-600 transition-colors"><Trash2 size={12} /></button>
                                                            </div>
                                                        )}
                                                    </div>
                                                    {entry.lunchOut.status && (
                                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                                            entry.lunchOut.status === 'ON TIME' ? 'bg-green-100 text-green-700' :
                                                            entry.lunchOut.status === 'EARLY' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                                        }`}>
                                                            {entry.lunchOut.status}
                                                        </span>
                                                    )}
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td className="p-4">
                                            {entry.lunchIn ? (
                                                <div className="flex flex-col space-y-1">
                                                    <div className="flex items-center space-x-2">
                                                        <span className="text-slate-600 font-mono text-sm">{format(new Date(entry.lunchIn.timestamp), 'hh:mm a')}</span>
                                                        {isAdminView && !isReadOnly && (
                                                            <div className="flex space-x-1">
                                                                <button onClick={() => { setEditingLog(entry.lunchIn); setFormData({ device_user_id: entry.lunchIn.device_user_id, date: format(new Date(entry.lunchIn.timestamp), 'yyyy-MM-dd'), time: format(new Date(entry.lunchIn.timestamp), 'HH:mm:ss'), punch_type: entry.lunchIn.punch_type }); setIsModalOpen(true); }} className="p-1 text-slate-400 hover:text-blue-600 transition-colors"><Edit2 size={12} /></button>
                                                                <button onClick={() => handleDeleteLog(entry.lunchIn.id)} className="p-1 text-slate-400 hover:text-red-600 transition-colors"><Trash2 size={12} /></button>
                                                            </div>
                                                        )}
                                                    </div>
                                                    {entry.lunchIn.status && (
                                                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                                                            entry.lunchIn.status === 'ON TIME' ? 'bg-green-100 text-green-700' :
                                                            entry.lunchIn.status === 'EARLY' ? 'bg-amber-100 text-amber-700' : 'bg-red-100 text-red-700'
                                                        }`}>
                                                            {entry.lunchIn.status}
                                                        </span>
                                                    )}
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td className="p-4">
                                            {entry.lastOut ? (
                                                <div className="flex flex-col space-y-1">
                                                    <div className="flex items-center space-x-2">
                                                        <span className="text-slate-600 font-mono text-sm">{format(new Date(entry.lastOut.timestamp), 'hh:mm a')}</span>
                                                        {isAdminView && !isReadOnly && (
                                                            <div className="flex space-x-1">
                                                                <button onClick={() => { setEditingLog(entry.lastOut); setFormData({ device_user_id: entry.lastOut.device_user_id, date: format(new Date(entry.lastOut.timestamp), 'yyyy-MM-dd'), time: format(new Date(entry.lastOut.timestamp), 'HH:mm:ss'), punch_type: entry.lastOut.punch_type }); setIsModalOpen(true); }} className="p-1 text-slate-400 hover:text-blue-600 transition-colors"><Edit2 size={12} /></button>
                                                                <button onClick={() => handleDeleteLog(entry.lastOut.id)} className="p-1 text-slate-400 hover:text-red-600 transition-colors"><Trash2 size={12} /></button>
                                                            </div>
                                                        )}
                                                    </div>
                                                     <span className={cn("text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded border inline-block w-fit",
                                                        entry.lastOut.status === 'ON TIME' ? "bg-green-50 text-green-600 border-green-100" : 
                                                        entry.lastOut.status === 'EARLY' ? "bg-amber-50 text-amber-600 border-amber-100" : "bg-red-50 text-red-600 border-red-100")}>
                                                        {entry.lastOut.status}
                                                    </span>
                                                </div>
                                            ) : '-'}
                                        </td>
                                        <td className="p-4">
                                            {entry.credits > 0 ? (
                                                <span className="text-green-600 font-bold text-sm">₹{entry.credits}</span>
                                            ) : (
                                                <span className="text-slate-300 text-sm">-</span>
                                            )}
                                        </td>
                                        {isAdminView && !isReadOnly && (
                                            <td className="p-4 text-right">
                                                <div className="flex space-x-1 justify-end">
                                                    <button 
                                                        onClick={() => handleDeleteRow(entry.raw)} 
                                                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                        title="Delete entire row"
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                </div>
                                            </td>
                                        )}
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-md">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold text-sky-900">{editingLog ? 'Edit Log' : 'Add Attendance Log'}</h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600"><X size={24} /></button>
                        </div>
                        <form onSubmit={handleAddLog} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Employee</label>
                                <select required value={formData.device_user_id} onChange={(e) => setFormData({ ...formData, device_user_id: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500">
                                    <option value="">Select Employee</option>
                                    {employeesList.map(emp => (<option key={emp.id} value={emp.device_user_id}>{emp.name} (ID: {emp.device_user_id})</option>))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Date</label>
                                <input type="date" required value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Time</label>
                                <input type="time" required value={formData.time?.substring(0, 5)} onChange={(e) => setFormData({ ...formData, time: e.target.value + ':00' })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Punch Type</label>
                                <select value={formData.punch_type} onChange={(e) => setFormData({ ...formData, punch_type: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500">
                                    <option value="check_in">Check In</option>
                                    <option value="lunch_out">Lunch Out</option>
                                    <option value="lunch_in">Lunch In</option>
                                    <option value="check_out">Check Out</option>
                                </select>
                            </div>
                            <div className="flex justify-end space-x-3 pt-4">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg">Cancel</button>
                                <button type="submit" className="px-6 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-medium">Save</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Attendance;
