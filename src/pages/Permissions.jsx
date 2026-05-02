
import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, addDoc, updateDoc, doc, orderBy, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/auth';
import { format, differenceInMinutes, parse } from 'date-fns';
import { Check, X, Clock, Plus } from 'lucide-react';

const Permissions = () => {
    const { role, user } = useAuth();
    const [permissions, setPermissions] = useState([]);
    const [employeesList, setEmployeesList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        employee_id: '', date: format(new Date(), 'yyyy-MM-dd'),
        start_time: '10:00', end_time: '11:00', reason: ''
    });

    useEffect(() => {
        if (user) { fetchPermissions(); if (role === 'admin' || role === 'superadmin') fetchEmployees(); }
    }, [user, role]);

    const fetchEmployees = async () => {
        try {
            const snap = await getDocs(query(collection(db, 'employees'), orderBy('name')));
            setEmployeesList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) { console.error('Error fetching employees:', error); }
    };

    const fetchPermissions = async () => {
        setLoading(true);
        try {
            let empId = null;
            if (role === 'employee') {
                empId = user.uid;
            }

            const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
            let permsData = [];

            if (role === 'employee' && empId) {
                try {
                    const response = await fetch(`${apiUrl}/api/permissions/${empId}`);
                    if (response.ok) {
                        permsData = await response.json();
                    } else {
                        throw new Error('API failed');
                    }
                } catch (e) {
                    console.warn('Backend API unreachable, falling back to direct Firestore fetch');
                    const snap = await getDocs(query(
                        collection(db, 'permission_requests'),
                        where('employee_id', '==', empId)
                    ));
                    permsData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                }
            } else {
                let constraints = [];
                if (role === 'branch_admin' && branchId) {
                    constraints.push(where('branch_id', '==', branchId));
                }
                const snap = await getDocs(query(collection(db, 'permission_requests'), ...constraints));
                permsData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            }

            // Enrichment: Fetch employees based on role to avoid 403s
            let empMap = {};
            if (role === 'admin' || role === 'manager' || role === 'superadmin') {
                const empSnap = await getDocs(collection(db, 'employees'));
                empSnap.docs.forEach(d => { empMap[d.id] = d.data(); });
            } else if (role === 'branch_admin' && branchId) {
                const empSnap = await getDocs(query(collection(db, 'employees'), where('branch_id', '==', branchId)));
                empSnap.docs.forEach(d => { empMap[d.id] = d.data(); });
            } else {
                const selfDoc = await getDoc(doc(db, 'employees', user.uid));
                if (selfDoc.exists()) empMap[user.uid] = selfDoc.data();
            }
            
            permsData = permsData.map(p => ({ ...p, employees: empMap[p.employee_id] || null }));

            // Sort client-side by date descending
            permsData.sort((a, b) => new Date(b.date || b.created_at || 0) - new Date(a.date || a.created_at || 0));

            setPermissions(permsData);
        } catch (error) { console.error('Error fetching permissions:', error); } finally { setLoading(false); }
    };

    const handleApplyPermission = async (e) => {
        e.preventDefault();

        if (isSubmitting) return;

        try {
            setIsSubmitting(true);
            let targetEmployeeId = formData.employee_id;
            if (role !== 'admin' && role !== 'superadmin') {
                targetEmployeeId = user.uid;
            } else if (!targetEmployeeId) {
                throw new Error('Please select an employee.');
            }

            // Fetch the employee to get their branch_id if not already known
            const empDocRef = await getDoc(doc(db, 'employees', targetEmployeeId));
            const empData = empDocRef.exists() ? empDocRef.data() : null;

            const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
            const payload = {
                employee_id: targetEmployeeId,
                branch_id: empData?.branch_id || null,
                date: formData.date,
                start_time: formData.start_time,
                end_time: formData.end_time,
                reason: formData.reason,
                status: 'pending'
            };

            let newDocId;
            try {
                const response = await fetch(`${apiUrl}/api/permissions`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) throw new Error('API Error');
                const result = await response.json();
                newDocId = result.id;
            } catch (e) {
                console.warn('Backend API unreachable, falling back to direct Firestore submission');
                const docRef = await addDoc(collection(db, 'permission_requests'), {
                    ...payload,
                    created_at: new Date().toISOString()
                });
                newDocId = docRef.id;
            }

            // Send Email Notification if applied by an employee
            if (role === 'employee') {
                try {
                    if (!targetEmployeeId) {
                        throw new Error('Could not send email: No employee ID found for current user.');
                    }
                    console.log('[PERMISSIONS] Fetching info for notification for employee ID:', targetEmployeeId);
                    const empDocRef = await getDoc(doc(db, 'employees', targetEmployeeId));
                    const empData = empDocRef.exists() ? empDocRef.data() : null;

                    if (!empData) {
                        throw new Error(`Employee record with ID ${targetEmployeeId} vanished or is inaccessible.`);
                    }

                    const empName = empData.name || user?.email || 'Unknown Employee';
                    const empBranch = empData.branch_id;
                    const empEmail = empData.email || user?.email || '';

                    // Try notifying backend
                    try {
                        const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
                        console.log('[PERMISSIONS] Sending POST to:', `${apiUrl}/api/notify-permission`);
                        const response = await fetch(`${apiUrl}/api/notify-permission`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                permissionId: docRef.id,
                                employeeName: empName,
                                employeeEmail: empEmail,
                                date: format(new Date(formData.date), 'MMM dd, yyyy'),
                                startTime: formData.start_time,
                                endTime: formData.end_time,
                                reason: formData.reason,
                                branchId: empBranch
                            })
                        });
                        console.log('[PERMISSIONS] Notification response status code received from server.');

                        if (response.ok) {
                            alert('Permission request submitted and admin notified!');
                        } else {
                            alert('Permission request submitted, but admin email notification failed. Please inform them manually.');
                        }
                    } catch (err) {
                        console.warn('[PERMISSIONS] Backend notification failed:', err);
                        alert('Permission request submitted, but there was an error sending the admin notification.');
                    }
                } catch (emailError) {
                    console.error('[PERMISSIONS] Failed to send email notification:', emailError);
                    alert('Permission saved, but email notification failed: ' + emailError.message);
                }
            } else {
                // For Admins
                alert('Permission recorded and approved!');
            }

            setIsModalOpen(false);
            setFormData({ employee_id: '', date: '', start_time: '', end_time: '', reason: '' });
            fetchPermissions();

        } catch (error) { alert('Error applying: ' + error.message); } finally { setIsSubmitting(false); }
    };

    const handleAction = async (id, status) => {
        try {
            await updateDoc(doc(db, 'permission_requests', id), { status });
            setPermissions(permissions.map(p => p.id === id ? { ...p, status } : p));
        } catch (error) { console.error('Error updating status:', error); }
    };

    const calculateDuration = (start, end) => {
        try {
            const s = parse(start.length === 5 ? start : start.substring(0, 5), 'HH:mm', new Date());
            const e = parse(end.length === 5 ? end : end.substring(0, 5), 'HH:mm', new Date());
            const mins = differenceInMinutes(e, s);
            return `${Math.floor(mins / 60)}h ${mins % 60}m`;
        } catch { return 'N/A'; }
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold text-slate-800">{role === 'admin' || role === 'superadmin' ? 'Permission Requests' : 'My Permissions'}</h1>
                {role === 'employee' && (
                    <button onClick={() => setIsModalOpen(true)} className="flex items-center space-x-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-lg transition-colors shadow-sm">
                        <Plus size={20} /><span>Apply Permission</span>
                    </button>
                )}
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-sky-50/50 border-b border-sky-100">
                                {(role === 'admin' || role === 'superadmin') && <th className="p-4 font-semibold text-sky-900 text-sm">Employee</th>}
                                <th className="p-4 font-semibold text-sky-900 text-sm">Date</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Time Slot</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Duration</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Reason</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Status</th>
                                {(role === 'admin' || role === 'superadmin') && <th className="p-4 font-semibold text-sky-900 text-sm text-right">Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? <tr><td colSpan="7" className="p-8 text-center text-slate-400 text-sm">Loading requests...</td></tr>
                                : permissions.length === 0 ? <tr><td colSpan="7" className="p-8 text-center text-slate-400 text-sm">No permission requests found.</td></tr>
                                    : permissions.map((p) => (
                                        <tr key={p.id} className="border-b border-sky-50/30 hover:bg-sky-50/50 transition-colors">
                                            {(role === 'admin' || role === 'superadmin') && <td className="p-4"><p className="font-medium text-slate-900 text-sm">{p.employees?.name}</p><p className="text-xs text-slate-400">{p.employees?.department}</p></td>}
                                            <td className="p-4 text-slate-600 text-sm font-medium">{format(new Date(p.date), 'MMM dd, yyyy')}</td>
                                            <td className="p-4 text-slate-500 text-sm">{p.start_time?.substring(0, 5)} - {p.end_time?.substring(0, 5)}</td>
                                            <td className="p-4 text-slate-500 text-sm">{calculateDuration(p.start_time || '00:00', p.end_time || '00:00')}</td>
                                            <td className="p-4 text-slate-500 text-sm max-w-xs truncate" title={p.reason}>{p.reason}</td>
                                            <td className="p-4">
                                                <span className={`flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold w-fit border ${p.status === 'approved' ? 'bg-sky-100 text-sky-700 border-sky-200' : p.status === 'rejected' ? 'bg-red-50 text-red-700 border-red-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>
                                                    {p.status === 'approved' && <Check size={12} className="mr-1" />}
                                                    {p.status === 'rejected' && <X size={12} className="mr-1" />}
                                                    {p.status === 'pending' && <Clock size={12} className="mr-1" />}
                                                    <span className="capitalize">{p.status}</span>
                                                </span>
                                            </td>
                                            {(role === 'admin' || role === 'superadmin') && <td className="p-4 text-right">{p.status === 'pending' && <div className="flex space-x-2 justify-end"><button onClick={() => handleAction(p.id, 'approved')} className="bg-sky-600 hover:bg-sky-700 text-white p-1.5 rounded-lg" title="Approve"><Check size={14} /></button><button onClick={() => handleAction(p.id, 'rejected')} className="bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-lg" title="Reject"><X size={14} /></button></div>}</td>}
                                        </tr>
                                    ))}
                        </tbody>
                    </table>
                </div>
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-lg">
                        <h2 className="text-2xl font-bold mb-4 text-sky-900">Apply for Hour Permission</h2>
                        <form onSubmit={handleApplyPermission} className="space-y-4">
                            <div><label className="block text-sm font-medium text-slate-700 mb-1">Date</label><input type="date" required value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" /></div>
                            <div className="grid grid-cols-2 gap-4">
                                <div><label className="block text-sm font-medium text-slate-700 mb-1">From Time</label><input type="time" required value={formData.start_time} onChange={(e) => setFormData({ ...formData, start_time: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" /></div>
                                <div><label className="block text-sm font-medium text-slate-700 mb-1">To Time</label><input type="time" required value={formData.end_time} onChange={(e) => setFormData({ ...formData, end_time: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" /></div>
                            </div>
                            <div><label className="block text-sm font-medium text-slate-700 mb-1">Reason</label><textarea required value={formData.reason} onChange={(e) => setFormData({ ...formData, reason: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" rows="3" placeholder="Why do you need permission?" /></div>
                            <div className="flex justify-end space-x-3 mt-6">
                                <button type="button" disabled={isSubmitting} onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50">Cancel</button>
                                <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center">
                                    {isSubmitting ? 'Submitting...' : 'Submit Request'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Permissions;
