import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { MapPin, Plus, Edit, Trash2, X, Map } from 'lucide-react';
import { cn } from '../lib/utils';
import { useNavigate } from 'react-router-dom';

const Branches = () => {
    const navigate = useNavigate();
    const [branches, setBranches] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [formData, setFormData] = useState({ name: '', location: '' });
    const [editingId, setEditingId] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        fetchBranches();
    }, []);

    const fetchBranches = async () => {
        try {
            setLoading(true);
            const snap = await getDocs(query(collection(db, 'branches'), orderBy('name')));
            setBranches(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) {
            console.error('Error fetching branches:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            if (editingId) {
                await updateDoc(doc(db, 'branches', editingId), formData);
                alert('Branch updated successfully!');
            } else {
                await addDoc(collection(db, 'branches'), formData);
                alert('Branch added successfully!');
            }
            setIsModalOpen(false);
            setEditingId(null);
            setFormData({ name: '', location: '' });
            fetchBranches();
        } catch (error) {
            alert('Error: ' + error.message);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleEdit = (branch) => {
        setEditingId(branch.id);
        setFormData({ name: branch.name, location: branch.location || '' });
        setIsModalOpen(true);
    };

    const handleDelete = async (branchId) => {
        const id = String(branchId);
        if (!window.confirm('Are you sure you want to delete this branch? This will fail if there are employees or devices assigned to it.')) return;
        try {
            // First, check for employees (check both string and number IDs)
            const empSnap = await getDocs(query(collection(db, 'employees'), where('branch_id', 'in', [id, Number(id)])));
            if (!empSnap.empty) {
                alert(`Cannot delete: There are ${empSnap.size} employees assigned to this branch. Please move or delete them first.`);
                return;
            }

            // Check for devices
            const devSnap = await getDocs(query(collection(db, 'devices'), where('branch_id', 'in', [id, Number(id)])));
            if (!devSnap.empty) {
                alert(`Cannot delete: There are ${devSnap.size} devices assigned to this branch. Please move or delete them first.`);
                return;
            }

            await deleteDoc(doc(db, 'branches', id));
            alert('Branch deleted successfully!');
            fetchBranches();
        } catch (error) {
            console.error('Error deleting branch:', error);
            alert('Error deleting branch: ' + error.message);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <h1 className="text-3xl font-bold text-slate-800">Branches</h1>
                <button
                    onClick={() => {
                        setEditingId(null);
                        setFormData({ name: '', location: '' });
                        setIsModalOpen(true);
                    }}
                    className="flex items-center space-x-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-lg transition-colors shadow-sm"
                >
                    <Plus size={20} />
                    <span>Add Branch</span>
                </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {loading ? (
                    <div className="col-span-full text-center py-12 text-slate-400">Loading branches...</div>
                ) : branches.length === 0 ? (
                    <div className="col-span-full text-center py-12 text-slate-400">No branches found. Add one to get started.</div>
                ) : (
                    branches.map((branch) => (
                        <div key={branch.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-md transition-all group">
                            <div className="flex justify-between items-start mb-4">
                                <div className="h-12 w-12 rounded-xl bg-sky-50 flex items-center justify-center text-sky-600">
                                    <MapPin size={24} />
                                </div>
                                <div className="flex space-x-1">
                                    <button onClick={() => handleEdit(branch)} className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                                        <Edit size={18} />
                                    </button>
                                    <button onClick={() => handleDelete(branch.id)} className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                        <Trash2 size={18} />
                                    </button>
                                </div>
                            </div>
                            <h3 className="text-xl font-bold text-slate-800 mb-1">{branch.name}</h3>
                            <p className="text-slate-500 text-sm mb-4 min-h-[40px]">{branch.location || 'No location details provided'}</p>
                            <div className="pt-4 border-t border-slate-50 flex items-center justify-between">
                                <div className="flex items-center text-xs text-slate-400">
                                    <Map size={14} className="mr-1" />
                                    <span>Location Profile</span>
                                </div>
                                <button
                                    onClick={() => navigate(`/admin/branches/${branch.id}`)}
                                    className="text-sky-600 font-bold text-xs hover:bg-sky-50 px-3 py-1.5 rounded-lg transition-colors"
                                >
                                    Manage
                                </button>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {isModalOpen && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-200">
                        <form onSubmit={handleSubmit}>
                            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-sky-50/30">
                                <h2 className="text-xl font-bold text-sky-900">{editingId ? 'Edit Branch' : 'Add New Branch'}</h2>
                                <button type="button" onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                                    <X size={24} />
                                </button>
                            </div>
                            <div className="p-6 space-y-4">
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Branch Name</label>
                                    <input
                                        type="text"
                                        required
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                                        placeholder="e.g. Main Branch"
                                    />
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">Location Details</label>
                                    <textarea
                                        value={formData.location}
                                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                        className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm resize-none"
                                        rows="3"
                                        placeholder="Address, Phone, etc."
                                    />
                                </div>
                            </div>
                            <div className="p-6 flex justify-end space-x-3 bg-slate-50/50">
                                <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-2 text-slate-500 hover:bg-slate-50 rounded-lg transition-colors font-medium text-sm">Cancel</button>
                                <button type="submit" disabled={isSubmitting} className="px-8 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg font-bold transition-all shadow-md hover:shadow-lg text-sm disabled:opacity-50">
                                    {isSubmitting ? 'Saving...' : 'Save Branch'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Branches;
