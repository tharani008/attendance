
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, orderBy, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import AttendanceCalendar from '../components/AttendanceCalendar';
import { Plus, Edit, Trash2, Calendar as CalendarIcon, XCircle, CheckCircle2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAuth } from '../lib/auth';

const Employees = () => {
    const navigate = useNavigate();
    const { role: currentUserRole, branchId: currentUserBranchId } = useAuth();
    const isReadOnly = currentUserRole === 'manager'; // Manager has read-only access
    const isAdmin = currentUserRole === 'admin' || currentUserRole === 'superadmin' || currentUserRole === 'branch_admin';
    const [employees, setEmployees] = useState([]);
    const [branches, setBranches] = useState({});
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isCalendarOpen, setIsCalendarOpen] = useState(false);
    const [selectedEmployeeForCalendar, setSelectedEmployeeForCalendar] = useState(null);
    const [formData, setFormData] = useState({
        name: '', email: '', device_user_id: null, department: '', salary: '',
        salary_type: 'Monthly', allowed_leaves: '', shift_start: '10:00:00',
        shift_end: '18:00:00', rfid: '', role: 'employee', branch_id: '',
        monthly_target: ''
    });
    const [editingId, setEditingId] = useState(null);
    const [presentDaysMap, setPresentDaysMap] = useState({});

    useEffect(() => { fetchEmployees(); }, []);

    const fetchEmployees = async () => {
        try {
            setLoading(true);
            const branchSnap = await getDocs(collection(db, 'branches'));
            const bMap = {};
            branchSnap.docs.forEach(d => { bMap[d.id] = d.data().name; });
            setBranches(bMap);

            let constraints = [];
            if (currentUserRole === 'branch_admin' && currentUserBranchId) {
                constraints.push(where('branch_id', '==', currentUserBranchId));
            }
            constraints.push(orderBy('name'));
            const empSnap = await getDocs(query(collection(db, 'employees'), ...constraints));
            const empList = empSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            setEmployees(empList);

            // Fetch logs for the current month to calculate 'Days Present'
            const start = startOfMonth(new Date());
            const end = endOfMonth(new Date());
            const logSnap = await getDocs(query(
                collection(db, 'attendance_logs'),
                where('timestamp', '>=', start.toISOString()),
                where('timestamp', '<=', end.toISOString())
            ));

            const counts = {};
            logSnap.docs.forEach(doc => {
                const log = doc.data();
                const dateStr = log.timestamp.split('T')[0];
                const userId = String(log.device_user_id);
                if (!counts[userId]) counts[userId] = new Set();
                counts[userId].add(dateStr);
            });

            const processedCounts = {};
            Object.entries(counts).forEach(([id, dates]) => {
                processedCounts[id] = dates.size;
            });
            setPresentDaysMap(processedCounts);

        } catch (error) {
            console.error('Error fetching employees:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

    const handleSubmit = async (e) => {
        e.preventDefault();
        try {
            const submissionData = {
                name: formData.name,
                email: formData.email?.toLowerCase().trim(),
                device_user_id: formData.device_user_id ? Number(formData.device_user_id) : null,
                department: formData.department,
                salary: formData.salary || 0,
                salary_type: formData.salary_type || 'Monthly',
                allowed_leaves: formData.allowed_leaves || 0,
                shift_start: formData.shift_start || '10:00:00',
                shift_end: formData.shift_end || '18:00:00',
                rfid: formData.rfid || '',
                role: formData.role || 'employee',
                branch_id: formData.branch_id || (currentUserRole === 'branch_admin' ? currentUserBranchId : null),
                monthly_target: formData.monthly_target || 0
            };

            let empId = editingId;
            if (editingId) {
                // If email changed, update Firebase Auth login email too
                const existingEmp = employees.find(e => e.id === editingId);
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
                await updateDoc(doc(db, 'employees', editingId), submissionData);
                setEmployees(employees.map(emp => emp.id === editingId ? { ...emp, ...submissionData } : emp));
            } else {
                const docRef = await addDoc(collection(db, 'employees'), submissionData);
                empId = docRef.id;
                setEmployees([...employees, { id: empId, ...submissionData }]);
            }

            // The target rule (Base + Last Month Pending) will be auto-calculated 
            // by the Sales Dashboard dynamically using this employee's monthly_target field.

            alert(editingId ? 'Employee updated successfully!' : 'Employee added successfully!');
            setIsModalOpen(false);
            setEditingId(null);
            setFormData({ name: '', email: '', device_user_id: null, department: '', salary: '', salary_type: 'Monthly', allowed_leaves: '', shift_start: '10:00:00', shift_end: '18:00:00', rfid: '', role: 'employee', branch_id: '', monthly_target: '' });
            fetchEmployees();
        } catch (error) {
            console.error('Error saving employee:', error);
            alert('Error saving employee: ' + error.message);
        }
    };

    const handleEditEmployee = (emp) => {
        setEditingId(emp.id);
        setFormData({
            name: emp.name, email: emp.email || '', device_user_id: emp.device_user_id,
            department: emp.department, salary: emp.salary, salary_type: emp.salary_type,
            allowed_leaves: emp.allowed_leaves, shift_start: emp.shift_start,
            shift_end: emp.shift_end, rfid: emp.rfid || '', role: emp.role || 'employee',
            branch_id: emp.branch_id,
            monthly_target: emp.monthly_target || ''
        });
        setIsModalOpen(true);
    };

    const handleDeleteEmployee = async (id) => {
        if (!window.confirm('Are you sure you want to delete this employee?')) return;
        try {
            await deleteDoc(doc(db, 'employees', id));
            setEmployees(employees.filter(emp => emp.id !== id));
        } catch (error) {
            console.error('Error deleting employee:', error);
            alert('Error deleting employee');
        }
    };

    const handleViewCalendar = (employee) => {
        setSelectedEmployeeForCalendar(employee);
        setIsCalendarOpen(true);
    };


    return (
        <div>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                <h1 className="text-2xl md:text-3xl font-bold text-slate-800">Employees</h1>
                <div className="flex w-full sm:w-auto space-x-3">
                    {!isReadOnly && (
                        <button
                            onClick={() => { setEditingId(null); setFormData({ name: '', email: '', device_user_id: null, department: '', salary: '', salary_type: 'Monthly', allowed_leaves: '', shift_start: '10:00:00', shift_end: '18:00:00', rfid: '', role: 'employee', branch_id: '' }); setIsModalOpen(true); }}
                            className="flex-1 sm:flex-none flex items-center justify-center space-x-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2.5 rounded-xl transition-all shadow-sm active:scale-95"
                        >
                            <Plus size={20} /><span>Add Employee</span>
                        </button>
                    )}
                </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-sky-50/50 border-b border-sky-100">
                                <th className="p-4 font-semibold text-sky-900 text-sm">Employee Name & Email</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Device ID</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">RFID</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Branch</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm">Attendance (Month)</th>
                                <th className="p-4 font-semibold text-sky-900 text-sm px-8 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-400 text-sm">Loading employees...</td></tr>
                            ) : employees.length === 0 ? (
                                <tr><td colSpan="7" className="p-8 text-center text-slate-400 text-sm">No employees found.</td></tr>
                            ) : (
                                employees.map((emp) => (
                                    <tr key={emp.id} className="border-b border-sky-50/30 hover:bg-sky-50/50 transition-colors group">
                                        <td className="p-4">
                                            <div className="flex items-center space-x-3">
                                                <div className="h-8 w-8 rounded-full bg-sky-100 flex items-center justify-center text-sky-600 font-bold text-xs uppercase">
                                                    {emp.name ? emp.name.charAt(0) : '?'}
                                                </div>
                                                <div>
                                                    <p className="font-medium text-slate-900">{emp.name || 'Unknown'}</p>
                                                    <p className="text-xs text-slate-400 font-mono tracking-tighter">{emp.email || 'No email set'}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            {emp.device_user_id ? (
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-100">ID: {emp.device_user_id}</span>
                                            ) : <span className="text-xs text-slate-400 italic">Not linked</span>}
                                        </td>
                                        <td className="p-4">
                                            {emp.rfid ? (
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700 border border-purple-100">RFID: {emp.rfid}</span>
                                            ) : <span className="text-xs text-slate-400 italic">No RFID</span>}
                                        </td>
                                        <td className="p-4"><span className="text-sm text-slate-600">{branches[emp.branch_id] || '-'}</span></td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-2">
                                                <div className={cn(
                                                    "px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1.5",
                                                    (presentDaysMap[String(emp.device_user_id)] || 0) > 0 
                                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-100" 
                                                        : "bg-slate-50 text-slate-400 border border-slate-100"
                                                )}>
                                                    <CheckCircle2 size={12} />
                                                    {presentDaysMap[String(emp.device_user_id)] || 0} Days Present
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4 px-8 text-right">
                                            <div className="flex space-x-2 justify-end">
                                                <button onClick={() => handleViewCalendar(emp)} className="p-1.5 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors" title="View Calendar">
                                                    <CalendarIcon size={18} />
                                                </button>
                                                {!isReadOnly && (
                                                    <>
                                                        <button onClick={() => handleEditEmployee(emp)} className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                                                            <Edit size={18} />
                                                        </button>
                                                        <button onClick={() => handleDeleteEmployee(emp.id)} className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                                            <Trash2 size={18} />
                                                        </button>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-sky-50/30">
                            <h2 className="text-xl font-bold text-sky-900">{editingId ? 'Edit Employee' : 'Add New Employee'}</h2>
                            <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600"><XCircle size={24} /></button>
                        </div>
                        <div className="p-6 overflow-y-auto">
                            <form onSubmit={handleSubmit} className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Employee Name</label>
                                        <input type="text" name="name" required value={formData.name} onChange={handleInputChange} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" placeholder="e.g. John Doe" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Email (Required for Login)</label>
                                        <input type="email" name="email" required value={formData.email} onChange={handleInputChange} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" placeholder="e.g. john@lasak.in" />
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Device User ID</label>
                                        <input type="number" name="device_user_id" value={formData.device_user_id || ''} onChange={handleInputChange} placeholder="e.g., 1, 2, 3..." className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">RFID Card Number</label>
                                        <input type="text" name="rfid" value={formData.rfid || ''} onChange={handleInputChange} placeholder="e.g. 0012345678" className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                    </div>
                                </div>
                                 <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                                     <div>
                                         <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Department</label>
                                         <input type="text" name="department" list="departments" value={formData.department} onChange={handleInputChange} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" required />
                                         <datalist id="departments">
                                             <option value="IT" />
                                             <option value="Mechanical" />
                                             <option value="Civil" />
                                             <option value="Sales and Marketing" />
                                             <option value="Sales and Marketing Manager" />
                                             <option value="Sales and Executive Manager" />
                                             <option value="Management" />
                                         </datalist>
                                     </div>
                                     <div>
                                         <label className="block text-xs font-bold text-sky-700 uppercase tracking-wider mb-1">Portal Role Access</label>
                                         <select name="role" value={formData.role || 'employee'} onChange={handleInputChange} className="w-full px-4 py-2 border-2 border-sky-100 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm font-medium">
                                             <option value="employee">Employee (Personal Access)</option>
                                             <option value="sales_team">Sales Team (View Sales Dashboard)</option>
                                             <option value="manager">Manager (Read Attendance)</option>
                                             <option value="branch_admin">Branch Admin (Manage Branch)</option>
                                             
                                             {currentUserRole === 'superadmin' ? (
                                                 <>
                                                     <option value="admin">Admin (Full Access)</option>
                                                     <option value="superadmin">Superadmin (All Permissions)</option>
                                                 </>
                                             ) : (
                                                 /* Non-superadmins cannot assign Admin/Superadmin roles */
                                                 (formData.role === 'admin' || formData.role === 'superadmin') && (
                                                     <option value={formData.role} disabled>
                                                         {formData.role === 'admin' ? 'Admin (Locked)' : 'Superadmin (Locked)'}
                                                     </option>
                                                 )
                                             )}
                                         </select>
                                     </div>
                                     <div>
                                         <label className="block text-xs font-bold text-sky-700 uppercase tracking-wider mb-1">Assigned Branch</label>
                                         <select name="branch_id" value={formData.branch_id || ''} onChange={handleInputChange} className="w-full px-4 py-2 border-2 border-sky-100 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm font-medium">
                                             <option value="">No Branch / Global</option>
                                             {Object.entries(branches).map(([id, name]) => (
                                                 <option key={id} value={id}>{name}</option>
                                             ))}
                                         </select>
                                     </div>
                                 </div>
                                 <div className="space-y-4">
                                     <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                                         <div>
                                             <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Base Salary (₹)</label>
                                             <input type="number" name="salary" value={formData.salary || ''} onChange={handleInputChange} placeholder="e.g. 50000" className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                         </div>
                                         <div>
                                             <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Salary Type</label>
                                             <select name="salary_type" value={formData.salary_type || 'Monthly'} onChange={handleInputChange} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm">
                                                 <option value="Monthly">Monthly</option>
                                                 <option value="Daily">Daily</option>
                                             </select>
                                         </div>
                                         <div>
                                             <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Allowed Leaves</label>
                                             <input type="number" name="allowed_leaves" value={formData.allowed_leaves || ''} onChange={handleInputChange} placeholder="e.g. 1" className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                         </div>
                                     </div>
                                     {['Sales and Marketing', 'Sales & Marketing', 'Sales', 'Marketing', 'Sales and Executive Manager', 'Sales & Executive Manager', 'Sales and Executive', 'Sales & Executive', 'Sales and Marketing Manager', 'Sales & Marketing Manager'].includes(formData.department) && (
                                         <div className="p-4 bg-violet-50 rounded-xl border border-violet-100 animate-in fade-in slide-in-from-top-2 duration-300">
                                             <label className="block text-xs font-bold text-violet-700 uppercase tracking-wider mb-1">Monthly Sales Target (₹)</label>
                                             <p className="text-[10px] text-violet-400 mb-2 font-medium italic">Setting this will automatically update the Sales Reporting system for the current month.</p>
                                             <input 
                                                 type="number" 
                                                 name="monthly_target" 
                                                 value={formData.monthly_target || ''} 
                                                 onChange={handleInputChange} 
                                                 placeholder="e.g. 500000" 
                                                 className="w-full px-4 py-2 border-2 border-violet-200 bg-white rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500 text-sm font-bold text-violet-700" 
                                             />
                                         </div>
                                     )}
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Shift Start Time</label>
                                            <input type="time" name="shift_start" value={formData.shift_start || '10:00:00'} onChange={handleInputChange} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Shift End Time</label>
                                            <input type="time" name="shift_end" value={formData.shift_end || '18:00:00'} onChange={handleInputChange} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm" />
                                        </div>
                                    </div>
                                </div>
                                <div className="flex justify-end space-x-3 pt-6 border-t border-slate-100">
                                    <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-2 text-slate-500 hover:bg-slate-50 rounded-lg transition-colors font-medium text-sm">Cancel</button>
                                    <button type="submit" className="px-8 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-bold transition-all shadow-md hover:shadow-lg text-sm">
                                        {editingId ? 'Update Employee' : 'Save Employee'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
            )}

            {isCalendarOpen && selectedEmployeeForCalendar && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100] p-4 backdrop-blur-sm">
                    <div className="bg-white p-6 rounded-2xl shadow-xl w-full max-w-5xl max-h-[90vh] overflow-y-auto">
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
        </div>
    );
};

export default Employees;
