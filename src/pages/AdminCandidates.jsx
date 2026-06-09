import React, { useEffect, useState, useMemo } from 'react';
import { collection, query, getDocs, doc, updateDoc, deleteDoc, addDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import { useAuth } from '../lib/auth';
import { 
    Search, Users, CheckCircle2, XCircle, Clock, FileText, 
    Upload, Trash2, Eye, Award, ExternalLink, Calendar, Filter,
    ChevronRight, CornerDownRight, X, AlertCircle, ArrowLeft, ArrowUpRight,
    Briefcase
} from 'lucide-react';
import { cn } from '../lib/utils';

const AdminCandidates = () => {
    const { role } = useAuth();
    const isSuperAdmin = role === 'superadmin';
    const isAdmin = role === 'admin';
    const isAuthorized = isSuperAdmin || isAdmin;

    // States
    const [candidates, setCandidates] = useState([]);
    const [selectedCandidate, setSelectedCandidate] = useState(null);
    const [candidateDocs, setCandidateDocs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [expFilter, setExpFilter] = useState('all');

    // Remarks & Status update
    const [adminRemarks, setAdminRemarks] = useState('');
    const [candidateStatus, setCandidateStatus] = useState('pending');
    const [updatingStatus, setUpdatingStatus] = useState(false);

    // Upload Document States (Admin-only)
    const [isUploadOpen, setIsUploadOpen] = useState(false);
    const [uploadDocType, setUploadDocType] = useState('degree_certificate');
    const [uploadFile, setUploadFile] = useState(null);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        if (isAuthorized) {
            fetchCandidates();
        }
    }, [role]);

    // Fetch All Candidates (via API Bypass)
    const fetchCandidates = async () => {
        setLoading(true);
        try {
            const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
            const response = await fetch(`${apiUrl}/api/candidates`);
            if (!response.ok) throw new Error('Failed to fetch from API');
            const list = await response.json();
            // Sort by applied_at desc
            list.sort((a, b) => new Date(b.applied_at || 0) - new Date(a.applied_at || 0));
            setCandidates(list);
        } catch (error) {
            console.error('Error fetching candidates:', error);
            alert('Failed to load candidate profiles: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    // Fetch documents for the active candidate (via API Bypass)
    const fetchCandidateDocs = async (candidateId) => {
        try {
            const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
            const response = await fetch(`${apiUrl}/api/candidates/${candidateId}/documents`);
            if (!response.ok) throw new Error('Failed to fetch candidate documents');
            const filtered = await response.json();
            setCandidateDocs(filtered);
        } catch (error) {
            console.error('Error fetching candidate documents:', error);
        }
    };

    // Filtered list
    const filteredCandidates = useMemo(() => {
        return candidates.filter(c => {
            const matchesSearch = 
                (c.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (c.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (c.applied_role || '').toLowerCase().includes(searchQuery.toLowerCase());
            
            const matchesStatus = statusFilter === 'all' || c.status === statusFilter;
            const matchesExp = expFilter === 'all' || c.experience_level === expFilter;

            return matchesSearch && matchesStatus && matchesExp;
        });
    }, [candidates, searchQuery, statusFilter, expFilter]);

    // Counters
    const metrics = useMemo(() => {
        return {
            total: candidates.length,
            pending: candidates.filter(c => c.status === 'pending').length,
            shortlisted: candidates.filter(c => c.status === 'shortlisted').length,
            freshers: candidates.filter(c => c.experience_level === 'fresher').length,
            experienced: candidates.filter(c => c.experience_level === 'experienced').length
        };
    }, [candidates]);

    // Handle candidate selection
    const handleSelectCandidate = (candidate) => {
        setSelectedCandidate(candidate);
        setCandidateStatus(candidate.status || 'pending');
        setAdminRemarks(candidate.admin_remarks || '');
        setCandidateDocs([]);
        fetchCandidateDocs(candidate.id);
    };

    // Update Status & Remarks (via API Bypass)
    const handleUpdateReview = async (e) => {
        e.preventDefault();
        if (!selectedCandidate) return;

        setUpdatingStatus(true);
        try {
            const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
            const response = await fetch(`${apiUrl}/api/candidates/${selectedCandidate.id}/review`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    status: candidateStatus,
                    admin_remarks: adminRemarks.trim()
                })
            });
            if (!response.ok) throw new Error('Failed to update review status on server');

            // Update local state
            setCandidates(prev => prev.map(c => 
                c.id === selectedCandidate.id 
                    ? { ...c, status: candidateStatus, admin_remarks: adminRemarks.trim() } 
                    : c
            ));
            setSelectedCandidate(prev => ({
                ...prev,
                status: candidateStatus,
                admin_remarks: adminRemarks.trim()
            }));

            alert('Application review updated successfully!');
        } catch (error) {
            console.error('Error updating review:', error);
            alert('Failed to update status: ' + error.message);
        } finally {
            setUpdatingStatus(false);
        }
    };

    // Upload document (Admin Only - via API Bypass)
    const handleAdminUpload = async (e) => {
        e.preventDefault();
        if (!isAdmin) return;
        if (!uploadFile || !selectedCandidate) return;

        setUploading(true);
        try {
            let downloadUrl = '';
            let isStorageSaved = false;

            // Try storage
            try {
                const storagePath = `candidates/${selectedCandidate.id}/${uploadDocType}_${Date.now()}_${uploadFile.name}`;
                const fileRef = ref(storage, storagePath);
                await uploadBytes(fileRef, uploadFile);
                downloadUrl = await getDownloadURL(fileRef);
                isStorageSaved = true;
            } catch (error) {
                console.warn('[Storage upload failed] Falling back to Firestore base64:', error.message);
                if (uploadFile.size > 800 * 1024) {
                    throw new Error('File is too large for Firestore base64 backup. Compress to <800KB or setup Firebase Storage.');
                }
                downloadUrl = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.readAsDataURL(uploadFile);
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = err => reject(err);
                });
            }

            const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
            const response = await fetch(`${apiUrl}/api/candidates/${selectedCandidate.id}/documents`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    document_type: uploadDocType,
                    file_name: uploadFile.name,
                    file_url: downloadUrl,
                    is_fallback_base64: !isStorageSaved
                })
            });
            if (!response.ok) throw new Error('Failed to record document on server');

            alert('Document uploaded successfully!');
            
            // Reset & Refresh docs
            setUploadFile(null);
            setIsUploadOpen(false);
            fetchCandidateDocs(selectedCandidate.id);
        } catch (error) {
            console.error('Admin upload error:', error);
            alert('Failed to upload document: ' + error.message);
        } finally {
            setUploading(false);
        }
    };

    // Delete document (Admin Only - via API Bypass)
    const handleAdminDeleteDoc = async (docItem) => {
        if (!isAdmin) return;
        if (!window.confirm(`Are you sure you want to permanently delete candidate's ${docItem.document_type}?`)) return;

        try {
            // Delete from Storage if present
            if (docItem.file_url && !docItem.is_fallback_base64 && docItem.file_url.includes('firebasestorage')) {
                try {
                    const decoded = decodeURIComponent(docItem.file_url);
                    const path = decoded.split('/o/')[1]?.split('?')[0];
                    if (path) {
                        await deleteObject(ref(storage, path));
                    }
                } catch (e) {
                    console.warn('Storage file deletion failed or skipped:', e.message);
                }
            }

            // Delete record via API Bypass
            const apiUrl = import.meta.env.VITE_API_URL || window.location.origin;
            const response = await fetch(`${apiUrl}/api/candidates/documents/${docItem.id}`, {
                method: 'DELETE'
            });
            if (!response.ok) throw new Error('Failed to delete document from server');

            setCandidateDocs(prev => prev.filter(d => d.id !== docItem.id));
            alert('Document deleted successfully!');
        } catch (error) {
            console.error('Error deleting document:', error);
            alert('Failed to delete: ' + error.message);
        }
    };

    // Render badge helper
    const renderStatusBadge = (status) => {
        switch (status) {
            case 'shortlisted':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                        <CheckCircle2 size={12} />
                        Shortlisted
                    </span>
                );
            case 'rejected':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-100">
                        <XCircle size={12} />
                        Rejected
                    </span>
                );
            case 'reviewing':
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-100">
                        <Clock size={12} />
                        Reviewing
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-100">
                        <Clock size={12} />
                        Pending
                    </span>
                );
        }
    };

    if (!isAuthorized) {
        return (
            <div className="font-sans min-h-[60vh] flex flex-col items-center justify-center text-center p-8 bg-white rounded-3xl border border-slate-100 shadow-sm">
                <AlertCircle size={64} className="text-red-500 mb-4 animate-bounce" />
                <h2 className="text-2xl font-black text-slate-800">Clearance Denied</h2>
                <p className="text-slate-500 mt-2 max-w-md font-semibold">You do not have the required administrative role (Admin or Super Admin) to access candidate profiles.</p>
            </div>
        );
    }

    return (
        <div className="font-sans min-h-screen bg-slate-50/50 p-6 md:p-10">
            {/* Split Screen Master View */}
            {!selectedCandidate ? (
                /* MASTER TABLE VIEW */
                <div>
                    {/* Header */}
                    <div className="mb-8">
                        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Candidate Pipeline</h1>
                        <p className="text-slate-500 mt-1">Review applicant profiles, experience history, and verification files.</p>
                    </div>

                    {/* Metrics Bar */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5 mb-8">
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                            <div className="p-3 bg-sky-50 rounded-xl text-sky-600">
                                <Users size={20} />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Applied</p>
                                <h3 className="text-xl font-black text-slate-800 mt-0.5">{metrics.total}</h3>
                            </div>
                        </div>
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                            <div className="p-3 bg-amber-50 rounded-xl text-amber-600">
                                <Clock size={20} />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Pending Review</p>
                                <h3 className="text-xl font-black text-slate-800 mt-0.5">{metrics.pending}</h3>
                            </div>
                        </div>
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                            <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                                <CheckCircle2 size={20} />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Shortlisted</p>
                                <h3 className="text-xl font-black text-slate-800 mt-0.5">{metrics.shortlisted}</h3>
                            </div>
                        </div>
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                            <div className="p-3 bg-violet-50 rounded-xl text-violet-600">
                                <Award size={20} />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Freshers</p>
                                <h3 className="text-xl font-black text-slate-800 mt-0.5">{metrics.freshers}</h3>
                            </div>
                        </div>
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm flex items-center gap-4">
                            <div className="p-3 bg-indigo-50 rounded-xl text-indigo-600">
                                <Briefcase size={20} />
                            </div>
                            <div>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Experienced</p>
                                <h3 className="text-xl font-black text-slate-800 mt-0.5">{metrics.experienced}</h3>
                            </div>
                        </div>
                    </div>

                    {/* Filter & Search Bar */}
                    <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row gap-4 mb-6">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3.5 top-3.5 text-slate-400" size={16} />
                            <input 
                                type="text" 
                                value={searchQuery}
                                onChange={e => setSearchQuery(e.target.value)}
                                placeholder="Search candidates by name, email, or role..."
                                className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm font-semibold"
                            />
                        </div>
                        <div className="flex flex-wrap gap-3">
                            <div className="flex items-center gap-2">
                                <Filter size={14} className="text-slate-400" />
                                <select
                                    value={statusFilter}
                                    onChange={e => setStatusFilter(e.target.value)}
                                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer focus:outline-none"
                                >
                                    <option value="all">All Status</option>
                                    <option value="pending">Pending</option>
                                    <option value="reviewing">Reviewing</option>
                                    <option value="shortlisted">Shortlisted</option>
                                    <option value="rejected">Rejected</option>
                                </select>
                            </div>
                            <div className="flex items-center gap-2">
                                <Briefcase size={14} className="text-slate-400" />
                                <select
                                    value={expFilter}
                                    onChange={e => setExpFilter(e.target.value)}
                                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer focus:outline-none"
                                >
                                    <option value="all">All Experience</option>
                                    <option value="fresher">Fresher</option>
                                    <option value="experienced">Experienced</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Candidates Table Grid */}
                    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="bg-slate-50/75 border-b border-slate-100 text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                        <th className="py-4 px-6">Candidate Name</th>
                                        <th className="py-4 px-4">Target Position</th>
                                        <th className="py-4 px-4">Exp Level</th>
                                        <th className="py-4 px-4">Applied Date</th>
                                        <th className="py-4 px-4 text-center">Status</th>
                                        <th className="py-4 px-6 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                                    {loading ? (
                                        <tr>
                                            <td colSpan="6" className="py-12 text-center text-slate-400">
                                                <div className="w-8 h-8 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                                                Auditing Pipeline profiles...
                                            </td>
                                        </tr>
                                    ) : filteredCandidates.length === 0 ? (
                                        <tr>
                                            <td colSpan="6" className="py-12 text-center text-slate-400">
                                                No candidates found matching the criteria.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredCandidates.map(candidate => (
                                            <tr key={candidate.id} className="hover:bg-slate-50/50 transition-colors">
                                                <td className="py-4 px-6">
                                                    <div className="font-bold text-slate-900">{candidate.name}</div>
                                                    <div className="text-xs text-slate-400 font-semibold">{candidate.email}</div>
                                                </td>
                                                <td className="py-4 px-4 text-slate-600 font-bold">{candidate.applied_role}</td>
                                                <td className="py-4 px-4">
                                                    <span className={cn(
                                                        "px-2.5 py-1 rounded-lg text-xs font-bold uppercase tracking-wider",
                                                        candidate.experience_level === 'experienced' 
                                                            ? "bg-indigo-50 text-indigo-700" 
                                                            : "bg-violet-50 text-violet-700"
                                                    )}>
                                                        {candidate.experience_level}
                                                    </span>
                                                </td>
                                                <td className="py-4 px-4 text-slate-400 font-semibold">
                                                    {candidate.applied_at ? new Date(candidate.applied_at).toLocaleDateString() : 'N/A'}
                                                </td>
                                                <td className="py-4 px-4 text-center">
                                                    {renderStatusBadge(candidate.status)}
                                                </td>
                                                <td className="py-4 px-6 text-right">
                                                    <button
                                                        onClick={() => handleSelectCandidate(candidate)}
                                                        className="px-4 py-2 bg-sky-50 hover:bg-sky-100 text-sky-700 hover:text-sky-800 rounded-xl font-bold flex items-center gap-1.5 ml-auto text-xs transition-all shadow-sm hover:shadow"
                                                    >
                                                        <Eye size={13} />
                                                        Review Profile
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            ) : (
                /* DETAIL PANEL SCREEN */
                <div className="animate-fadeIn">
                    {/* Breadcrumbs / Back button */}
                    <button 
                        onClick={() => setSelectedCandidate(null)}
                        className="mb-6 px-4 py-2 border border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-800 bg-white rounded-xl font-bold flex items-center gap-2 transition-all text-xs uppercase tracking-wider shadow-sm hover:shadow"
                    >
                        <ArrowLeft size={14} />
                        Back to Pipeline
                    </button>

                    {/* Detail Grid */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                        
                        {/* Profile Summary & Status Reviews (Left Side - Col 5) */}
                        <div className="lg:col-span-5 space-y-6">
                            
                            {/* Candidate Card */}
                            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm relative overflow-hidden">
                                <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-sky-500/5 translate-x-10 -translate-y-10" />
                                
                                <div className="flex items-start gap-4 mb-6">
                                    <div className="h-14 w-14 bg-sky-500/10 border border-sky-500/20 text-sky-600 rounded-2xl flex items-center justify-center shadow-sm shrink-0">
                                        <Users size={26} />
                                    </div>
                                    <div>
                                        <h2 className="text-xl font-extrabold text-slate-900">{selectedCandidate.name}</h2>
                                        <p className="text-xs font-bold text-sky-600 uppercase tracking-widest mt-0.5">{selectedCandidate.applied_role}</p>
                                        <div className="mt-2.5">{renderStatusBadge(selectedCandidate.status)}</div>
                                    </div>
                                </div>

                                <div className="space-y-4 border-t border-slate-50 pt-5 text-sm font-semibold text-slate-700">
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-400 text-xs">Email Address</span>
                                        <span className="text-slate-800 select-all">{selectedCandidate.email}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-400 text-xs">Phone Number</span>
                                        <span className="text-slate-800">{selectedCandidate.phone}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-slate-400 text-xs">Applied Date</span>
                                        <span className="text-slate-800">
                                            {selectedCandidate.applied_at ? new Date(selectedCandidate.applied_at).toLocaleString() : 'N/A'}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Work / Academic details Card */}
                            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                                <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-widest mb-4 border-b border-slate-50 pb-2.5">
                                    {selectedCandidate.experience_level === 'experienced' ? 'Experience Profile' : 'Academic Credentials'}
                                </h3>

                                {selectedCandidate.experience_level === 'experienced' ? (
                                    /* EXPERIENCED DETAILS DETAILS */
                                    <div className="space-y-4 text-sm font-semibold text-slate-700">
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-400 text-xs">Total Work Experience</span>
                                            <span className="text-indigo-700 font-bold bg-indigo-50 px-2.5 py-1 rounded-lg">
                                                {selectedCandidate.experience_details?.years_of_experience || '0'} Years
                                            </span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-400 text-xs">Current Designation</span>
                                            <span className="text-slate-800">{selectedCandidate.experience_details?.designation || 'N/A'}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-400 text-xs">Current/Last Company</span>
                                            <span className="text-slate-800 font-bold">{selectedCandidate.experience_details?.current_company || 'N/A'}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-400 text-xs">Notice Period</span>
                                            <span className="text-slate-800">{selectedCandidate.experience_details?.notice_period_days || 'Immediate'} Days</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-400 text-xs">Current CTC</span>
                                            <span className="text-slate-800">{selectedCandidate.experience_details?.current_ctc ? `${selectedCandidate.experience_details.current_ctc} LPA` : 'Confidential'}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-400 text-xs">Expected CTC</span>
                                            <span className="text-slate-800 font-bold text-sky-600">{selectedCandidate.experience_details?.expected_ctc ? `${selectedCandidate.experience_details.expected_ctc} LPA` : 'Neg.'}</span>
                                        </div>
                                    </div>
                                ) : (
                                    /* FRESHER DETAILS DETAILS */
                                    <div className="space-y-4 text-sm font-semibold text-slate-700">
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-400 text-xs">Degree / Specialization</span>
                                            <span className="text-slate-800 font-bold">{selectedCandidate.experience_details?.degree || 'N/A'}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-400 text-xs">Graduation Year</span>
                                            <span className="text-slate-800">{selectedCandidate.experience_details?.graduation_year || 'N/A'}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-slate-400 text-xs">CGPA / Percentage</span>
                                            <span className="text-violet-700 font-bold bg-violet-50 px-2.5 py-1 rounded-lg">
                                                {selectedCandidate.experience_details?.cgpa_percentage || 'N/A'}
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Status Change and Remarks Form */}
                            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                                <h3 className="text-sm font-extrabold text-slate-800 uppercase tracking-widest mb-4 border-b border-slate-50 pb-2.5">Recruitment Evaluation</h3>
                                <form onSubmit={handleUpdateReview} className="space-y-4">
                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Review Status</label>
                                        <select
                                            value={candidateStatus}
                                            onChange={e => setCandidateStatus(e.target.value)}
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-bold cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500/50"
                                        >
                                            <option value="pending">Pending</option>
                                            <option value="reviewing">Reviewing</option>
                                            <option value="shortlisted">Shortlist Profile</option>
                                            <option value="rejected">Reject Profile</option>
                                        </select>
                                    </div>

                                    <div className="space-y-2">
                                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Recruiter Remarks / Notes</label>
                                        <textarea
                                            value={adminRemarks}
                                            onChange={e => setAdminRemarks(e.target.value)}
                                            rows="4"
                                            placeholder="Write internal recruitment review comments here..."
                                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-sky-500/50 placeholder-slate-400"
                                        />
                                    </div>

                                    <button
                                        type="submit"
                                        disabled={updatingStatus}
                                        className="w-full py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-sky-600/10 hover:shadow-sky-500/20 transition-all text-xs uppercase tracking-wider"
                                    >
                                        {updatingStatus ? 'Updating Reviews...' : 'Save Evaluation Remarks'}
                                        <CheckCircle2 size={15} />
                                    </button>
                                </form>
                            </div>

                        </div>

                        {/* Verification Attachments (Right Side - Col 7) */}
                        <div className="lg:col-span-7 space-y-6">
                            
                            {/* Documents Vault Card */}
                            <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm">
                                <div className="flex justify-between items-center mb-6 border-b border-slate-50 pb-3">
                                    <div>
                                        <h3 className="text-base font-extrabold text-slate-900">Verification Files Vault</h3>
                                        <p className="text-slate-400 text-xs mt-0.5">Uploaded credentials and resume documents.</p>
                                    </div>

                                    {/* Admin-only Upload Button */}
                                    {isAdmin && (
                                        <button
                                            onClick={() => setIsUploadOpen(!isUploadOpen)}
                                            className="px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold flex items-center gap-1.5 text-xs transition-all shadow-sm"
                                        >
                                            <Upload size={13} />
                                            Upload File
                                        </button>
                                    )}
                                </div>

                                {/* ADMIN ONLY: UPLOAD DRAWER/ACCORDION */}
                                {isAdmin && isUploadOpen && (
                                    <form onSubmit={handleAdminUpload} className="bg-slate-50 p-4 border border-slate-100 rounded-2xl mb-6 space-y-4 animate-fadeIn">
                                        <div className="flex justify-between items-center">
                                            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-1.5">
                                                <CornerDownRight size={13} className="text-sky-500" />
                                                Upload Document Metadata
                                            </span>
                                            <button 
                                                type="button" 
                                                onClick={() => setIsUploadOpen(false)}
                                                className="text-slate-400 hover:text-slate-600"
                                            >
                                                <X size={15} />
                                            </button>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Document Type</label>
                                                <select
                                                    value={uploadDocType}
                                                    onChange={e => setUploadDocType(e.target.value)}
                                                    className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold focus:outline-none cursor-pointer"
                                                >
                                                    <option value="resume">Resume / CV</option>
                                                    <option value="degree_certificate">Degree / Graduation Certificate</option>
                                                    <option value="id_proof">KYC / Identity Document</option>
                                                    <option value="experience_letter">Experience / Relieving Letter</option>
                                                    <option value="other">Other Document</option>
                                                </select>
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">Choose File</label>
                                                <input 
                                                    type="file" 
                                                    onChange={e => setUploadFile(e.target.files?.[0] || null)}
                                                    className="w-full text-xs font-semibold text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-[10px] file:font-bold file:bg-sky-50 file:text-sky-700 hover:file:bg-sky-100 cursor-pointer" 
                                                />
                                            </div>
                                        </div>

                                        <button
                                            type="submit"
                                            disabled={uploading || !uploadFile}
                                            className={cn(
                                                "w-full py-2 rounded-xl font-bold flex items-center justify-center gap-1.5 text-xs transition-all uppercase tracking-wider",
                                                uploading || !uploadFile
                                                    ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                                                    : "bg-sky-600 hover:bg-sky-500 text-white shadow-sm"
                                            )}
                                        >
                                            {uploading ? 'Uploading File...' : 'Upload Document'}
                                            <Upload size={13} />
                                        </button>
                                    </form>
                                )}

                                {/* Attachments List */}
                                <div className="space-y-4">
                                    {candidateDocs.length === 0 ? (
                                        <div className="py-10 text-center text-slate-400 text-xs font-semibold">
                                            No verification files uploaded yet for this candidate.
                                        </div>
                                    ) : (
                                        candidateDocs.map(docItem => (
                                            <div 
                                                key={docItem.id} 
                                                className="p-4 bg-slate-50 border border-slate-100 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div className="p-2.5 bg-sky-500/10 border border-sky-500/20 text-sky-600 rounded-xl shrink-0 mt-0.5">
                                                        <FileText size={18} />
                                                    </div>
                                                    <div>
                                                        <h4 className="text-sm font-extrabold text-slate-800 capitalize">
                                                            {docItem.document_type.replace('_', ' ')}
                                                        </h4>
                                                        <p className="text-[10px] text-slate-400 truncate max-w-[200px] md:max-w-md font-semibold mt-0.5" title={docItem.file_name}>
                                                            {docItem.file_name}
                                                        </p>
                                                        <span className="inline-block text-[9px] font-bold text-slate-400 tracking-wider bg-slate-200/50 px-1.5 py-0.5 rounded-md mt-1">
                                                            {docItem.uploaded_at ? new Date(docItem.uploaded_at).toLocaleString() : 'Date N/A'}
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2 sm:ml-auto">
                                                    {/* Preview Button */}
                                                    <a 
                                                        href={docItem.file_url} 
                                                        target="_blank" 
                                                        rel="noopener noreferrer"
                                                        className="p-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 hover:text-slate-800 rounded-xl transition-all shadow-sm hover:shadow"
                                                        title="View Document"
                                                    >
                                                        <ExternalLink size={15} />
                                                    </a>

                                                    {/* Admin-only Delete Button */}
                                                    {isAdmin && (
                                                        <button 
                                                            onClick={() => handleAdminDeleteDoc(docItem)}
                                                            className="p-2 bg-white hover:bg-red-50 border border-slate-200 hover:border-red-100 text-slate-400 hover:text-red-500 rounded-xl transition-all shadow-sm hover:shadow"
                                                            title="Delete Document"
                                                        >
                                                            <Trash2 size={15} />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        </div>

                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminCandidates;
