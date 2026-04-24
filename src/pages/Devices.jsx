
import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Monitor, MapPin, Activity, Clock, RefreshCw, Plus, Edit, Trash2, X, Check, ArrowRight, HelpCircle } from 'lucide-react';
import { cn } from '../lib/utils';
import { format } from 'date-fns';
import { useAuth } from '../lib/auth';

const Devices = () => {
    const { role, branchId } = useAuth();
    const navigate = useNavigate();
    const [branches, setBranches] = useState([]);
    const [devices, setDevices] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);

    // UI State
    const [isBranchModalOpen, setIsBranchModalOpen] = useState(false);
    const [newBranch, setNewBranch] = useState({ name: '', location: '' });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [editingDeviceId, setEditingDeviceId] = useState(null);
    const [editingBranchId, setEditingBranchId] = useState(null);
    const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            setLoading(true);
            let bConstraints = [orderBy('name')];
            let dConstraints = [];
            if (role === 'branch_admin' && branchId) {
                bConstraints.unshift(where('id', '==', branchId));
                dConstraints.push(where('branch_id', '==', branchId));
            }
            const [branchSnap, deviceSnap] = await Promise.all([
                getDocs(query(collection(db, 'branches'), ...bConstraints)),
                getDocs(dConstraints.length > 0 ? query(collection(db, 'devices'), ...dConstraints) : collection(db, 'devices'))
            ]);
            setBranches(branchSnap.docs.map(d => ({ id: d.id, ...d.data() })));
            setDevices(deviceSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) {
            console.error('Error fetching devices/branches:', error);
        } finally {
            setLoading(false);
            setIsRefreshing(false);
        }
    };

    const handleRefresh = () => {
        setIsRefreshing(true);
        fetchData();
    };

    const handleSaveBranch = async (e) => {
        e.preventDefault();
        if (!newBranch.name) return;
        setIsSubmitting(true);
        try {
            if (editingBranchId) {
                await updateDoc(doc(db, 'branches', editingBranchId), newBranch);
            } else {
                await addDoc(collection(db, 'branches'), newBranch);
            }
            setNewBranch({ name: '', location: '' });
            setIsBranchModalOpen(false);
            setEditingBranchId(null);
            fetchData();
        } catch (error) {
            alert(`Error saving branch: ${error.message}`);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteBranch = async (id, name) => {
        const count = devices.filter(d => d.branch_id === id).length;
        const msg = count > 0
            ? `Warning: This branch has ${count} devices assigned. Continue deleting "${name}"?`
            : `Are you sure you want to delete the branch "${name}"?`;
        if (!window.confirm(msg)) return;
        try {
            await deleteDoc(doc(db, 'branches', id));
            fetchData();
        } catch (error) {
            alert(`Error deleting branch: ${error.message}`);
        }
    };

    const handleAssignDevice = async (deviceId, newBranchId) => {
        try {
            await updateDoc(doc(db, 'devices', deviceId), { branch_id: newBranchId === 'unassigned' ? null : newBranchId });
            setEditingDeviceId(null);
            fetchData();
        } catch (error) {
            alert(`Error assigning device: ${error.message}`);
        }
    };

    const getBranchName = (branchId) => {
        const branch = branches.find(b => b.id === branchId);
        return branch ? branch.name : 'Unassigned';
    };

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Branches & Devices</h1>
                    <p className="text-slate-500 mt-2">Monitor biometric hardware status across all branch locations.</p>
                </div>
                <div className="flex space-x-3">
                    <button
                        onClick={() => setIsHelpModalOpen(true)}
                        className="flex items-center space-x-2 bg-white border border-slate-200 hover:border-sky-300 text-sky-600 px-4 py-2 rounded-lg transition-all shadow-sm font-bold"
                    >
                        <HelpCircle size={18} />
                        <span>Connect New Device</span>
                    </button>
                    <button
                        onClick={handleRefresh}
                        className={cn(
                            "flex items-center space-x-2 bg-white border border-slate-200 hover:border-sky-300 text-slate-600 px-4 py-2 rounded-lg transition-all shadow-sm",
                            isRefreshing && "opacity-70 cursor-not-allowed"
                        )}
                        disabled={isRefreshing}
                    >
                        <RefreshCw size={18} className={cn(isRefreshing && "animate-spin")} />
                        <span>{isRefreshing ? 'Refreshing...' : 'Refresh Status'}</span>
                    </button>
                    {role === 'admin' && (
                        <button
                            onClick={() => setIsBranchModalOpen(true)}
                            className="flex items-center space-x-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-lg transition-all shadow-sm"
                        >
                            <Plus size={18} />
                            <span>Add Branch</span>
                        </button>
                    )}
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Branches Overview */}
                <div className="lg:col-span-1 space-y-6">
                    <h2 className="text-xl font-bold text-slate-800 flex items-center">
                        <MapPin className="mr-2 text-sky-600" size={20} />
                        Branch Locations
                    </h2>
                    <div className="space-y-4">
                        {branches.map((branch) => {
                            const branchDevices = devices.filter(d => d.branch_id === branch.id);
                            const onlineCount = branchDevices.filter(d => d.status === 'online').length;

                            return (
                                <div key={branch.id} className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm hover:shadow-md transition-all group">
                                    <div className="flex justify-between items-start mb-3">
                                        <h3 className="font-bold text-slate-800">{branch.name}</h3>
                                        <div className="flex items-center space-x-2">
                                            <span className={cn(
                                                "text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border",
                                                onlineCount > 0 ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-slate-50 text-slate-400 border-slate-100"
                                            )}>
                                                {onlineCount} Online
                                            </span>
                                            {role === 'admin' && (
                                                <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button
                                                        onClick={() => {
                                                            setEditingBranchId(branch.id);
                                                            setNewBranch({ name: branch.name, location: branch.location || '' });
                                                            setIsBranchModalOpen(true);
                                                        }}
                                                        className="p-1 text-slate-400 hover:text-sky-600 transition-colors"
                                                        title="Edit Branch"
                                                    >
                                                        <Edit size={14} />
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteBranch(branch.id, branch.name)}
                                                        className="p-1 text-slate-400 hover:text-red-600 transition-colors"
                                                        title="Delete Branch"
                                                    >
                                                        <Trash2 size={14} />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <p className="text-xs text-slate-500 mb-4">{branch.location || 'No location set'}</p>
                                    <div className="flex justify-between items-center text-xs pt-4 border-t border-slate-50">
                                        <span className="text-slate-400">{branchDevices.length} Hardware Units</span>
                                        <button
                                            onClick={() => navigate(`/admin/branches/${branch.id}`)}
                                            className="text-sky-600 font-bold hover:bg-sky-50 px-3 py-1.5 rounded-lg transition-colors"
                                        >
                                            Manage
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                        {branches.length === 0 && !loading && (
                            <div className="text-center py-8 bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400">
                                <p className="text-sm">No branches configured.</p>
                                <button
                                    onClick={() => setIsBranchModalOpen(true)}
                                    className="text-sky-600 text-xs font-bold mt-2 hover:underline"
                                >
                                    Add your first branch
                                </button>
                            </div>
                        )}
                    </div>
                </div>

                {/* Devices List */}
                <div className="lg:col-span-2 space-y-6">
                    <h2 className="text-xl font-bold text-slate-800 flex items-center">
                        <Monitor className="mr-2 text-sky-600" size={20} />
                        Hardware Status
                    </h2>
                    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                        <table className="w-full text-left">
                            <thead className="bg-slate-50 border-b border-slate-100">
                                <tr>
                                    <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Device / Serial</th>
                                    <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Branch</th>
                                    <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Connection Source</th>
                                    <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status</th>
                                    <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Last Seen</th>
                                    <th className="p-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {loading ? (
                                    <tr><td colSpan="5" className="p-8 text-center text-slate-400">Loading hardware details...</td></tr>
                                ) : devices.length === 0 ? (
                                    <tr><td colSpan="5" className="p-8 text-center text-slate-400">No devices connected yet.</td></tr>
                                ) : (
                                    devices.map((device) => (
                                        <tr key={device.id} className="hover:bg-slate-50/50 transition-colors group/row">
                                            <td className="p-4">
                                                <div className="flex items-center space-x-3">
                                                    <div className={cn(
                                                        "p-2 rounded-lg",
                                                        device.status === 'online' ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-400"
                                                    )}>
                                                        <Activity size={16} />
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-slate-800 text-sm">{device.name || 'Terminal Unit'}</p>
                                                        <p className="text-[10px] text-slate-400 font-mono">{device.sn}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-4">
                                                {editingDeviceId === device.id ? (
                                                    <div className="flex items-center space-x-2">
                                                        <select
                                                            className="text-xs border rounded p-1"
                                                            value={device.branch_id || 'unassigned'}
                                                            onChange={(e) => handleAssignDevice(device.id, e.target.value)}
                                                        >
                                                            <option value="unassigned">Unassigned</option>
                                                            {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                                                        </select>
                                                        <button
                                                            onClick={() => setEditingDeviceId(null)}
                                                            className="text-slate-400 hover:text-slate-600"
                                                        >
                                                            <X size={14} />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <div
                                                        className={cn(
                                                            "flex items-center space-x-2 p-1 rounded inline-block",
                                                            role === 'admin' && "cursor-pointer hover:bg-slate-100"
                                                        )}
                                                        onClick={() => role === 'admin' && setEditingDeviceId(device.id)}
                                                    >
                                                        <span className={cn(
                                                            "text-xs font-medium px-2 py-1 rounded-md",
                                                            device.branch_id ? "text-sky-600 bg-sky-50" : "text-slate-600 bg-slate-100"
                                                        )}>
                                                            {getBranchName(device.branch_id)}
                                                        </span>
                                                        {role === 'admin' && <ArrowRight size={12} className="text-slate-300 opacity-0 group-hover/row:opacity-100 transition-opacity" />}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-4 text-xs text-slate-500 font-mono">
                                                {device.ip_address || '0.0.0.0'}
                                            </td>
                                            <td className="p-4">
                                                <span className={cn(
                                                    "inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase",
                                                    device.status === 'online' ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"
                                                )}>
                                                    <span className={cn(
                                                        "w-1.5 h-1.5 rounded-full mr-1.5",
                                                        device.status === 'online' ? "bg-emerald-500 animate-pulse" : "bg-red-500"
                                                    )}></span>
                                                    {device.status}
                                                </span>
                                            </td>
                                            <td className="p-4 text-xs text-slate-400">
                                                <div className="flex items-center">
                                                    <Clock size={12} className="mr-1.5" />
                                                    {device.last_seen ? format(new Date(device.last_seen), 'MMM d, HH:mm') : 'Never'}
                                                </div>
                                            </td>
                                            <td className="p-4 text-right">
                                                <Link
                                                    to={`/admin/devices/${device.id}`}
                                                    className="text-sky-600 font-bold text-xs hover:bg-sky-50 px-3 py-1.5 rounded-lg transition-colors inline-block"
                                                >
                                                    View Details
                                                </Link>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            {/* Branch Modal */}
            {isBranchModalOpen && (
                <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl shadow-xl border border-slate-100 w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <form onSubmit={handleSaveBranch}>
                            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                                <h3 className="text-xl font-bold text-slate-900">
                                    {editingBranchId ? 'Edit Branch' : 'Add New Branch'}
                                </h3>
                                <button
                                    type="button"
                                    onClick={() => setIsBranchModalOpen(false)}
                                    className="text-slate-400 hover:text-slate-600 p-1"
                                >
                                    <X size={20} />
                                </button>
                            </div>
                            <div className="p-6 space-y-4">
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">Branch Name</label>
                                    <input
                                        type="text"
                                        required
                                        className="w-full border border-slate-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all"
                                        placeholder="e.g. South Campus"
                                        value={newBranch.name}
                                        onChange={(e) => setNewBranch({ ...newBranch, name: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-slate-700 mb-1">Location Details</label>
                                    <textarea
                                        className="w-full border border-slate-200 rounded-lg px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 transition-all resize-none"
                                        rows="3"
                                        placeholder="Address, Building, Floor..."
                                        value={newBranch.location}
                                        onChange={(e) => setNewBranch({ ...newBranch, location: e.target.value })}
                                    ></textarea>
                                </div>
                            </div>
                            <div className="p-6 bg-slate-50 flex justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setIsBranchModalOpen(false)}
                                    className="px-4 py-2 text-slate-600 font-semibold hover:text-slate-800"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="bg-sky-600 hover:bg-sky-700 text-white px-6 py-2 rounded-lg font-bold shadow-sm transition-all disabled:opacity-50"
                                >
                                    {isSubmitting ? 'Saving...' : (editingBranchId ? 'Update Branch' : 'Create Branch')}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
            {/* Help Modal */}
            {isHelpModalOpen && (
                <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-3xl shadow-2xl border border-slate-100 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-sky-600 text-white">
                            <div className="flex items-center space-x-3">
                                <HelpCircle size={28} />
                                <h3 className="text-2xl font-bold">Connect a New Biometric Device</h3>
                            </div>
                            <button
                                onClick={() => setIsHelpModalOpen(false)}
                                className="text-white/80 hover:text-white transition-colors"
                            >
                                <X size={24} />
                            </button>
                        </div>
                        <div className="p-8 space-y-8">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <h4 className="font-bold text-slate-800 flex items-center">
                                        <span className="bg-sky-100 text-sky-600 w-6 h-6 rounded-full flex items-center justify-center mr-2 text-xs">1</span>
                                        On Your Device Hardware
                                    </h4>
                                    <p className="text-sm text-slate-600 leading-relaxed">
                                        Go to <span className="font-bold">Menu &gt; Comm. &gt; ADMS</span> (or Cloud Server Settings) on your biometric machine.
                                    </p>
                                    <div className="bg-slate-50 p-4 rounded-xl space-y-3">
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Server Address / Domain</p>
                                            <p className="text-sm font-mono font-bold text-sky-700">attendance.lasak.in</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Server Port</p>
                                            <p className="text-sm font-mono font-bold text-sky-700">80</p>
                                        </div>
                                        <div>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Enable Domain Name</p>
                                            <p className="text-sm font-bold text-slate-700">ON (Use Domain)</p>
                                        </div>
                                    </div>
                                </div>
                                <div className="space-y-4">
                                    <h4 className="font-bold text-slate-800 flex items-center">
                                        <span className="bg-sky-100 text-sky-600 w-6 h-6 rounded-full flex items-center justify-center mr-2 text-xs">2</span>
                                        Assign to Branch
                                    </h4>
                                    <p className="text-sm text-slate-600 leading-relaxed">
                                        Once settings are saved, your device will automatically appear in the <span className="font-bold">Hardware Status</span> table here.
                                    </p>
                                    <div className="bg-emerald-50 p-4 rounded-xl flex items-start space-x-3 border border-emerald-100">
                                        <Check size={18} className="text-emerald-600 mt-1 shrink-0" />
                                        <p className="text-xs text-emerald-800 font-medium">
                                            Click the branch name (initially "Unassigned") in the table to link it to one of your office locations.
                                        </p>
                                    </div>
                                </div>
                            </div>
                            <div className="pt-6 border-t border-slate-50">
                                <p className="text-xs text-slate-400 text-center">
                                    Need help? Your VPS IP is static and handles all incoming biometric data automatically.
                                </p>
                            </div>
                        </div>
                        <div className="p-6 bg-slate-50 flex justify-end">
                            <button
                                onClick={() => setIsHelpModalOpen(false)}
                                className="bg-sky-600 hover:bg-sky-700 text-white px-8 py-2 rounded-xl font-bold shadow-md transition-all"
                            >
                                Got it!
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Devices;
