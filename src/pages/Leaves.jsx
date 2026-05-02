
import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, orderBy, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/auth';
import { format } from 'date-fns';
import { Check, X, Clock, Plus } from 'lucide-react';

const Leaves = () => {
    const { role, user, branchId } = useAuth();
    const [leaves, setLeaves] = useState([]);
    const [employeesList, setEmployeesList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [formData, setFormData] = useState({
        employee_id: '', leave_type: 'Sick Leave', from_date: '', to_date: '', reason: ''
    });

    useEffect(() => {
        if (user) {
            fetchLeaves();
            if (role === 'admin' || role === 'branch_admin' || role === 'superadmin') fetchEmployees();
        }
    }, [user, role, branchId]);

    const fetchEmployees = async () => {
        try {
            let constraints = [];
            if (role === 'branch_admin' && branchId) constraints.push(where('branch_id', '==', branchId));
            constraints.push(orderBy('name'));
            const snap = await getDocs(query(collection(db, 'employees'), ...constraints));
            setEmployeesList(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) {
            console.error('Error fetching employees:', error);
        }
    };

    const fetchLeaves = async () => {
        setLoading(true);
        try {
            // Find current employee by UID - Fastest and required by security rules
            let employeeId = null;
            if (role === 'employee') {
                employeeId = user.uid;
            }

            const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
            let leavesData = [];

            if (role === 'employee' && employeeId) {
                try {
                    const response = await fetch(`${apiUrl}/api/leaves/${employeeId}`);
                    if (response.ok) {
                        leavesData = await response.json();
                    } else {
                        throw new Error('API failed');
                    }
                } catch (e) {
                    console.warn('Backend API unreachable, falling back to direct Firestore fetch');
                    const snap = await getDocs(query(
                        collection(db, 'leave_requests'),
                        where('employee_id', '==', employeeId)
                    ));
                    leavesData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                }
            } else {
                let constraints = [];
                if (role === 'branch_admin' && branchId) {
                    constraints.push(where('branch_id', '==', branchId));
                }
                const snap = await getDocs(query(collection(db, 'leave_requests'), ...constraints));
                leavesData = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            }

            // For branch_admin, fetch employees in branch and filter
            if (role === 'branch_admin' && branchId) {
                const branchEmpSnap = await getDocs(query(collection(db, 'employees'), where('branch_id', '==', branchId)));
                const branchEmpIds = new Set(branchEmpSnap.docs.map(d => d.id));
                leavesData = leavesData.filter(l => branchEmpIds.has(l.employee_id));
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
            
            leavesData = leavesData.map(l => ({ ...l, employees: empMap[l.employee_id] || null }));

            // Sort client-side by created_at descending
            leavesData.sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0));

            setLeaves(leavesData);
        } catch (error) {
            console.error('Error fetching leaves:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleApplyLeave = async (e) => {
        e.preventDefault();

        if (isSubmitting) return;

        try {
            setIsSubmitting(true);
            let targetEmployeeId = formData.employee_id;

            if (role !== 'admin' && role !== 'branch_admin' && role !== 'superadmin') {
                targetEmployeeId = user.uid;
            } else if (!targetEmployeeId) {
                throw new Error('Please select an employee.');
            }

            // Fetch the employee to get their branch_id if not already known
            const empDoc = await getDoc(doc(db, 'employees', targetEmployeeId));
            const empData = empDoc.exists() ? empDoc.data() : null;

            const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
            const payload = {
                employee_id: targetEmployeeId,
                branch_id: empData?.branch_id || null,
                leave_type: formData.leave_type,
                from_date: formData.from_date,
                to_date: formData.to_date,
                reason: formData.reason,
                status: (role === 'admin' || role === 'superadmin') ? 'approved' : 'pending'
            };

            let newDocId;
            try {
                const response = await fetch(`${apiUrl}/api/leaves`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });

                if (!response.ok) throw new Error('API Error');
                const result = await response.json();
                newDocId = result.id;
            } catch (e) {
                console.warn('Backend API unreachable, falling back to direct Firestore submission');
                const docRef = await addDoc(collection(db, 'leave_requests'), {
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
                    console.log('[LEAVES] Fetching info for notification for employee ID:', targetEmployeeId);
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
                        console.log('[LEAVES] Sending POST to:', `${apiUrl}/api/notify-leave`);
                        const response = await fetch(`${apiUrl}/api/notify-leave`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                leaveId: docRef.id,
                                employeeName: empName,
                                employeeEmail: empEmail,
                                leaveType: formData.leave_type,
                                fromDate: format(new Date(formData.from_date), 'MMM dd, yyyy'),
                                toDate: format(new Date(formData.to_date), 'MMM dd, yyyy'),
                                reason: formData.reason,
                                branchId: empBranch
                            })
                        });
                        console.log('[LEAVES] Notification response status:', response.status);

                        if (response.ok) {
                            alert('Leave request submitted and admin notified!');
                        } else {
                            alert('Leave request submitted, but admin email notification failed. Please inform them manually.');
                        }
                    } catch (err) {
                        console.warn('[LEAVES] Backend notification failed:', err);
                        alert('Leave request submitted, but there was an error sending the admin notification.');
                    }
                } catch (emailError) {
                    console.error('[LEAVES] Failed to send email notification:', emailError);
                    alert('Leave saved, but email notification failed: ' + emailError.message);
                }
            } else {
                // For Admins
                alert('Leave recorded and approved!');
            }

            setIsModalOpen(false);
            setFormData({ employee_id: '', leave_type: 'Sick Leave', from_date: '', to_date: '', reason: '' });
            fetchLeaves();

        } catch (error) {
            alert('Error applying: ' + error.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleAction = async (id, status) => {
        try {
            await updateDoc(doc(db, 'leave_requests', id), { status });
            setLeaves(leaves.map(l => l.id === id ? { ...l, status } : l));
        } catch (error) {
            console.error('Error updating status:', error);
        }
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold text-slate-800">
                    {role === 'admin' || role === 'branch_admin' || role === 'superadmin' ? 'Leave Requests' : 'My Leaves'}
                </h1>
                {(role === 'employee' || role === 'admin' || role === 'branch_admin') && (
                    <button onClick={() => setIsModalOpen(true)} className="flex items-center space-x-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-lg transition-colors shadow-sm">
                        <Plus size={20} /><span>{role === 'employee' ? 'Apply Leave' : 'Record Leave'}</span>
                    </button>
                )}
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-sky-50/50 border-b border-sky-100">
                                {(role === 'admin' || role === 'branch_admin') && <th className="p-4 font-semibold text-sky-900 text-sm">Employee</th>}
                                <th className="p-4 font-semibold text-sky-900 text-sm">Type</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">From</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">To</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Reason</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Status</th>
                                {(role === 'admin' || role === 'branch_admin') && <th className="p-4 font-semibold text-sky-900 text-sm">Actions</th>}
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-400 text-sm">Loading requests...</td></tr>
                            ) : leaves.length === 0 ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-400 text-sm">No leave requests found.</td></tr>
                            ) : (
                                leaves.map((leave) => (
                                    <tr key={leave.id} className="border-b border-sky-50/30 hover:bg-sky-50/50 transition-colors">
                                        {(role === 'admin' || role === 'branch_admin') && (
                                            <td className="p-4">
                                                <p className="font-medium text-slate-900 text-sm">{leave.employees?.name}</p>
                                                <p className="text-xs text-slate-400">{leave.employees?.department}</p>
                                            </td>
                                        )}
                                        <td className="p-4">
                                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-sky-50 text-sky-700 border border-sky-100">{leave.leave_type}</span>
                                        </td>
                                        <td className="p-4 text-slate-500 text-sm">{leave.from_date ? format(new Date(leave.from_date), 'MMM dd, yyyy') : '-'}</td>
                                        <td className="p-4 text-slate-500 text-sm">{leave.to_date ? format(new Date(leave.to_date), 'MMM dd, yyyy') : '-'}</td>
                                        <td className="p-4 text-slate-500 text-sm max-w-xs truncate" title={leave.reason}>{leave.reason}</td>
                                        <td className="p-4">
                                            <span className={`flex items-center space-x-1 px-2.5 py-1 rounded-full text-xs font-semibold w-fit border ${leave.status === 'approved' ? 'bg-sky-100 text-sky-700 border-sky-200' : leave.status === 'rejected' ? 'bg-red-50 text-red-700 border-red-100' : 'bg-amber-50 text-amber-700 border-amber-100'}`}>
                                                {leave.status === 'approved' && <Check size={12} className="mr-1" />}
                                                {leave.status === 'rejected' && <X size={12} className="mr-1" />}
                                                {leave.status === 'pending' && <Clock size={12} className="mr-1" />}
                                                <span className="capitalize">{leave.status}</span>
                                            </span>
                                        </td>
                                        {(role === 'admin' || role === 'branch_admin') && (
                                            <td className="p-4">
                                                {leave.status === 'pending' && (
                                                    <div className="flex space-x-2">
                                                        <button onClick={() => handleAction(leave.id, 'approved')} className="bg-sky-600 hover:bg-sky-700 text-white p-1.5 rounded-lg" title="Approve"><Check size={14} /></button>
                                                        <button onClick={() => handleAction(leave.id, 'rejected')} className="bg-red-500 hover:bg-red-600 text-white p-1.5 rounded-lg" title="Reject"><X size={14} /></button>
                                                    </div>
                                                )}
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
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
                    <div className="bg-white p-6 rounded-xl shadow-xl w-full max-w-lg">
                        <h2 className="text-2xl font-bold mb-4 text-sky-900">{role === 'admin' || role === 'branch_admin' || role === 'superadmin' ? 'Record Leave' : 'Apply for Leave'}</h2>
                        <form onSubmit={handleApplyLeave} className="space-y-4">
                            {(role === 'admin' || role === 'branch_admin' || role === 'superadmin') && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">Employee</label>
                                    <select required value={formData.employee_id} onChange={(e) => setFormData({ ...formData, employee_id: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500">
                                        <option value="">Select Employee</option>
                                        {employeesList.map(emp => (<option key={emp.id} value={emp.id}>{emp.name}</option>))}
                                    </select>
                                </div>
                            )}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Leave Type</label>
                                <select value={formData.leave_type} onChange={(e) => setFormData({ ...formData, leave_type: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500">
                                    <option>Sick Leave</option><option>Casual Leave</option><option>Annual Leave</option><option>Unpaid Leave</option>
                                </select>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">From Date</label>
                                    <input type="date" required value={formData.from_date} onChange={(e) => setFormData({ ...formData, from_date: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-1">To Date</label>
                                    <input type="date" required value={formData.to_date} onChange={(e) => setFormData({ ...formData, to_date: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" />
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-1">Reason</label>
                                <textarea required value={formData.reason} onChange={(e) => setFormData({ ...formData, reason: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" rows="3" placeholder="Why do you need leave?" />
                            </div>
                            <div className="flex justify-end space-x-3 mt-6">
                                <button type="button" disabled={isSubmitting} onClick={() => setIsModalOpen(false)} className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-lg transition-colors disabled:opacity-50">Cancel</button>
                                <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg transition-colors disabled:opacity-50">
                                    {isSubmitting ? 'Applying...' : 'Apply'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Leaves;
