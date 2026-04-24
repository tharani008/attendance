import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, updateDoc, deleteDoc, doc, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Monitor, Cpu, Network, Clock, ArrowLeft, RefreshCw, Trash2, Edit, X } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '../lib/utils';

const DeviceDetail = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [device, setDevice] = useState(null);
    const [branch, setBranch] = useState(null);
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editFormData, setEditFormData] = useState({ name: '', model: '', ip_address: '' });
    const [isSaving, setIsSaving] = useState(false);

    useEffect(() => {
        if (id) {
            fetchDeviceData();
        }
    }, [id]);

    const fetchDeviceData = async () => {
        try {
            setLoading(true);

            // 1. Fetch Device Info
            const deviceDocRef = doc(db, 'devices', id);
            const deviceSnap = await getDocs(query(collection(db, 'devices'), where('__name__', '==', id)));
            if (deviceSnap.empty) throw new Error('Device not found');
            const deviceData = { id: deviceSnap.docs[0].id, ...deviceSnap.docs[0].data() };
            setDevice(deviceData);

            // 2. Fetch Branch Info
            if (deviceData.branch_id) {
                const branchSnap = await getDocs(query(collection(db, 'branches'), where('__name__', '==', deviceData.branch_id)));
                if (!branchSnap.empty) setBranch({ id: branchSnap.docs[0].id, ...branchSnap.docs[0].data() });
            }

            // 3. Fetch Recent Logs for this device (by device_sn)
            if (deviceData.sn) {
                const logSnap = await getDocs(query(
                    collection(db, 'attendance_logs'),
                    where('device_sn', '==', deviceData.sn),
                    orderBy('timestamp', 'desc')
                ));
                // Enrich with employee names
                const empSnap = await getDocs(collection(db, 'employees'));
                const empMap = {};
                empSnap.docs.forEach(d => { const e = d.data(); if (e.device_user_id) empMap[e.device_user_id] = e; });
                const logData = logSnap.docs.slice(0, 50).map(d => {
                    const l = { id: d.id, ...d.data() };
                    return { ...l, employees: empMap[l.device_user_id] || null };
                });
                setLogs(logData);
            }

        } catch (error) {
            console.error('Error fetching device details:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleRefresh = async () => {
        setIsRefreshing(true);
        await new Promise(resolve => setTimeout(resolve, 1500));
        await fetchDeviceData();
        setIsRefreshing(false);
    };

    const handleDelete = async () => {
        if (!window.confirm('Are you sure you want to remove this device?')) return;
        try {
            await deleteDoc(doc(db, 'devices', id));
            navigate('/admin/devices');
        } catch (error) {
            alert('Error deleting device: ' + error.message);
        }
    };

    const handleEditOpen = () => {
        setEditFormData({
            name: device.name || '',
            model: device.model || '',
            ip_address: device.ip_address || ''
        });
        setIsEditModalOpen(true);
    };

    const handleEditSubmit = async (e) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            await updateDoc(doc(db, 'devices', id), editFormData);
            setIsEditModalOpen(false);
            fetchDeviceData();
            alert('Device details updated successfully!');
        } catch (error) {
            alert('Error updating device: ' + error.message);
        } finally {
            setIsSaving(false);
        }
    };

    if (loading) return <div className="p-8 text-center text-slate-500">Loading device details...</div>;
    if (!device) return <div className="p-8 text-center text-slate-500">Device not found.</div>;

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <button
                    onClick={() => navigate(-1)}
                    className="flex items-center space-x-2 text-slate-500 hover:text-sky-600 transition-colors"
                >
                    <ArrowLeft size={20} />
                    <span className="font-medium">Back to Devices</span>
                </button>
                <div className="flex space-x-3">
                    <button
                        onClick={handleEditOpen}
                        className="flex items-center space-x-2 bg-white border border-slate-200 text-slate-600 px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                        <Edit size={18} />
                        <span>Edit Details</span>
                    </button>
                    <button
                        onClick={handleRefresh}
                        disabled={isRefreshing}
                        className="flex items-center space-x-2 bg-white border border-slate-200 text-slate-600 px-4 py-2 rounded-lg hover:bg-slate-50 transition-colors"
                    >
                        <RefreshCw size={18} className={cn(isRefreshing && "animate-spin")} />
                        <span>Refresh Status</span>
                    </button>
                    <button
                        onClick={handleDelete}
                        className="flex items-center space-x-2 bg-red-50 text-red-600 px-4 py-2 rounded-lg hover:bg-red-100 transition-colors"
                    >
                        <Trash2 size={18} />
                        <span>Remove Device</span>
                    </button>
                </div>
            </div>

            <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-8">
                    <div className="flex items-center space-x-6">
                        <div className={cn(
                            "h-20 w-20 rounded-2xl flex items-center justify-center shadow-inner text-white",
                            device.status === 'online' ? "bg-emerald-500" : "bg-slate-400"
                        )}>
                            <Monitor size={40} />
                        </div>
                        <div>
                            <div className="flex items-center space-x-3">
                                <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Device Technical Profile</h1>
                                <span className={cn(
                                    "px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border",
                                    device.status === 'online' ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-slate-50 text-slate-400 border-slate-100"
                                )}>
                                    {device.status}
                                </span>
                            </div>
                            <p className="text-slate-500 mt-1 font-medium">{device.name || 'Terminal Unit'} • {device.model || 'Biometric Terminal'}</p>
                            <div className="flex items-center text-xs text-slate-400 mt-2">
                                <Clock size={12} className="mr-1" />
                                <span>Last Sync: {device.last_seen ? format(new Date(device.last_seen), 'MMM dd, HH:mm:ss') : 'Never'}</span>
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 md:w-auto w-full">
                        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Serial Number</p>
                            <p className="font-mono text-sm font-bold text-slate-700">{device.sn}</p>
                        </div>
                        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100">
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">Assigned Branch</p>
                            <p className="text-sm font-bold text-sky-600">{branch?.name || 'Unassigned'}</p>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Technical Specs */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                        <h3 className="font-bold text-slate-800 flex items-center mb-6">
                            <Cpu size={18} className="mr-2 text-sky-600" />
                            Hardware Specifications
                        </h3>
                        <div className="space-y-4">
                            <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                <span className="text-xs text-slate-500">Connection Source</span>
                                <span className="text-xs font-mono font-bold text-slate-700">{device.ip_address || 'Dynamic'}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                <span className="text-xs text-slate-500">Device Name</span>
                                <span className="text-xs font-bold text-slate-700">{device.name || 'N/A'}</span>
                            </div>
                            <div className="flex justify-between items-center py-2 border-b border-slate-50">
                                <span className="text-xs text-slate-500">Protocol</span>
                                <span className="text-xs font-bold text-slate-700 uppercase">ADMS / SOAP</span>
                            </div>
                            <div className="flex justify-between items-center py-2">
                                <span className="text-xs text-slate-500">Network Type</span>
                                <span className="flex items-center text-xs font-bold text-slate-700">
                                    <Network size={14} className="mr-1 text-sky-500" />
                                    Ethernet
                                </span>
                            </div>
                        </div>
                        <div className="bg-sky-50/50 p-4 rounded-xl border border-sky-100 mt-4">
                            <p className="text-[10px] text-sky-700 font-medium leading-relaxed">
                                <span className="font-bold">Technical Note:</span> The Connection Source is the IP address automatically detected when your hardware "punches" or heartbeats to the VPS. While your device connects *to* the VPS IP, the VPS identifies your device by its unique local/ISP origin IP.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Device Logs */}
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                        <h3 className="font-bold text-slate-800 flex items-center mb-6">
                            <Clock size={18} className="mr-2 text-sky-600" />
                            Punches from this Device
                        </h3>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-sky-50/50 border-b border-sky-100">
                                        <th className="p-3 font-semibold text-sky-900 text-xs uppercase">Employee</th>
                                        <th className="p-3 font-semibold text-sky-900 text-xs uppercase">Time</th>
                                        <th className="p-3 font-semibold text-sky-900 text-xs uppercase">Type</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {logs.map(log => (
                                        <tr key={log.id} className="border-b border-sky-50/30 hover:bg-sky-50/50 transition-colors">
                                            <td className="p-3">
                                                <div>
                                                    <p className="text-sm font-medium text-slate-900">{log.employees?.name || 'Unknown'}</p>
                                                    <p className="text-[10px] text-slate-400">{log.employees?.department}</p>
                                                </div>
                                            </td>
                                            <td className="p-3 text-xs text-slate-500">
                                                {format(new Date(log.timestamp), 'MMM dd, HH:mm:ss')}
                                            </td>
                                            <td className="p-3">
                                                <span className={cn(
                                                    "text-[10px] font-bold px-2 py-0.5 rounded-full uppercase",
                                                    log.punch_type === 'check_in' ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-red-600"
                                                )}>
                                                    {log.punch_type}
                                                </span>
                                            </td>
                                        </tr>
                                    ))}
                                    {logs.length === 0 && (
                                        <tr>
                                            <td colSpan="3" className="p-8 text-center text-slate-400 text-sm">No activity recorded for this device.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>

            {/* Edit Modal */}
            {isEditModalOpen && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <form onSubmit={handleEditSubmit}>
                            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-sky-50/30">
                                <h2 className="text-xl font-bold text-sky-900">Edit Device Details</h2>
                                <button type="button" onClick={() => setIsEditModalOpen(false)} className="text-slate-400 hover:text-slate-600 p-1">
                                    <X size={24} />
                                </button>
                            </div>
                            <div className="p-6 space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Device Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={editFormData.name}
                                        onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm bg-white"
                                        placeholder="e.g. Main Entrance Gate"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Model Name</label>
                                    <input
                                        type="text"
                                        value={editFormData.model}
                                        onChange={(e) => setEditFormData({ ...editFormData, model: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm bg-white"
                                        placeholder="e.g. eSSL K13 Pro"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">IP Address (Static or Detection)</label>
                                    <input
                                        type="text"
                                        value={editFormData.ip_address}
                                        onChange={(e) => setEditFormData({ ...editFormData, ip_address: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm font-mono bg-white"
                                        placeholder="e.g. 192.168.1.100"
                                    />
                                    <p className="mt-1 text-[10px] text-slate-400 italic">Technical Note: Hardware still connects via Push Domain; this field is for your records.</p>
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
        </div>
    );
};

export default DeviceDetail;
