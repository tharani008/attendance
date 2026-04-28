import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, updateDoc, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { MapPin, Users, Clock, ArrowLeft, Building2, Calendar, Edit, Trash2, X, Plus, Calendar as CalendarIcon, XCircle, Edit2 } from 'lucide-react';
import AttendanceCalendar from '../components/AttendanceCalendar';
import { format } from 'date-fns';
import { cn } from '../lib/utils';

const BranchDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [branch, setBranch] = useState(null);
    const [employees, setEmployees] = useState([]);
    const [processedLogs, setProcessedLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editFormData, setEditFormData] = useState({ name: '', location: '' });
    const [isSaving, setIsSaving] = useState(false);

    // Employee management states
    const [branches, setBranches] = useState({});
    const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
    const [isCalendarOpen, setIsCalendarOpen] = useState(false);
    const [selectedEmployeeForCalendar, setSelectedEmployeeForCalendar] = useState(null);
    const [employeeFormData, setEmployeeFormData] = useState({
        name: '', email: '', device_user_id: null, department: '', salary: '',
        salary_type: 'Monthly', allowed_leaves: '', shift_start: '10:00:00',
        shift_end: '18:00:00', rfid: '', role: 'employee', branch_id: ''
    });
    const [editingEmployeeId, setEditingEmployeeId] = useState(null);

    // Individual log editing states
    const [isLogModalOpen, setIsLogModalOpen] = useState(false);
    const [editingLog, setEditingLog] = useState(null);
    const [logFormData, setLogFormData] = useState({
        device_user_id: '',
        date: format(new Date(), 'yyyy-MM-dd'),
        time: format(new Date(), 'HH:mm:ss'),
        punch_type: 'check_in'
    });

    useEffect(() => {
        if (id) {
            fetchBranchData();
        }
    }, [id, selectedDate]);

    const fetchBranchData = async () => {
        try {
            setLoading(true);

            // 0. Fetch Branches for the modal
            const bSnap = await getDocs(collection(db, 'branches'));
            const bMap = {};
            bSnap.docs.forEach(d => { bMap[d.id] = d.data().name; });
            setBranches(bMap);

            // 1. Fetch Branch Info
            const branchSnap = await getDocs(query(collection(db, 'branches'), where('__name__', '==', id)));
            if (branchSnap.empty) throw new Error('Branch not found');
            const branchData = { id: branchSnap.docs[0].id, ...branchSnap.docs[0].data() };
            setBranch(branchData);

            // 2. Fetch Employees for this branch
            const empSnap = await getDocs(query(collection(db, 'employees'), where('branch_id', '==', id)));
            const empData = empSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.name.localeCompare(b.name));
            setEmployees(empData);

            const empMap = {};
            empData.forEach(emp => { if (emp.device_user_id) empMap[String(emp.device_user_id)] = emp; });

            // 3. Fetch Attendance Logs for the branch (filter date in memory to avoid index requirements)
            const logSnap = await getDocs(query(
                collection(db, 'attendance_logs'),
                where('branch_id', '==', id)
            ));

            const logData = logSnap.docs
                .map(d => ({ id: d.id, ...d.data() }))
                .filter(log => log.timestamp && log.timestamp.substring(0, 10) === selectedDate)
                .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

            processAttendanceData(logData, empMap);
        } catch (error) {
            console.error('Error fetching branch details:', error);
        } finally {
            setLoading(false);
        }
    };

    const processAttendanceData = (rawLogs, empMap) => {
        const groups = {};

        // Initialize groups with all employees in the branch
        Object.values(empMap).forEach(emp => {
            groups[String(emp.device_user_id)] = {
                employee: emp,
                punchesList: []
            };
        });

        // Add logs to groups
        rawLogs.forEach(log => {
            const uid = String(log.device_user_id);
            if (groups[uid]) {
                groups[uid].punchesList.push(log);
            }
        });

        const processed = Object.values(groups).map(group => {
            const sortedPunches = group.punchesList.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

            const punches = {
                check_in: null,
                lunch_out: null,
                lunch_in: null,
                check_out: null
            };

            sortedPunches.forEach((log, index) => {
                const timeDate = new Date(log.timestamp);
                const hour = timeDate.getHours();
                const minutes = timeDate.getMinutes();
                // Lunch window: 1:00 PM (13:00) to 2:30 PM (14:30)
                const isLunchWindow = (hour === 13) || (hour === 14 && minutes < 30);

                let type = log.punch_type;

                // Handle default 'check_in' assigned by devices/ADMS when there's actually a sequence
                if (!type || (type === 'check_in' && index > 0)) {
                    if (isLunchWindow) {
                        if (!punches.lunch_out) type = 'lunch_out';
                        else if (!punches.lunch_in) type = 'lunch_in';
                        else type = 'check_out';
                    } else {
                        type = 'check_out';
                    }
                }

                if (type) {
                    if (type === 'lunch_out' && punches.check_in && timeDate - new Date(punches.check_in.timestamp) < 30 * 60 * 1000) return;
                    if (type === 'lunch_in' && punches.lunch_out && timeDate - new Date(punches.lunch_out.timestamp) < 30 * 60 * 1000) return;
                    if (type === 'check_out' && punches.lunch_in && timeDate - new Date(punches.lunch_in.timestamp) < 30 * 60 * 1000) return;
                    if (type === 'check_out' && punches.lunch_out && timeDate - new Date(punches.lunch_out.timestamp) < 30 * 60 * 1000) return;

                    if (type === 'check_out') {
                        // Smart Heuristic: If this check_out is within 30 minutes of check_in, it's likely a double punch
                        if (punches.check_in) {
                            const diffMs = timeDate - new Date(punches.check_in.timestamp);
                            if (diffMs < 30 * 60 * 1000) return; // Skip this log for display
                        }

                        if (!punches.check_out || timeDate > new Date(punches.check_out.timestamp)) {
                            punches.check_out = createPunchObj(log, type, group.employee);
                        }
                    } else if (type === 'check_in') {
                        if (!punches.check_in || timeDate < new Date(punches.check_in.timestamp)) {
                            punches.check_in = createPunchObj(log, type, group.employee);
                        }
                    } else if (!punches[type]) {
                        punches[type] = createPunchObj(log, type, group.employee);
                    }
                }
            });

            return {
                id: group.employee.id,
                employee: group.employee,
                punches
            };
        });

        setProcessedLogs(processed.sort((a, b) => a.employee.name.localeCompare(b.employee.name)));
    };

    const createPunchObj = (log, type, employee) => {
        const timeDate = new Date(log.timestamp);
        let status = null;
        let method = 'ADMS';
        const mode = log.verify_mode;

        if (mode === 1) method = 'Finger';
        else if (mode === 4 || mode === 2) method = 'RFID';
        else if (mode === 15 || mode === 25) method = 'MFA';

        if (type === 'check_in' && employee.shift_start) {
            const [sH, sM] = employee.shift_start.split(':').map(Number);
            const shiftTime = new Date(timeDate);
            shiftTime.setHours(sH, sM, 0, 0);
            if (timeDate > shiftTime) status = 'Late';
            else status = 'On Time';
        }

        return {
            ...log,
            time: format(timeDate, 'hh:mm a'),
            status,
            method
        };
    };

    const handleEditOpen = () => {
        setEditFormData({
            name: branch.name || '',
            location: branch.location || ''
        });
        setIsEditModalOpen(true);
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            await updateDoc(doc(db, 'branches', id), editFormData);
            setIsEditModalOpen(false);
            fetchBranchData();
            alert('Branch details updated successfully!');
        } catch (error) {
            alert('Error updating branch: ' + error.message);
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async () => {
        const count = employees.length;
        const msg = count > 0
            ? `Warning: This branch has ${count} employees assigned. Deleting will leave them without a branch. Continue deleting "${branch.name}"?`
            : `Are you sure you want to delete the branch "${branch.name}"?`;
        if (!window.confirm(msg)) return;
        try {
            await deleteDoc(doc(db, 'branches', id));
            navigate('/admin/devices');
        } catch (error) {
            alert('Error deleting branch: ' + error.message);
        }
    };

    // Employee specific handlers
    const handleEditEmployee = (emp) => {
        setEditingEmployeeId(emp.id);
        setEmployeeFormData({
            name: emp.name, email: emp.email || '', device_user_id: emp.device_user_id,
            department: emp.department, salary: emp.salary, salary_type: emp.salary_type,
            allowed_leaves: emp.allowed_leaves, shift_start: emp.shift_start,
            shift_end: emp.shift_end, rfid: emp.rfid || '', role: emp.role || 'employee',
            branch_id: emp.branch_id
        });
        setIsEmployeeModalOpen(true);
    };

    const handleDeleteEmployee = async (empId) => {
        if (!window.confirm('Are you sure you want to delete this employee?')) return;
        try {
            await deleteDoc(doc(db, 'employees', empId));
            alert('Employee deleted successfully!');
            fetchBranchData();
        } catch (error) {
            console.error('Error deleting employee:', error);
            alert('Error deleting employee');
        }
    };

    const handleEmployeeSubmit = async (e) => {
        e.preventDefault();
        try {
            const submissionData = {
                name: employeeFormData.name,
                email: employeeFormData.email?.toLowerCase(),
                device_user_id: employeeFormData.device_user_id ? Number(employeeFormData.device_user_id) : null,
                department: employeeFormData.department,
                salary: employeeFormData.salary || 0,
                salary_type: employeeFormData.salary_type || 'Monthly',
                allowed_leaves: employeeFormData.allowed_leaves || 0,
                shift_start: employeeFormData.shift_start || '10:00:00',
                shift_end: employeeFormData.shift_end || '18:00:00',
                rfid: employeeFormData.rfid || '',
                role: employeeFormData.role || 'employee',
                branch_id: employeeFormData.branch_id || id
            };

            if (editingEmployeeId) {
                // If email changed, update Firebase Auth login email too
                const existingEmp = employees.find(e => e.id === editingEmployeeId);
                const oldEmail = existingEmp?.email?.toLowerCase().trim();
                const newEmail = submissionData.email?.toLowerCase().trim();
                if (oldEmail && newEmail && oldEmail !== newEmail) {
                    try {
                        const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
                        const authRes = await fetch(`${apiUrl}/api/update-auth-email`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ oldEmail, newEmail })
                        });
                        const authData = await authRes.json();
                        if (!authRes.ok) {
                            console.warn('[Auth Update] Warning:', authData.error);
                        } else {
                            console.log('[Auth Update] Success:', authData.message || 'Email updated in Auth');
                        }
                    } catch (authErr) {
                        console.warn('[Auth Update] Could not update Auth email:', authErr.message);
                    }
                }
                await updateDoc(doc(db, 'employees', editingEmployeeId), submissionData);
                alert('Employee updated successfully!');
            }
            setIsEmployeeModalOpen(false);
            setEditingEmployeeId(null);
            fetchBranchData();
        } catch (error) {
            console.error('Error saving employee:', error);
            alert('Error saving employee: ' + error.message);
        }
    };

    const handleViewCalendar = (employee) => {
        setSelectedEmployeeForCalendar(employee);
        setIsCalendarOpen(true);
    };

    // Attendance log handlers
    const handleEditLog = (log) => {
        setEditingLog(log);
        const logDate = new Date(log.timestamp);
        setLogFormData({
            device_user_id: log.device_user_id,
            date: format(logDate, 'yyyy-MM-dd'),
            time: format(logDate, 'HH:mm:ss'),
            punch_type: log.punch_type || 'check_in'
        });
        setIsLogModalOpen(true);
    };

    const handleDeleteLog = async (logId) => {
        if (!window.confirm('Are you sure you want to delete this attendance log?')) return;
        try {
            await deleteDoc(doc(db, 'attendance_logs', logId));
            alert('Log deleted successfully!');
            fetchBranchData();
        } catch (error) {
            console.error('Error deleting log:', error);
            alert('Error deleting log');
        }
    };

    const handleLogSubmit = async (e) => {
        e.preventDefault();
        try {
            const timestamp = new Date(`${logFormData.date}T${logFormData.time}`);
            const logUpdateData = {
                timestamp: timestamp.toISOString(),
                punch_type: logFormData.punch_type
            };

            await updateDoc(doc(db, 'attendance_logs', editingLog.id), logUpdateData);
            alert('Attendance log updated!');
            setIsLogModalOpen(false);
            setEditingLog(null);
            fetchBranchData();
        } catch (error) {
            console.error('Error updating log:', error);
            alert('Error updating log: ' + error.message);
        }
    };

    if (loading && !branch) return <div className="p-8 text-center text-slate-500">Loading branch details...</div>;
    if (!branch) return <div className="p-8 text-center text-slate-500">Branch not found.</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center space-x-2 text-slate-500 hover:text-sky-600 transition-colors"
                >
                    <ArrowLeft size={20} />
                    <span className="font-medium">Back to Branches</span>
                </button>

                <div className="flex items-center space-x-3">
                    <div className="flex items-center space-x-3 bg-white p-2 rounded-xl border border-slate-200 shadow-sm mr-3">
                        <Calendar size={18} className="text-slate-400 ml-2" />
                        <input
                            type="date"
                            value={selectedDate}
                            onChange={(e) => setSelectedDate(e.target.value)}
                            className="border-none focus:ring-0 text-sm font-medium text-slate-600"
                        />
                    </div>
                    <button
                        onClick={handleEditOpen}
                        className="flex items-center space-x-2 bg-white border border-slate-200 text-slate-600 px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                        <Edit size={18} />
                        <span>Edit Branch</span>
                    </button>
                    <button
                        onClick={handleDelete}
                        className="flex items-center space-x-2 bg-red-50 text-red-600 px-4 py-2 rounded-lg hover:bg-red-100 transition-colors"
                    >
                        <Trash2 size={18} />
                        <span>Delete Branch</span>
                    </button>
                </div>
            </div>

            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
                <div className="flex items-center space-x-6">
                    <div className="h-20 w-20 rounded-2xl bg-sky-50 flex items-center justify-center text-sky-600 shadow-inner">
                        <Building2 size={40} />
                    </div>
                    <div>
                        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">{branch.name}</h1>
                        <div className="flex items-center text-slate-500 mt-1">
                            <MapPin size={16} className="mr-1.5" />
                            <span className="font-medium">{branch.location || 'No location set'}</span>
                        </div>
                        <div className="flex items-center space-x-4 mt-3">
                            <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full font-bold uppercase tracking-wider">
                                {employees.length} Employees
                            </span>
                            <span className="text-xs bg-sky-50 text-sky-600 px-3 py-1 rounded-full font-bold uppercase tracking-wider border border-sky-100">
                                Branch Portal Active
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="p-6 border-b border-slate-50 flex justify-between items-center">
                    <h3 className="font-bold text-slate-800 flex items-center">
                        <Clock size={18} className="mr-2 text-sky-600" />
                        Daily Attendance Grid
                    </h3>
                    <p className="text-xs text-slate-400 font-medium italic">Showing data for {format(new Date(selectedDate), 'MMMM dd, yyyy')}</p>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-sky-50/30 border-b border-sky-100">
                                <th className="p-4 font-semibold text-sky-900 text-xs uppercase">Employee</th>
                                <th className="p-4 font-semibold text-sky-900 text-xs uppercase text-center">Check In</th>
                                <th className="p-4 font-semibold text-sky-900 text-xs uppercase text-center">Lunch Out</th>
                                <th className="p-4 font-semibold text-sky-900 text-xs uppercase text-center">Lunch In</th>
                                <th className="p-4 font-semibold text-sky-900 text-xs uppercase text-center">Check Out</th>
                                <th className="p-4 font-semibold text-sky-900 text-xs uppercase text-center">Attendance</th>
                                <th className="p-4 font-semibold text-sky-900 text-xs uppercase text-right px-8">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="6" className="p-12 text-center text-slate-400 text-sm">Loading attendance data...</td>
                                </tr>
                            ) : processedLogs.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="p-12 text-center text-slate-400 text-sm">No employees found for this branch.</td>
                                </tr>
                            ) : (
                                processedLogs.map((record) => (
                                    <tr key={record.id} className="border-b border-sky-50/30 hover:bg-sky-50/50 transition-colors">
                                        <td className="p-4">
                                            <div className="flex items-center space-x-3">
                                                <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-xs">
                                                    {record.employee.name.charAt(0)}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold text-slate-900">{record.employee.name}</p>
                                                    <p className="text-[10px] text-slate-400">{record.employee.department}</p>
                                                </div>
                                            </div>
                                        </td>

                                        {['check_in', 'lunch_out', 'lunch_in', 'check_out'].map(type => (
                                            <td key={type} className="p-4 text-center">
                                                {record.punches[type] ? (
                                                    <div className="flex flex-col items-center group relative p-1 rounded hover:bg-slate-50 transition-colors">
                                                        <div className="flex items-center space-x-1 mb-0.5">
                                                            <span className={cn(
                                                                "text-xs font-mono font-bold",
                                                                type === 'check_in' ? "text-sky-700" :
                                                                    type === 'check_out' ? "text-amber-700" : "text-blue-700"
                                                            )}>
                                                                {record.punches[type].time}
                                                            </span>
                                                            <div className="absolute -right-6 top-0 flex flex-col space-y-1 opacity-40 group-hover:opacity-100 transition-opacity bg-white/80 shadow-sm border border-slate-100 p-1 rounded-md z-10 hover:bg-white hover:shadow-md">
                                                                <button onClick={() => handleEditLog(record.punches[type])} className="p-1 text-slate-400 hover:text-blue-500 rounded transition-colors" title="Edit Punch">
                                                                    <Edit2 size={14} />
                                                                </button>
                                                                <button onClick={() => handleDeleteLog(record.punches[type].id)} className="p-1 text-slate-400 hover:text-red-500 rounded transition-colors" title="Delete Punch">
                                                                    <Trash2 size={14} />
                                                                </button>
                                                            </div>
                                                        </div>
                                                        {record.punches[type].status && (
                                                            <span className={cn(
                                                                "text-[8px] font-black uppercase tracking-tighter px-1 rounded",
                                                                record.punches[type].status === 'Late' ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600"
                                                            )}>
                                                                {record.punches[type].status}
                                                            </span>
                                                        )}
                                                        <span className="text-[8px] text-slate-300 font-medium">{record.punches[type].method}</span>
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-100 text-xs">-- : --</span>
                                                )}
                                            </td>
                                        ))}

                                        <td className="p-4 text-center">
                                            <div className="flex items-center justify-center">
                                                <div className={cn(
                                                    "h-2 w-2 rounded-full mr-2",
                                                    record.punches.check_in ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.5)]" : "bg-slate-200"
                                                )} />
                                                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                                    {record.punches.check_in ? (record.punches.check_out ? 'Completed' : 'Present') : 'Absent'}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="p-4 px-8 text-right">
                                            <div className="flex space-x-2 justify-end">
                                                <button onClick={() => handleViewCalendar(record.employee)} className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors" title="View Calendar">
                                                    <CalendarIcon size={18} />
                                                </button>
                                                <button onClick={() => handleEditEmployee(record.employee)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" title="Edit Employee">
                                                    <Edit size={18} />
                                                </button>
                                                <button onClick={() => handleDeleteEmployee(record.employee.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete Employee">
                                                    <Trash2 size={18} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Edit Branch Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <form onSubmit={handleEditSubmit}>
                            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-sky-50/30">
                                <h2 className="text-xl font-bold text-sky-900">Edit Branch Details</h2>
                                <button type="button" onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                                    <X size={24} />
                                </button>
                            </div>
                            <div className="p-6 space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Branch Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={editFormData.name}
                                        onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm bg-white"
                                        placeholder="e.g. Main Branch"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Location Details</label>
                                    <textarea
                                        value={editFormData.location}
                                        onChange={(e) => setEditFormData({ ...editFormData, location: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm bg-white min-h-[100px]"
                                        placeholder="e.g. 123 Business Road, Floor 4"
                                    />
                                </div>
                            </div>
                            <div className="p-6 flex justify-end space-x-3 bg-slate-50">
                                <button type="button" onClick={() => setIsEditModalOpen(false)} className="px-6 py-2 text-slate-500 hover:text-slate-700 font-semibold text-sm">Cancel</button>
                                <button type="submit" disabled={isSaving} className="px-8 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-bold shadow-md text-sm disabled:opacity-50">
                                    {isSaving ? 'Saving...' : 'Save Changes'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Employee Modal */}
            {isEmployeeModalOpen && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-sky-50/30">
                            <h2 className="text-xl font-bold text-sky-900">Edit Employee</h2>
                            <button onClick={() => setIsEmployeeModalOpen(false)} className="text-slate-400 hover:text-slate-600"><XCircle size={24} /></button>
                        </div>
                        <div className="p-6 overflow-y-auto">
                            <form onSubmit={handleEmployeeSubmit} className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Employee Name</label>
                                        <input type="text" name="name" required value={employeeFormData.name} onChange={(e) => setEmployeeFormData({ ...employeeFormData, name: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" placeholder="e.g. John Doe" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Email (Required for Login)</label>
                                        <input type="email" name="email" required value={employeeFormData.email} onChange={(e) => setEmployeeFormData({ ...employeeFormData, email: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" placeholder="e.g. john@lasak.in" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Device User ID</label>
                                        <input type="number" name="device_user_id" value={employeeFormData.device_user_id || ''} onChange={(e) => setEmployeeFormData({ ...employeeFormData, device_user_id: e.target.value })} placeholder="e.g., 1, 2, 3..." className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">RFID Card Number</label>
                                        <input type="text" name="rfid" value={employeeFormData.rfid || ''} onChange={(e) => setEmployeeFormData({ ...employeeFormData, rfid: e.target.value })} placeholder="e.g. 0012345678" className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Department</label>
                                        <input type="text" name="department" value={employeeFormData.department} onChange={(e) => setEmployeeFormData({ ...employeeFormData, department: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" required />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-sky-700 uppercase tracking-wider mb-1">Portal Role Access</label>
                                        <select name="role" value={employeeFormData.role || 'employee'} onChange={(e) => setEmployeeFormData({ ...employeeFormData, role: e.target.value })} className="w-full px-4 py-2 border-2 border-sky-100 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm font-medium">
                                            <option value="employee">Employee (Personal Access)</option>
                                            <option value="manager">Manager (Read Attendance)</option>
                                            <option value="branch_admin">Branch Admin (Manage Branch)</option>
                                            <option value="admin">Admin (Full Access)</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-sky-700 uppercase tracking-wider mb-1">Assigned Branch</label>
                                        <select name="branch_id" value={employeeFormData.branch_id || ''} onChange={(e) => setEmployeeFormData({ ...employeeFormData, branch_id: e.target.value })} className="w-full px-4 py-2 border-2 border-sky-100 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm font-medium">
                                            <option value="">No Branch / Global</option>
                                            {Object.entries(branches).map(([bId, name]) => (
                                                <option key={bId} value={bId}>{name}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Base Salary (₹)</label>
                                            <input type="number" name="salary" value={employeeFormData.salary || ''} onChange={(e) => setEmployeeFormData({ ...employeeFormData, salary: e.target.value })} placeholder="e.g. 50000" className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Salary Type</label>
                                            <select name="salary_type" value={employeeFormData.salary_type || 'Monthly'} onChange={(e) => setEmployeeFormData({ ...employeeFormData, salary_type: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm">
                                                <option value="Monthly">Monthly</option>
                                                <option value="Daily">Daily</option>
                                            </select>
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Allowed Leaves</label>
                                            <input type="number" name="allowed_leaves" value={employeeFormData.allowed_leaves || ''} onChange={(e) => setEmployeeFormData({ ...employeeFormData, allowed_leaves: e.target.value })} placeholder="e.g. 1" className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Shift Start Time</label>
                                            <input type="time" name="shift_start" value={employeeFormData.shift_start || '10:00:00'} onChange={(e) => setEmployeeFormData({ ...employeeFormData, shift_start: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Shift End Time</label>
                                            <input type="time" name="shift_end" value={employeeFormData.shift_end || '18:00:00'} onChange={(e) => setEmployeeFormData({ ...employeeFormData, shift_end: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                        </div>
                                    </div>
                                </div>
                                <div className="flex justify-end space-x-3 pt-6 border-t border-slate-100">
                                    <button type="button" onClick={() => setIsEmployeeModalOpen(false)} className="px-6 py-2 text-slate-500 hover:bg-slate-50 rounded-lg transition-colors font-medium text-sm">Cancel</button>
                                    <button type="submit" className="px-8 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-bold transition-all shadow-md hover:shadow-lg text-sm">
                                        Update Employee
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {/* Calendar Modal */}
            {isCalendarOpen && selectedEmployeeForCalendar && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-5xl max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-center mb-6">
                            <h2 className="text-2xl font-bold text-slate-800">Calendar: <span className="text-sky-600">{selectedEmployeeForCalendar.name}</span></h2>
                            <button onClick={() => setIsCalendarOpen(false)} className="p-2 hover:bg-slate-100 rounded-full text-slate-500 transition-colors"><XCircle size={24} /></button>
                        </div>
                        <AttendanceCalendar employee={selectedEmployeeForCalendar} />
                        <div className="mt-6 flex justify-end">
                            <button onClick={() => setIsCalendarOpen(false)} className="px-6 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-lg transition-colors font-medium">Close</button>
                        </div>
                    </div>
                </div>
            )}
            {/* Log Edit Modal */}
            {isLogModalOpen && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-md animate-in fade-in zoom-in duration-200">
                        <div className="flex justify-between items-center mb-4">
                            <h2 className="text-xl font-bold text-sky-900 border-b border-sky-100 pb-2 w-full">Edit Attendance Punch</h2>
                            <button onClick={() => setIsLogModalOpen(false)} className="text-slate-400 hover:text-slate-600"><XCircle size={24} /></button>
                        </div>
                        <form onSubmit={handleLogSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Time</label>
                                <input
                                    type="time"
                                    step="1"
                                    required
                                    value={logFormData.time}
                                    onChange={(e) => setLogFormData({ ...logFormData, time: e.target.value })}
                                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Punch Type</label>
                                <select
                                    value={logFormData.punch_type}
                                    onChange={(e) => setLogFormData({ ...logFormData, punch_type: e.target.value })}
                                    className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                                >
                                    <option value="check_in">Check In</option>
                                    <option value="lunch_out">Lunch Out</option>
                                    <option value="lunch_in">Lunch In</option>
                                    <option value="check_out">Check Out</option>
                                </select>
                            </div>
                            <div className="flex justify-end space-x-3 pt-4 border-t border-slate-50">
                                <button type="button" onClick={() => setIsLogModalOpen(false)} className="px-4 py-2 text-slate-500 hover:bg-slate-50 rounded-lg text-sm font-medium transition-colors">Cancel</button>
                                <button type="submit" className="px-6 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-bold text-sm shadow-md transition-all">Save Changes</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BranchDetail;
