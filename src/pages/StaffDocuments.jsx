import React, { useEffect, useState, useMemo, useRef } from 'react';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, getDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import { useAuth } from '../lib/auth';
import { format } from 'date-fns';
import { 
    Upload, Trash2, CheckCircle2, XCircle, AlertCircle, Clock, 
    Search, FileText, Plus, Eye, ArrowLeft, Filter, Folder, 
    UserCheck, RefreshCw, FileDown, ShieldAlert, PenTool, Check, Award,
    Briefcase, GraduationCap
} from 'lucide-react';
import { cn } from '../lib/utils';

// Dynamic checklists definitions
const BASE_REQUIRED_DOCUMENTS = [
    { type: 'KYC (Aadhaar & PAN)', description: 'Aadhaar Card, PAN Card, or other valid KYC identity documents' },
    { type: 'Education Certificates', description: 'Degree certificate or highest qualification educational documents' }
];

const EXPERIENCED_REQUIRED_DOCUMENTS = [
    { type: 'KYC (Aadhaar & PAN)', description: 'Aadhaar Card, PAN Card, or other valid KYC identity documents' },
    { type: 'Education Certificates', description: 'Degree certificate or highest qualification educational documents' },
    { type: 'Resume', description: 'Latest updated curriculum vitae' },
    { type: 'Photo Copy', description: 'Recent passport size photograph' },
    { type: 'PF \\ ESI', description: 'Previous PF UAN card or ESI registration documents' },
    { type: 'Bank Account Statement', description: 'Bank statement of your salary account from the last 6 months' },
    { type: 'Experience Certificate or Relieving Letter', description: 'Experience certificate or Relieving letter or formal exit confirmation from your previous employer' },
    { type: 'Payslip Last 3 Month', description: 'Payslips or salary certificates from the last 3 months of employment' },
    { type: 'Signed Resignation Letter or Termination Acknowledgment', description: 'Copy of your signed resignation letter or formal termination acknowledgment of the employer' }
];

// Pre-seeded E-Sign Agreements
const DEFAULT_ESIGN_AGREEMENTS = [
    { 
        id: 'nda_default', 
        type: 'NDA & Confidentiality Agreement', 
        description: 'Agreement to maintain strict confidentiality of customer logs, attendance databases, and device tokens.',
        content: `LASAK TRACKER - NON-DISCLOSURE & CONFIDENTIALITY AGREEMENT

This Agreement is entered into by and between Lasak Tech and the signing Employee. 

1. Confidential Information: The Employee agrees to hold all proprietary systems, device data, biometric fingerprints, RFID records, customer locations, and database tokens in absolute confidence.
2. Term: The obligations under this Agreement shall survive the termination of the Employee's relationship with Lasak Tech indefinitely.
3. Remedies: In the event of a breach, Lasak Tech shall be entitled to seek injunctive relief and damages in accordance with governing laws.
4. E-Signature: By digitally drawing your signature below, you confirm that you have read, understood, and agreed to all clauses defined in this NDA.`
    },
    { 
        id: 'code_conduct_default', 
        type: 'Corporate Code of Conduct', 
        description: 'Standard employment regulations regarding shift attendance compliance and biometric registration safety rules.',
        content: `LASAK TRACKER - CORPORATE CODE OF CONDUCT

This document defines the attendance tracking regulations for all registered staff.

1. Biometric Registration: Employees are strictly forbidden from logging biometric clock-in scans on behalf of other staff members. 
2. Shift Schedule: Clock-ins recorded after 10:00 AM are flagged as Late Arrivals. Target attendance must exceed 22 days per month.
3. Device Safety: Employees must not tamper with, restart, or alter the firewall configurations of branches biometric ADMS hardware.
4. Consent: By digitally drawing your signature below, you acknowledge and agree to comply fully with these regulations.`
    }
];

const StaffDocuments = () => {
    const { role, user, branchId } = useAuth();
    const isAdminView = role === 'superadmin' || role === 'admin' || role === 'branch_admin' || role === 'manager';
    const isReadOnly = role === 'manager';
    const isAuthorized = role === 'superadmin' || role === 'admin' || role === 'employee' || role === 'branch_admin' || role === 'manager';

    // State
    const [employees, setEmployees] = useState([]);
    const [selectedEmployee, setSelectedEmployee] = useState(null);
    const [employeeExperienceLevel, setEmployeeExperienceLevel] = useState('fresher'); // 'fresher' | 'experienced'
    const [documents, setDocuments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState({});
    const [searchQuery, setSearchQuery] = useState('');
    const [deptFilter, setDeptFilter] = useState('');
    const [previewDoc, setPreviewDoc] = useState(null);
    const [activeTab, setActiveTab] = useState('documents'); // 'documents' | 'contracts' | 'esign'
    
    // E-Sign Specific State
    const [signingAgreement, setSigningAgreement] = useState(null);
    const [signatureType, setSignatureType] = useState('draw'); // 'draw' | 'type'
    const [typedSignatureName, setTypedSignatureName] = useState('');
    const canvasRef = useRef(null);
    const [isDrawing, setIsDrawing] = useState(false);
    const [hasDrawn, setHasDrawn] = useState(false);

    // Classification Initializer states
    const [pendingClassificationEmployee, setPendingClassificationEmployee] = useState(null);
    const [isClassificationPromptOpen, setIsClassificationPromptOpen] = useState(false);

    // Modal states
    const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
    const [rejectingDocId, setRejectingDocId] = useState(null);
    const [rejectRemarks, setRejectRemarks] = useState('');
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [uploadDocType, setUploadDocType] = useState('Aadhaar Card');
    const [customDocName, setCustomDocName] = useState('');
    const [uploadFile, setUploadFile] = useState(null);
    const [uploadCategory, setUploadCategory] = useState('documents'); // 'documents' | 'contracts'

    // Load initial data
    useEffect(() => {
        if (isAdminView) {
            fetchEmployees();
        } else if (user) {
            fetchEmployeeDocuments(user.uid);
        }
    }, [user, role, branchId]);

    // Fetch all employees (Admin View)
    const fetchEmployees = async () => {
        setLoading(true);
        try {
            let constraints = [];
            if (role === 'branch_admin' && branchId) {
                constraints.push(where('branch_id', '==', branchId));
            }
            const empSnap = await getDocs(query(collection(db, 'employees'), ...constraints));
            const empList = empSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            
            // Enrich with compliance rates with strict try-catch resilience
            let docsList = [];
            try {
                const docsSnap = await getDocs(collection(db, 'staff_documents'));
                docsList = docsSnap.docs.map(d => d.data());
            } catch (docsError) {
                console.warn('[Staff Documents] Resilient catch: Firebase collection staff_documents is empty or requires setup:', docsError.message);
            }
            
            const enrichedEmployees = empList.map(emp => {
                const empDocs = docsList.filter(d => d.employee_id === emp.id);
                const expLevel = emp.experience_level || 'fresher';
                
                const approvedDocsCount = empDocs.filter(d => d.status === 'approved' && d.category === 'documents').length;
                const totalDocsCount = empDocs.filter(d => d.category === 'documents').length;
                const pendingDocsCount = empDocs.filter(d => d.status === 'pending').length;
                const signedEsignCount = empDocs.filter(d => d.category === 'esign' && d.status === 'signed').length;
                
                // Dynamic checklist counts: fresher = 2 documents, experienced = 9 documents
                const requiredDocsCount = expLevel === 'experienced' ? 9 : 2;
                const complianceDenominator = requiredDocsCount + 2; // + 2 e-signs
                
                return {
                    ...emp,
                    totalDocs: totalDocsCount,
                    approvedDocs: approvedDocsCount,
                    pendingDocs: pendingDocsCount,
                    signedEsigns: signedEsignCount,
                    complianceRate: Math.min(100, Math.round(((approvedDocsCount + signedEsignCount) / complianceDenominator) * 100))
                };
            });
            
            enrichedEmployees.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
            setEmployees(enrichedEmployees);
        } catch (error) {
            console.error('Error fetching employees:', error);
            alert('Error loading employees database: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    // Fetch documents for a specific employee
    const fetchEmployeeDocuments = async (employeeId) => {
        setLoading(true);
        try {
            // Fetch employee classification level & details
            let currentEmpName = 'Employee';
            let currentEmpEmail = '';
            
            const empDocRef = doc(db, 'employees', employeeId);
            const empDocSnap = await getDoc(empDocRef);
            if (empDocSnap.exists()) {
                const empData = empDocSnap.data();
                currentEmpName = empData.name || 'Employee';
                currentEmpEmail = empData.email || '';
                
                if (!empData.experience_level) {
                    setPendingClassificationEmployee({ id: employeeId, ...empData });
                    setIsClassificationPromptOpen(true);
                    setEmployeeExperienceLevel('fresher');
                } else {
                    setEmployeeExperienceLevel(empData.experience_level);
                }
            } else {
                setEmployeeExperienceLevel('fresher');
            }

            const snap = await getDocs(query(
                collection(db, 'staff_documents'),
                where('employee_id', '==', employeeId)
            ));
            let docsList = snap.docs.map(d => ({ id: d.id, ...d.data() }));

            // Ensure pre-seeded e-sign agreements are present for this employee
            const esignDocs = docsList.filter(d => d.category === 'esign');
            const missingEsigns = DEFAULT_ESIGN_AGREEMENTS.filter(
                def => !esignDocs.some(d => d.agreement_id === def.id)
            );

            if (missingEsigns.length > 0) {
                // If employee lacks e-sign files in DB, inject pending ones
                const bulkEsigns = [];
                for (const def of missingEsigns) {
                    const esignPayload = {
                        employee_id: employeeId,
                        employee_name: currentEmpName,
                        employee_email: currentEmpEmail,
                        category: 'esign',
                        document_type: def.type,
                        agreement_id: def.id,
                        agreement_content: def.content,
                        description: def.description,
                        status: 'pending_signature',
                        url: '',
                        uploaded_at: new Date().toISOString(),
                        remarks: ''
                    };
                    const docRef = await addDoc(collection(db, 'staff_documents'), esignPayload);
                    bulkEsigns.push({ id: docRef.id, ...esignPayload });
                }
                docsList = [...docsList, ...bulkEsigns];
            }

            docsList.sort((a, b) => new Date(b.uploaded_at || 0) - new Date(a.uploaded_at || 0));
            setDocuments(docsList);
        } catch (error) {
            console.error('Error fetching documents:', error);
        } finally {
            setLoading(false);
        }
    };

    // Filter employees
    const filteredEmployees = useMemo(() => {
        return employees.filter(emp => {
            const matchesSearch = 
                (emp.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                (emp.email || '').toLowerCase().includes(searchQuery.toLowerCase());
            const matchesDept = !deptFilter || emp.department === deptFilter;
            return matchesSearch && matchesDept;
        });
    }, [employees, searchQuery, deptFilter]);

    // Unique departments
    const departments = useMemo(() => {
        const depts = new Set(employees.map(e => e.department).filter(Boolean));
        return Array.from(depts);
    }, [employees]);

    // Handle selecting employee
    const handleSelectEmployee = (emp) => {
        setPendingClassificationEmployee(emp);
        setIsClassificationPromptOpen(true);
    };

    // Set experience classification instantly on vault opening
    const handleSelectInitialClassification = async (level) => {
        if (!pendingClassificationEmployee) return;
        const targetId = pendingClassificationEmployee.id;
        try {
            // Find and update the document using fallback logic
            const docRef = doc(db, 'employees', targetId);
            const docSnap = await getDoc(docRef);
            
            if (docSnap.exists()) {
                await updateDoc(docRef, { experience_level: level });
            } else {
                // Search by email fallback
                const currentEmail = pendingClassificationEmployee.email;
                if (currentEmail) {
                    const q = query(collection(db, 'employees'), where('email', '==', currentEmail.toLowerCase().trim()));
                    const querySnap = await getDocs(q);
                    
                    if (!querySnap.empty) {
                        const matchedDocRef = doc(db, 'employees', querySnap.docs[0].id);
                        await updateDoc(matchedDocRef, { 
                            experience_level: level,
                            uid: targetId
                        });
                        
                        if (querySnap.docs[0].id !== targetId) {
                            await setDoc(doc(db, 'employees', targetId), {
                                ...querySnap.docs[0].data(),
                                experience_level: level,
                                uid: targetId
                            }, { merge: true });
                        }
                    } else {
                        await setDoc(docRef, {
                            name: pendingClassificationEmployee.name || 'Employee',
                            email: currentEmail.toLowerCase().trim(),
                            experience_level: level,
                            uid: targetId,
                            role: 'employee'
                        }, { merge: true });
                    }
                } else {
                    await setDoc(docRef, {
                        experience_level: level,
                        uid: targetId
                    }, { merge: true });
                }
            }

            setIsClassificationPromptOpen(false);
            if (isAdminView) {
                setSelectedEmployee(pendingClassificationEmployee);
                setEmployeeExperienceLevel(level);
                fetchEmployeeDocuments(targetId);
                setPendingClassificationEmployee(null);
                fetchEmployees();
            } else {
                setEmployeeExperienceLevel(level);
                fetchEmployeeDocuments(targetId);
                setPendingClassificationEmployee(null);
            }
        } catch (error) {
            console.error('Error setting initial classification:', error);
            alert('Failed to set experience classification: ' + error.message);
        }
    };

    // Update experience classification in Firestore (with double-lookup search fallback)
    const handleUpdateExperienceLevel = async (newLevel) => {
        const targetId = isAdminView && selectedEmployee ? selectedEmployee.id : user?.uid;
        if (!targetId) {
            alert('No target employee identified.');
            return;
        }
        try {
            // 1. Try to find the document by direct ID (UID)
            const docRef = doc(db, 'employees', targetId);
            const docSnap = await getDoc(docRef);
            
            if (docSnap.exists()) {
                await updateDoc(docRef, { experience_level: newLevel });
            } else {
                // 2. Fallback: Search by email in employees collection
                const currentEmail = isAdminView && selectedEmployee ? selectedEmployee.email : user?.email;
                if (currentEmail) {
                    const q = query(collection(db, 'employees'), where('email', '==', currentEmail.toLowerCase().trim()));
                    const querySnap = await getDocs(q);
                    
                    if (!querySnap.empty) {
                        const matchedDocRef = doc(db, 'employees', querySnap.docs[0].id);
                        await updateDoc(matchedDocRef, { 
                            experience_level: newLevel,
                            uid: targetId // Link it for next time
                        });
                        
                        // Also sync to UID-based document if the ID was different
                        if (querySnap.docs[0].id !== targetId) {
                            await setDoc(doc(db, 'employees', targetId), {
                                ...querySnap.docs[0].data(),
                                experience_level: newLevel,
                                uid: targetId
                            }, { merge: true });
                        }
                    } else {
                        // 3. Fallback: Create a new UID-based document
                        await setDoc(docRef, {
                            name: isAdminView && selectedEmployee ? selectedEmployee.name : (user?.displayName || 'Employee'),
                            email: currentEmail?.toLowerCase().trim() || '',
                            experience_level: newLevel,
                            uid: targetId,
                            role: 'employee'
                        }, { merge: true });
                    }
                } else {
                    // Create minimal UID-based document
                    await setDoc(docRef, {
                        experience_level: newLevel,
                        uid: targetId
                    }, { merge: true });
                }
            }

            setEmployeeExperienceLevel(newLevel);
            alert(`Classification updated successfully to: ${newLevel === 'experienced' ? 'Experienced Professional' : 'Fresher Entry'}`);
            
            if (isAdminView) {
                fetchEmployees();
            } else {
                fetchEmployeeDocuments(targetId);
            }
        } catch (error) {
            console.error('Error updating experience classification:', error);
            alert('Failed to update experience level: ' + error.message);
        }
    };

    // Determine active checklists based on experience level
    const activeChecklist = useMemo(() => {
        return employeeExperienceLevel === 'experienced'
            ? EXPERIENCED_REQUIRED_DOCUMENTS
            : BASE_REQUIRED_DOCUMENTS;
    }, [employeeExperienceLevel]);

    // Separate documents by category
    const categorizedDocs = useMemo(() => {
        return {
            documents: documents.filter(d => d.category === 'documents' || (!d.category && activeChecklist.map(r => r.type).includes(d.document_type))),
            contracts: documents.filter(d => d.category === 'contracts'),
            esign: documents.filter(d => d.category === 'esign')
        };
    }, [documents, activeChecklist]);

    // File Upload Handler (Dual Engine: Firebase Storage primary, base64 fallback)
    const handleFileUpload = async (event, docType = null) => {
        const file = event.target.files?.[0];
        if (!file) return;

        const employeeId = isAdminView && selectedEmployee ? selectedEmployee.id : user.uid;
        const currentEmpName = isAdminView && selectedEmployee ? selectedEmployee.name : (user?.displayName || user?.email || 'Employee');
        const currentEmpEmail = isAdminView && selectedEmployee ? selectedEmployee.email : (user?.email || '');
        
        const documentType = docType || uploadDocType;
        const isCustom = documentType === 'Other';
        const finalDocName = isCustom ? (customDocName.trim() || 'Custom Document') : documentType;

        if (file.size > 5 * 1024 * 1024) {
            alert('File size exceeds the 5MB maximum limit.');
            return;
        }

        const loaderKey = docType || 'general';
        setUploading(prev => ({ ...prev, [loaderKey]: true }));

        try {
            let downloadUrl = '';
            let isStorageSaved = false;

            // Try Firebase Storage First
            try {
                const storagePath = `staff_documents/${employeeId}/${Date.now()}_${file.name}`;
                const fileRef = ref(storage, storagePath);
                
                await uploadBytes(fileRef, file);
                downloadUrl = await getDownloadURL(fileRef);
                isStorageSaved = true;
            } catch (storageError) {
                console.warn('[Storage Failed] Falling back to Firestore Base64 encoding.', storageError.message);
                
                if (file.size > 800 * 1024) {
                    throw new Error('Firebase Storage is currently not configured, and this file is too large for Firestore base64 fallback (limit is 800KB).');
                }

                downloadUrl = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.readAsDataURL(file);
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = (err) => reject(err);
                });
            }

            const newDocData = {
                employee_id: employeeId,
                employee_name: currentEmpName,
                employee_email: currentEmpEmail,
                category: uploadCategory,
                document_type: finalDocName,
                file_name: file.name,
                file_type: file.type,
                url: downloadUrl,
                status: isAdminView ? 'approved' : 'pending',
                uploaded_at: new Date().toISOString(),
                uploaded_by: isAdminView ? 'admin' : 'employee',
                is_fallback_base64: !isStorageSaved,
                remarks: ''
            };

            const existingDoc = documents.find(d => d.document_type === finalDocName && d.category === uploadCategory);
            if (existingDoc && !isCustom) {
                await updateDoc(doc(db, 'staff_documents', existingDoc.id), newDocData);
            } else {
                await addDoc(collection(db, 'staff_documents'), newDocData);
            }

            alert(`${finalDocName} uploaded successfully!`);
            fetchEmployeeDocuments(employeeId);
            setIsUploadModalOpen(false);
            setUploadFile(null);
            setCustomDocName('');
        } catch (error) {
            console.error('Upload failure:', error);
            alert('Upload failed: ' + error.message);
        } finally {
            setUploading(prev => ({ ...prev, [loaderKey]: false }));
        }
    };

    // Verify / Approve Document
    const handleApproveDocument = async (docId) => {
        try {
            await updateDoc(doc(db, 'staff_documents', docId), {
                status: 'approved',
                remarks: ''
            });
            setDocuments(prev => prev.map(d => d.id === docId ? { ...d, status: 'approved', remarks: '' } : d));
            alert('Document approved successfully!');
        } catch (error) {
            console.error('Error approving document:', error);
        }
    };

    // Reject Document
    const handleOpenRejectModal = (docId) => {
        setRejectingDocId(docId);
        setRejectRemarks('');
        setIsRejectModalOpen(true);
    };

    const handleRejectDocumentSubmit = async (e) => {
        e.preventDefault();
        if (!rejectRemarks.trim()) {
            alert('Please provide rejection remarks.');
            return;
        }

        try {
            await updateDoc(doc(db, 'staff_documents', rejectingDocId), {
                status: 'rejected',
                remarks: rejectRemarks.trim()
            });
            setDocuments(prev => prev.map(d => d.id === rejectingDocId ? { ...d, status: 'rejected', remarks: rejectRemarks.trim() } : d));
            setIsRejectModalOpen(false);
            alert('Document marked as rejected.');
        } catch (error) {
            console.error('Error rejecting document:', error);
        }
    };

    // Delete Document
    const handleDeleteDocument = async (targetDoc) => {
        if (!window.confirm(`Are you sure you want to permanently delete the ${targetDoc.document_type}?`)) return;

        try {
            if (targetDoc.url && !targetDoc.is_fallback_base64 && targetDoc.url.includes('firebasestorage')) {
                try {
                    const decodedUrl = decodeURIComponent(targetDoc.url);
                    const bucketPath = decodedUrl.split('/o/')[1]?.split('?')[0];
                    if (bucketPath) {
                        await deleteObject(ref(storage, bucketPath));
                    }
                } catch (e) {
                    console.warn('Storage file deletion skipped:', e.message);
                }
            }

            await deleteDoc(doc(db, 'staff_documents', targetDoc.id));
            setDocuments(prev => prev.filter(d => d.id !== targetDoc.id));
            alert('Document deleted successfully!');
        } catch (error) {
            console.error('Error deleting document:', error);
        }
    };

    // Trigger File Download
    const handleDownload = (targetDoc) => {
        try {
            const link = document.createElement('a');
            link.href = targetDoc.url;
            link.download = targetDoc.file_name || `${targetDoc.document_type}`;
            link.target = '_blank';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } catch (err) {
            window.open(targetDoc.url, '_blank');
        }
    };

    // ==========================================
    // HTML5 CANVAS SIGNATURE PAD HANDLERS
    // ==========================================
    const startDrawing = (e) => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#0284c7'; // sky-600

        const rect = canvas.getBoundingClientRect();
        const clientX = e.clientX || e.touches?.[0].clientX;
        const clientY = e.clientY || e.touches?.[0].clientY;
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        ctx.beginPath();
        ctx.moveTo(x, y);
        setIsDrawing(true);
        setHasDrawn(true);
    };

    const draw = (e) => {
        if (!isDrawing) return;
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        const rect = canvas.getBoundingClientRect();
        
        const clientX = e.clientX || e.touches?.[0].clientX;
        const clientY = e.clientY || e.touches?.[0].clientY;
        const x = clientX - rect.left;
        const y = clientY - rect.top;

        ctx.lineTo(x, y);
        ctx.stroke();
    };

    const stopDrawing = () => {
        setIsDrawing(false);
    };

    const clearSignatureCanvas = () => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        setHasDrawn(false);
    };

    // Submit E-Sign Signature
    const handleEsignSubmit = async () => {
        const employeeId = user.uid;
        let signatureUrl = '';

        try {
            if (signatureType === 'draw') {
                const canvas = canvasRef.current;
                if (!canvas || !hasDrawn) {
                    alert('Please draw your signature on the pad before signing.');
                    return;
                }
                signatureUrl = canvas.toDataURL('image/png');
            } else {
                if (!typedSignatureName.trim()) {
                    alert('Please type your signature name.');
                    return;
                }
                
                // Renders typed cursive name into base64 dataUrl using a offscreen canvas
                const offscreenCanvas = document.createElement('canvas');
                offscreenCanvas.width = 400;
                offscreenCanvas.height = 150;
                const ctx = offscreenCanvas.getContext('2d');
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, 400, 150);
                ctx.font = 'italic 32px Georgia, serif';
                ctx.fillStyle = '#0284c7';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(typedSignatureName, 200, 75);
                signatureUrl = offscreenCanvas.toDataURL('image/png');
            }

            const updatedEsignData = {
                status: 'signed',
                url: signatureUrl,
                signed_at: new Date().toISOString(),
                audit_name: user?.displayName || typedSignatureName || user?.email,
                audit_email: user?.email,
                audit_ip: '192.168.1.101', // Local IP signature tracking mockup
                audit_user_agent: navigator.userAgent
            };

            await updateDoc(doc(db, 'staff_documents', signingAgreement.id), updatedEsignData);
            alert('Document e-signed successfully!');
            
            setSigningAgreement(null);
            setTypedSignatureName('');
            setHasDrawn(false);
            fetchEmployeeDocuments(employeeId);
        } catch (error) {
            console.error('E-sign submit error:', error);
            alert('Failed to sign document.');
        }
    };

    const renderStatusBadge = (status, remarks) => {
        switch (status) {
            case 'approved':
            case 'signed':
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-100">
                        <CheckCircle2 size={13} />
                        {status === 'signed' ? 'E-Signed' : 'Approved'}
                    </span>
                );
            case 'rejected':
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-50 text-red-700 border border-red-100 cursor-pointer" title={remarks || "No remarks"}>
                        <XCircle size={13} />
                        Rejected
                    </span>
                );
            default:
                return (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-100">
                        <Clock size={13} />
                        Pending Verification
                    </span>
                );
        }
    };

    // ==========================================
    // SECURITY ACCESS CONTROL CHECK
    // ==========================================
    if (!isAuthorized) {
        return (
            <div className="font-sans min-h-[60vh] flex flex-col items-center justify-center text-center p-8 bg-white rounded-3xl border border-slate-100 shadow-sm">
                <ShieldAlert size={64} className="text-red-500 mb-4 animate-bounce" />
                <h2 className="text-2xl font-black text-slate-800">Security Access Denied</h2>
                <p className="text-slate-500 mt-2 max-w-md font-semibold">You do not have the required administrative clearance to view or manage security documents folders.</p>
            </div>
        );
    }

    // ==========================================
    // RENDER 1: ADMIN COMPLIANCE AUDIT PANEL
    // ==========================================
    if (isAdminView && !selectedEmployee) {
        return (
            <div className="font-sans">
                {/* Header */}
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                    <div>
                        <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">Staff Credentials Portal</h1>
                        <p className="text-slate-500 mt-1">Audit personal records, employment contracts, and signed E-Sign NDA agreements.</p>
                    </div>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
                    <div className="bg-white p-5 rounded-2xl border border-sky-100/50 shadow-sm flex items-center gap-4">
                        <div className="p-3 bg-sky-50 rounded-xl text-sky-600">
                            <Folder size={24} />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Total Staff Records</p>
                            <h3 className="text-2xl font-black text-sky-900 mt-0.5">{employees.length}</h3>
                        </div>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-sky-100/50 shadow-sm flex items-center gap-4">
                        <div className="p-3 bg-emerald-50 rounded-xl text-emerald-600">
                            <UserCheck size={24} />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Compliant (100%)</p>
                            <h3 className="text-2xl font-black text-emerald-700 mt-0.5">
                                {employees.filter(e => e.complianceRate >= 100).length} Staff
                            </h3>
                        </div>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-sky-100/50 shadow-sm flex items-center gap-4">
                        <div className="p-3 bg-amber-50 rounded-xl text-amber-600">
                            <Clock size={24} />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Pending Review</p>
                            <h3 className="text-2xl font-black text-amber-700 mt-0.5">
                                {employees.filter(e => e.pendingDocs > 0).length} Staff
                            </h3>
                        </div>
                    </div>
                    <div className="bg-white p-5 rounded-2xl border border-sky-100/50 shadow-sm flex items-center gap-4">
                        <div className="p-3 bg-red-50 rounded-xl text-red-600">
                            <ShieldAlert size={24} />
                        </div>
                        <div>
                            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">No Documents</p>
                            <h3 className="text-2xl font-black text-red-700 mt-0.5">
                                {employees.filter(e => e.totalDocs === 0 && e.signedEsigns === 0).length} Staff
                            </h3>
                        </div>
                    </div>
                </div>

                {/* Filters */}
                <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col md:flex-row gap-4 mb-6">
                    <div className="flex-1 relative">
                        <Search className="absolute left-3.5 top-3.5 text-slate-400" size={18} />
                        <input
                            type="text"
                            placeholder="Search employee by name or email..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-11 pr-4 py-2.5 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm"
                        />
                    </div>
                    <div className="flex gap-3">
                        <div className="relative flex items-center">
                            <Filter className="absolute left-3 text-sky-600" size={15} />
                            <select
                                value={deptFilter}
                                onChange={(e) => setDeptFilter(e.target.value)}
                                className="pl-9 pr-8 py-2.5 border-2 border-sky-100 bg-white rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm font-semibold text-slate-700 appearance-none"
                            >
                                <option value="">All Departments</option>
                                {departments.map(dept => (
                                    <option key={dept} value={dept}>{dept}</option>
                                ))}
                            </select>
                        </div>
                        <button
                            onClick={fetchEmployees}
                            className="p-3 bg-slate-50 border border-slate-200 hover:bg-sky-50 hover:text-sky-600 transition-colors rounded-xl text-slate-500"
                            title="Refresh Audit Data"
                        >
                            <RefreshCw size={18} />
                        </button>
                    </div>
                </div>

                {/* Employees Compliance list */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-sky-50/40 border-b border-sky-100">
                                    <th className="p-4.5 font-bold text-sky-950 text-xs uppercase tracking-wider">Employee Name</th>
                                    <th className="p-4.5 font-bold text-sky-950 text-xs uppercase tracking-wider">Department</th>
                                    <th className="p-4.5 font-bold text-sky-950 text-xs uppercase tracking-wider text-center">Approved IDs</th>
                                    <th className="p-4.5 font-bold text-sky-950 text-xs uppercase tracking-wider text-center">E-Signed NDAs</th>
                                    <th className="p-4.5 font-bold text-sky-950 text-xs uppercase tracking-wider">Compliance Rate</th>
                                    <th className="p-4.5 font-bold text-sky-950 text-xs uppercase tracking-wider text-right px-8">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    <tr>
                                        <td colSpan="6" className="p-12 text-center">
                                            <div className="flex flex-col items-center justify-center gap-2">
                                                <div className="w-8 h-8 border-3 border-sky-500 border-t-transparent rounded-full animate-spin"></div>
                                                <span className="text-sm font-medium text-slate-500">Checking document vaults...</span>
                                            </div>
                                        </td>
                                    </tr>
                                ) : filteredEmployees.length === 0 ? (
                                    <tr><td colSpan="6" className="p-12 text-center text-slate-400 text-sm">No employee records match the filter.</td></tr>
                                ) : (
                                    filteredEmployees.map((emp) => (
                                        <tr key={emp.id} className="border-b border-sky-50/20 hover:bg-sky-50/30 transition-colors group">
                                            <td className="p-4">
                                                <div className="flex items-center space-x-3.5">
                                                    <div className="h-10 w-10 rounded-xl bg-sky-50 flex items-center justify-center text-sky-700 font-extrabold text-sm uppercase shadow-sm border border-sky-100/50">
                                                        {emp.name ? emp.name.charAt(0) : '?'}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-slate-900 group-hover:text-sky-700 transition-colors">{emp.name || 'Unknown'}</p>
                                                        <p className="text-xs text-slate-400 font-medium flex items-center gap-1.5">
                                                            {emp.email || 'No email'}
                                                            <span className={cn(
                                                                "px-1.5 py-0.2 rounded text-[9px] font-bold uppercase",
                                                                emp.experience_level === 'experienced' ? "bg-indigo-50 text-indigo-600 border border-indigo-100" : "bg-sky-50 text-sky-600 border border-sky-100"
                                                            )}>
                                                                {emp.experience_level === 'experienced' ? 'Exp' : 'Fresher'}
                                                            </span>
                                                        </p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-4"><span className="text-sm font-medium text-slate-600">{emp.department || '-'}</span></td>
                                            <td className="p-4 text-center">
                                                <span className="inline-flex justify-center font-extrabold px-2.5 py-1 rounded-lg text-sm bg-slate-50 text-slate-700">
                                                    {emp.approvedDocs} / {emp.experience_level === 'experienced' ? 9 : 2}
                                                </span>
                                            </td>
                                            <td className="p-4 text-center">
                                                <span className={cn(
                                                    "inline-flex items-center gap-1 font-bold px-2.5 py-1 rounded-lg text-xs",
                                                    emp.signedEsigns >= 2 
                                                        ? "bg-emerald-50 text-emerald-700" 
                                                        : "bg-amber-50 text-amber-600"
                                                )}>
                                                    {emp.signedEsigns} / 2 Signed
                                                </span>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-3 max-w-[150px]">
                                                    <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                                                        <div 
                                                            className={cn(
                                                                "h-full rounded-full transition-all duration-500",
                                                                emp.complianceRate >= 100 ? "bg-emerald-500" : emp.complianceRate >= 50 ? "bg-sky-500" : "bg-amber-500"
                                                            )}
                                                            style={{ width: `${Math.min(emp.complianceRate, 100)}%` }}
                                                        />
                                                    </div>
                                                    <span className="text-xs font-black text-slate-700">{emp.complianceRate}%</span>
                                                </div>
                                            </td>
                                            <td className="p-4 px-8 text-right">
                                                <button
                                                    onClick={() => handleSelectEmployee(emp)}
                                                    className="inline-flex items-center gap-1.5 bg-sky-50 text-sky-700 hover:bg-sky-600 hover:text-white px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95 border border-sky-100/50"
                                                >
                                                    <Folder size={14} />
                                                    View Vault
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* DYNAMIC INITIAL CLASSIFICATION MODAL */}
                {isClassificationPromptOpen && pendingClassificationEmployee && (
                    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[120] p-4 backdrop-blur-sm">
                        <div className="bg-white rounded-3xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
                            <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-sky-50/20">
                                <div>
                                    <span className="text-[10px] font-black text-sky-600 tracking-widest uppercase">Vault Initialization</span>
                                    <h3 className="text-lg font-black text-slate-800">Select Classification for {pendingClassificationEmployee.name}</h3>
                                </div>
                                <button onClick={() => { setIsClassificationPromptOpen(false); setPendingClassificationEmployee(null); }} className="text-slate-400 hover:text-slate-650"><XCircle size={22} /></button>
                            </div>
                            <div className="p-6 space-y-6">
                                <p className="text-sm text-slate-500 font-medium leading-relaxed">
                                    Before opening this staff member's credentials folder, please select their experience classification:
                                </p>
                                
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {/* Fresher Entry Card */}
                                    <button
                                        onClick={() => handleSelectInitialClassification('fresher')}
                                        className={cn(
                                            "p-5 border-2 rounded-2xl transition-all text-left flex flex-col justify-between shadow-sm active:scale-98 group relative",
                                            pendingClassificationEmployee.experience_level === 'fresher'
                                                ? "border-sky-500 bg-sky-50/30"
                                                : "border-slate-200 hover:border-sky-500 bg-white hover:bg-sky-50/10"
                                        )}
                                    >
                                        {pendingClassificationEmployee.experience_level === 'fresher' && (
                                            <span className="absolute top-3 right-3 bg-sky-600 text-white rounded-full p-0.5"><Check size={12} /></span>
                                        )}
                                        <div className="h-10 w-10 bg-sky-100 text-sky-700 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                                            <GraduationCap size={22} />
                                        </div>
                                        <div>
                                            <h4 className="font-extrabold text-slate-900 group-hover:text-sky-700 transition-colors">Fresher Entry</h4>
                                            <p className="text-[10px] text-slate-400 font-semibold tracking-wide uppercase mt-1">1 Required ID</p>
                                            <p className="text-slate-500 text-xs mt-2 leading-relaxed">Only requires highest education details.</p>
                                        </div>
                                    </button>

                                    {/* Experienced Professional Card */}
                                    <button
                                        onClick={() => handleSelectInitialClassification('experienced')}
                                        className={cn(
                                            "p-5 border-2 rounded-2xl transition-all text-left flex flex-col justify-between shadow-sm active:scale-98 group relative",
                                            pendingClassificationEmployee.experience_level === 'experienced'
                                                ? "border-indigo-500 bg-indigo-50/30"
                                                : "border-slate-200 hover:border-indigo-500 bg-white hover:bg-indigo-50/10"
                                        )}
                                    >
                                        {pendingClassificationEmployee.experience_level === 'experienced' && (
                                            <span className="absolute top-3 right-3 bg-indigo-600 text-white rounded-full p-0.5"><Check size={12} /></span>
                                        )}
                                        <div className="h-10 w-10 bg-indigo-100 text-indigo-700 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                                            <Briefcase size={22} />
                                        </div>
                                        <div>
                                            <h4 className="font-extrabold text-slate-900 group-hover:text-indigo-700 transition-colors">Experienced</h4>
                                            <p className="text-[10px] text-slate-400 font-semibold tracking-wide uppercase mt-1">8 Required IDs</p>
                                            <p className="text-slate-500 text-xs mt-2 leading-relaxed">Requires Education, Resume, Photo, PF/ESI, Statement, Experience or Relieving Letter, Payslips, Resignation.</p>
                                        </div>
                                    </button>
                                </div>
                            </div>
                            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
                                <button
                                    onClick={() => { setIsClassificationPromptOpen(false); setPendingClassificationEmployee(null); }}
                                    className="px-5 py-2.5 bg-slate-250 hover:bg-slate-300 text-slate-600 rounded-xl font-bold text-xs"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        );
    }

    // ==========================================
    // RENDER 2: DETAILED PERSONAL VAULT TABS
    // ==========================================
    const isSelfView = !isAdminView;
    const currentVaultUser = isSelfView ? { name: 'My Documents Vault', id: user?.uid } : selectedEmployee;
    const requiredDocsCount = employeeExperienceLevel === 'experienced' ? 9 : 2;
    const approvedRequiredDocsCount = documents.filter(d => d.status === 'approved' && activeChecklist.map(r => r.type).includes(d.document_type)).length;

    return (
        <div className="font-sans">
            {/* Header */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
                <div>
                    {isAdminView && (
                        <button
                            onClick={() => { setSelectedEmployee(null); setDocuments([]); }}
                            className="inline-flex items-center gap-1 text-xs font-bold text-sky-600 hover:text-sky-700 mb-3 uppercase tracking-wider group"
                        >
                            <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" />
                            Back to compliance audit
                        </button>
                    )}
                    <div className="flex flex-wrap items-center gap-3">
                        <h1 className="text-3xl font-extrabold tracking-tight text-slate-800">
                            {isSelfView ? 'My Documents Portal' : `${currentVaultUser?.name}'s Vault`}
                        </h1>
                        <span className={cn(
                            "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold shadow-sm border",
                            employeeExperienceLevel === 'experienced' 
                                ? "bg-indigo-50 text-indigo-700 border-indigo-100" 
                                : "bg-sky-50 text-sky-700 border-sky-100"
                        )}>
                            {employeeExperienceLevel === 'experienced' ? (
                                <Briefcase size={12} />
                            ) : (
                                <GraduationCap size={12} />
                            )}
                            Category: {employeeExperienceLevel === 'experienced' ? 'Experienced Professional' : 'Fresher Entry'}
                        </span>
                    </div>
                    <p className="text-slate-500 mt-1">
                        {isSelfView 
                            ? 'Manage your identification files, review employment contracts, and digitally sign agreements.' 
                            : 'Upload NDAs, verify identity files, or review secure digital signatures for this staff record.'}
                    </p>

                    {/* DYNAMIC FRESHER/EXPERIENCED TOGGLE FOR ADMINS & EMPLOYEES */}
                    {((isAdminView && !isReadOnly) || isSelfView) && (
                        <div className="mt-4 flex items-center gap-3 bg-sky-50/50 p-2.5 rounded-2xl border border-sky-100/50 w-fit animate-fade-in">
                            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider ml-1">Set Classification:</span>
                            <div className="flex bg-white p-1 rounded-xl shadow-inner border border-sky-100/10">
                                <button
                                    onClick={() => handleUpdateExperienceLevel('fresher')}
                                    className={cn(
                                        "px-4 py-1.5 rounded-lg text-xs font-extrabold transition-all active:scale-95",
                                        employeeExperienceLevel === 'fresher'
                                            ? "bg-sky-600 text-white shadow-sm font-black"
                                            : "text-slate-500 hover:text-slate-750"
                                    )}
                                >
                                    Fresher (2 IDs)
                                </button>
                                <button
                                    onClick={() => handleUpdateExperienceLevel('experienced')}
                                    className={cn(
                                        "px-4 py-1.5 rounded-lg text-xs font-extrabold transition-all active:scale-95",
                                        employeeExperienceLevel === 'experienced'
                                            ? "bg-sky-600 text-white shadow-sm font-black"
                                            : "text-slate-500 hover:text-slate-750"
                                    )}
                                >
                                    Experienced (9 IDs)
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* TAB SELECTOR */}
            <div className="flex border-b border-slate-200 mb-8 gap-1.5 overflow-x-auto">
                <button
                    onClick={() => setActiveTab('documents')}
                    className={cn(
                        "px-6 py-3.5 font-bold text-sm transition-all border-b-2 flex items-center gap-2",
                        activeTab === 'documents' 
                            ? "border-sky-500 text-sky-700 font-extrabold" 
                            : "border-transparent text-slate-500 hover:text-slate-750 hover:border-slate-350"
                    )}
                >
                    <Folder size={16} />
                    📂 Personal Documents
                </button>
                <button
                    onClick={() => setActiveTab('contracts')}
                    className={cn(
                        "px-6 py-3.5 font-bold text-sm transition-all border-b-2 flex items-center gap-2",
                        activeTab === 'contracts' 
                            ? "border-sky-500 text-sky-700 font-extrabold" 
                            : "border-transparent text-slate-500 hover:text-slate-750 hover:border-slate-350"
                    )}
                >
                    <FileText size={16} />
                    📜 Contracts & NDA
                </button>
                <button
                    onClick={() => setActiveTab('esign')}
                    className={cn(
                        "px-6 py-3.5 font-bold text-sm transition-all border-b-2 flex items-center gap-2",
                        activeTab === 'esign' 
                            ? "border-sky-500 text-sky-700 font-extrabold" 
                            : "border-transparent text-slate-500 hover:text-slate-750 hover:border-slate-350"
                    )}
                >
                    <PenTool size={16} />
                    ✍️ E-Sign Agreements
                </button>
            </div>

            {/* DYNAMIC COMPLIANCE OVERVIEW BAR */}
            <div className="bg-gradient-to-r from-sky-600 to-sky-700 p-6 rounded-3xl text-white shadow-md border border-sky-500/20 mb-8 flex flex-col md:flex-row justify-between items-center gap-6">
                <div>
                    <h3 className="text-xl font-black">Document Compliance Status</h3>
                    <p className="text-sky-100 text-sm mt-1">
                        {employeeExperienceLevel === 'experienced' 
                            ? '9 required credentials (KYC, Education, Resume, Photo, PF/ESI, Statement, Experience or Relieving Letter, Payslips, Resignation) are needed for full audit compliance.'
                            : '2 required documents (KYC, Education Certificates) are needed for entry audit compliance.'}
                    </p>
                </div>
                <div className="flex items-center gap-4 bg-white/10 px-6 py-3 rounded-2xl backdrop-blur-sm min-w-[220px] justify-center md:justify-start">
                    <div className="text-center md:text-left">
                        <p className="text-[10px] font-bold tracking-widest text-sky-200 uppercase">Verified IDs</p>
                        <h4 className="text-2xl font-black text-white mt-0.5">
                            {approvedRequiredDocsCount} / {requiredDocsCount}
                        </h4>
                    </div>
                    <div className="w-[1px] h-8 bg-sky-400/50" />
                    <div>
                        <p className="text-[10px] font-bold tracking-widest text-sky-200 uppercase">Audit Status</p>
                        <span className={cn(
                            "inline-block px-2.5 py-0.5 rounded-lg text-xs font-black mt-1 uppercase",
                            approvedRequiredDocsCount >= requiredDocsCount
                                ? "bg-emerald-500 text-white"
                                : "bg-amber-500 text-white animate-pulse"
                        )}>
                            {approvedRequiredDocsCount >= requiredDocsCount ? 'Compliant' : 'Incomplete'}
                        </span>
                    </div>
                </div>
            </div>

            {/* ==============================================================
                TAB 1: PERSONAL DOCUMENTS
               ============================================================== */}
            {activeTab === 'documents' && (
                <div className="space-y-6">
                    <div className="flex justify-between items-center">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                            {employeeExperienceLevel === 'experienced' ? (
                                <Briefcase size={18} className="text-sky-600" />
                            ) : (
                                <GraduationCap size={18} className="text-sky-600" />
                            )}
                            Required Credentials Checklist ({employeeExperienceLevel === 'experienced' ? 'Experienced' : 'Fresher'})
                        </h2>
                        {isSelfView && (
                            <button
                                onClick={() => { setUploadCategory('documents'); setUploadDocType('Aadhaar Card'); setIsUploadModalOpen(true); }}
                                className="inline-flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-xl font-bold text-xs transition-all shadow-sm active:scale-95"
                            >
                                <Plus size={14} /> Add Attachment
                            </button>
                        )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        {activeChecklist.map((reqDoc) => {
                            const matchingDoc = categorizedDocs.documents.find(d => d.document_type === reqDoc.type);
                            
                            return (
                                <div key={reqDoc.type} className={cn(
                                    "bg-white p-5 rounded-2xl border shadow-sm transition-all flex flex-col justify-between min-h-[220px] relative overflow-hidden",
                                    matchingDoc 
                                        ? matchingDoc.status === 'approved' ? "border-emerald-100 bg-emerald-50/5" : matchingDoc.status === 'rejected' ? "border-red-100 bg-red-50/5" : "border-amber-100 bg-amber-50/5"
                                        : "border-slate-200"
                                )}>
                                    <div>
                                        <div className="flex justify-between items-start gap-2 mb-3">
                                            <h3 className="font-extrabold text-slate-900 leading-tight">
                                                {reqDoc.type}
                                                {reqDoc.type === 'KYC (Aadhaar & PAN)' && (
                                                    <span className="text-red-500 ml-1 font-black text-sm select-none" title="Critical Mandatory Document">*</span>
                                                )}
                                            </h3>
                                            {matchingDoc ? renderStatusBadge(matchingDoc.status, matchingDoc.remarks) : (
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-50 text-slate-400 border border-slate-100">Missing</span>
                                            )}
                                        </div>
                                        <p className="text-slate-500 text-xs font-medium leading-relaxed mb-4">{reqDoc.description}</p>
                                    </div>

                                    {/* Action Buttons */}
                                    <div className="pt-3 border-t border-slate-50 flex flex-wrap gap-2 mt-auto">
                                        {matchingDoc ? (
                                            <>
                                                <button onClick={() => setPreviewDoc(matchingDoc)} className="p-2 bg-slate-50 hover:bg-sky-50 text-slate-600 rounded-xl border border-slate-100" title="View"><Eye size={15} /></button>
                                                <button onClick={() => handleDownload(matchingDoc)} className="p-2 bg-slate-50 hover:bg-sky-50 text-slate-600 rounded-xl border border-slate-100" title="Download"><FileDown size={15} /></button>
                                                
                                                {isSelfView && matchingDoc.status === 'rejected' && (
                                                    <label className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-extrabold cursor-pointer transition-colors shadow-sm">
                                                        <Upload size={13} /> Re-Upload
                                                        <input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => { setUploadCategory('documents'); handleFileUpload(e, reqDoc.type); }} />
                                                    </label>
                                                )}

                                                {isAdminView && !isReadOnly && (
                                                    <>
                                                        {matchingDoc.status === 'pending' && (
                                                            <>
                                                                <button onClick={() => handleApproveDocument(matchingDoc.id)} className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm">Approve</button>
                                                                <button onClick={() => handleOpenRejectModal(matchingDoc.id)} className="px-3 py-1.5 bg-red-500 hover:bg-red-600 text-white text-xs font-bold rounded-xl shadow-sm">Reject</button>
                                                            </>
                                                        )}
                                                        <button onClick={() => handleDeleteDocument(matchingDoc)} className="p-2 bg-slate-50 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-xl border border-slate-100 ml-auto"><Trash2 size={15} /></button>
                                                    </>
                                                )}
                                            </>
                                        ) : (
                                            isSelfView && (
                                                <label className="w-full flex items-center justify-center gap-1.5 px-4 py-2 border border-sky-100 bg-sky-50/30 hover:bg-sky-600 text-sky-700 hover:text-white rounded-xl text-xs font-extrabold cursor-pointer transition-all shadow-sm">
                                                    <Upload size={13} /> Upload File
                                                    <input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => { setUploadCategory('documents'); handleFileUpload(e, reqDoc.type); }} />
                                                </label>
                                            )
                                        )}
                                    </div>

                                    {matchingDoc?.status === 'rejected' && matchingDoc.remarks && (
                                        <div className="mt-3 p-2.5 bg-red-50 rounded-xl border border-red-100 text-[11px] text-red-700 font-medium">
                                            <strong>Rejection Remarks:</strong> {matchingDoc.remarks}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* ==============================================================
                TAB 2: CONTRACTS & NDA
               ============================================================== */}
            {activeTab === 'contracts' && (
                <div className="space-y-6">
                    <div className="flex justify-between items-center">
                        <h2 className="text-lg font-bold text-slate-800">Employment Contracts & NDAs</h2>
                        {isAdminView && !isReadOnly && (
                            <button
                                onClick={() => { setUploadCategory('contracts'); setUploadDocType('Employment Contract'); setIsUploadModalOpen(true); }}
                                className="inline-flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 rounded-xl font-bold text-xs transition-all shadow-sm active:scale-95"
                            >
                                <Plus size={14} /> Upload Contract
                            </button>
                        )}
                    </div>

                    {categorizedDocs.contracts.length === 0 ? (
                        <div className="bg-white p-12 text-center rounded-2xl border border-slate-100 shadow-sm text-slate-400">
                            <FileText size={48} className="mx-auto text-slate-200 mb-3" />
                            <p className="text-sm font-medium">No contracts or corporate agreements have been uploaded yet.</p>
                            {isAdminView && <p className="text-xs text-slate-400 mt-1">Upload a signed employment contract to complete this folder.</p>}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                            {categorizedDocs.contracts.map((contract) => (
                                <div key={contract.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col justify-between min-h-[160px]">
                                    <div>
                                        <div className="flex justify-between items-start gap-2 mb-2">
                                            <h3 className="font-extrabold text-slate-900 leading-tight">{contract.document_type}</h3>
                                            <span className="inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-50 text-slate-500 border border-slate-100">
                                                Attachment
                                            </span>
                                        </div>
                                        <p className="text-slate-400 text-[10px] font-semibold">{contract.file_name}</p>
                                        <p className="text-slate-500 text-xs mt-2">Uploaded on: {format(new Date(contract.uploaded_at || 0), 'MMM dd, yyyy')}</p>
                                    </div>
                                    
                                    <div className="pt-4 border-t border-slate-50 flex gap-2 justify-end mt-4">
                                        <button onClick={() => setPreviewDoc(contract)} className="p-2 bg-slate-50 hover:bg-sky-50 text-slate-600 rounded-xl border border-slate-100" title="View"><Eye size={14} /></button>
                                        <button onClick={() => handleDownload(contract)} className="p-2 bg-slate-50 hover:bg-sky-50 text-slate-600 rounded-xl border border-slate-100" title="Download"><FileDown size={14} /></button>
                                        {isAdminView && !isReadOnly && (
                                            <button onClick={() => handleDeleteDocument(contract)} className="p-2 bg-slate-50 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded-xl border border-slate-100"><Trash2 size={14} /></button>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ==============================================================
                TAB 3: E-SIGN AGREEMENTS
               ============================================================== */}
            {activeTab === 'esign' && (
                <div className="space-y-6">
                    <h2 className="text-lg font-bold text-slate-800">Biometric & Corporate E-Sign Declarations</h2>
                    
                    <div className="grid grid-cols-1 gap-6">
                        {categorizedDocs.esign.map((esign) => {
                            const isSigned = esign.status === 'signed';

                            return (
                                <div key={esign.id} className={cn(
                                    "bg-white rounded-3xl border shadow-sm p-6 transition-all flex flex-col lg:flex-row justify-between lg:items-center gap-6",
                                    isSigned ? "border-emerald-100 bg-emerald-50/5" : "border-slate-200"
                                )}>
                                    <div className="flex-1 space-y-2">
                                        <div className="flex flex-wrap items-center gap-3">
                                            <h3 className="font-extrabold text-lg text-slate-900">{esign.document_type}</h3>
                                            {renderStatusBadge(esign.status)}
                                        </div>
                                        <p className="text-slate-500 text-sm font-medium leading-relaxed max-w-2xl">{esign.description}</p>
                                        
                                        {isSigned && (
                                            <div className="pt-2 text-xs text-slate-400 font-semibold flex flex-wrap gap-x-6 gap-y-1">
                                                <span>✍️ Signed by: {esign.audit_name} ({esign.audit_email})</span>
                                                <span>📅 Timestamp: {format(new Date(esign.signed_at || 0), 'MMM dd, yyyy hh:mm a')}</span>
                                                <span>🔒 Verification IP: {esign.audit_ip}</span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Action Column */}
                                    <div className="flex items-center gap-3 shrink-0 self-end lg:self-center">
                                        {isSigned ? (
                                            <div className="flex items-center gap-4 bg-emerald-50 border border-emerald-100 p-3 rounded-2xl">
                                                <div className="h-10 w-24 bg-white/80 rounded-lg flex items-center justify-center p-1 border border-slate-100 select-none overflow-hidden">
                                                    <img src={esign.url} alt="Signature Preview" className="h-full object-contain filter contrast-125" />
                                                </div>
                                                <div className="text-left">
                                                    <span className="text-[9px] font-bold tracking-wider text-emerald-600 uppercase flex items-center gap-0.5"><Award size={10} /> Certified</span>
                                                    <p className="text-[10px] text-slate-400 font-semibold">{format(new Date(esign.signed_at || 0), 'MMM dd, yyyy')}</p>
                                                </div>
                                                <button
                                                    onClick={() => setPreviewDoc({ ...esign, file_type: 'image/png' })}
                                                    className="p-1.5 bg-white hover:bg-sky-50 text-slate-500 hover:text-sky-600 rounded-lg border border-slate-150 transition-colors"
                                                    title="View Signature Certificate"
                                                >
                                                    <Eye size={14} />
                                                </button>
                                            </div>
                                        ) : (
                                            !isSelfView ? (
                                                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold bg-slate-50 text-slate-400 border border-slate-100 rounded-xl">
                                                    Waiting for Employee Signature
                                                </span>
                                            ) : (
                                                <button
                                                    onClick={() => { setSigningAgreement(esign); setHasDrawn(false); }}
                                                    className="inline-flex items-center gap-1.5 bg-sky-600 hover:bg-sky-700 text-white px-5 py-2.5 rounded-xl font-bold text-xs transition-all shadow-sm active:scale-95"
                                                >
                                                    <PenTool size={14} />
                                                    E-Sign Agreement Now
                                                </button>
                                            )
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* ==============================================================
                MODAL A: DRAWING SIGNATURE PANEL (E-SIGN CANVAS WIZARD)
               ============================================================== */}
            {signingAgreement && (
                <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-[110] p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200">
                        {/* Title bar */}
                        <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-sky-50/20">
                            <div>
                                <span className="text-[10px] font-black text-sky-600 tracking-widest uppercase">E-Sign Security Console</span>
                                <h3 className="text-lg font-black text-slate-800">Sign Agreement: {signingAgreement.document_type}</h3>
                            </div>
                            <button onClick={() => setSigningAgreement(null)} className="text-slate-400 hover:text-slate-650"><XCircle size={24} /></button>
                        </div>

                        {/* Content body split */}
                        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                            {/* Left: Agreement Terms text */}
                            <div className="flex-1 p-6 overflow-y-auto border-r border-slate-150 max-h-[350px] md:max-h-none bg-slate-50/50">
                                <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400 mb-3">Declaration Terms & Clauses</h4>
                                <pre className="whitespace-pre-wrap font-sans text-xs text-slate-600 leading-relaxed bg-white p-5 rounded-2xl border border-slate-200 shadow-inner">
                                    {signingAgreement.agreement_content}
                                </pre>
                            </div>

                            {/* Right: Signature Canvas pad */}
                            <div className="w-full md:w-[380px] p-6 flex flex-col justify-between shrink-0 bg-white">
                                <div className="space-y-4">
                                    <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400">Provide Digital Signature</h4>
                                    
                                    {/* Toggle between Draw/Type */}
                                    <div className="flex bg-slate-100 p-1 rounded-xl">
                                        <button 
                                            onClick={() => setSignatureType('draw')}
                                            className={cn("flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors", signatureType === 'draw' ? "bg-white text-sky-700 shadow-sm" : "text-slate-500 hover:text-slate-700")}
                                        >
                                            Draw Signature
                                        </button>
                                        <button 
                                            onClick={() => setSignatureType('type')}
                                            className={cn("flex-1 py-1.5 text-xs font-bold rounded-lg transition-colors", signatureType === 'type' ? "bg-white text-sky-700 shadow-sm" : "text-slate-500 hover:text-slate-700")}
                                        >
                                            Type Signature
                                        </button>
                                    </div>

                                    {/* Signature Workspace */}
                                    {signatureType === 'draw' ? (
                                        <div className="space-y-2">
                                            <p className="text-[10px] text-slate-400 font-semibold">Draw signature inside the box using mouse or touch:</p>
                                            <div className="relative border-2 border-dashed border-slate-200 hover:border-sky-300 rounded-2xl overflow-hidden bg-slate-50">
                                                <canvas
                                                    ref={canvasRef}
                                                    width="330"
                                                    height="150"
                                                    onMouseDown={startDrawing}
                                                    onMouseMove={draw}
                                                    onMouseUp={stopDrawing}
                                                    onMouseLeave={stopDrawing}
                                                    onTouchStart={startDrawing}
                                                    onTouchMove={draw}
                                                    onTouchEnd={stopDrawing}
                                                    className="w-full h-[150px] cursor-crosshair touch-none"
                                                />
                                                {!hasDrawn && (
                                                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-400 select-none text-xs font-semibold gap-1.5 opacity-60">
                                                        <PenTool size={14} />
                                                        Sign here
                                                    </div>
                                                )}
                                            </div>
                                            <button 
                                                onClick={clearSignatureCanvas}
                                                className="text-[10px] text-sky-600 hover:text-sky-700 font-black uppercase tracking-wider block ml-auto active:scale-95"
                                            >
                                                Clear Signature Board
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="space-y-3 pt-2">
                                            <div>
                                                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1.5">Type Full Legal Name</label>
                                                <input
                                                    type="text"
                                                    placeholder="e.g. Jayashree V"
                                                    value={typedSignatureName}
                                                    onChange={(e) => setTypedSignatureName(e.target.value)}
                                                    className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 text-sm font-semibold text-slate-700"
                                                />
                                            </div>
                                            
                                            {/* Preview styled block */}
                                            {typedSignatureName && (
                                                <div className="p-5 rounded-2xl bg-sky-50/50 border border-sky-100 text-center select-none shadow-sm animate-in fade-in duration-200">
                                                    <span className="font-bold text-[10px] text-sky-500 tracking-wider block uppercase mb-2">Live Cursive Preview</span>
                                                    <span className="font-serif italic text-2xl text-sky-800 tracking-wide block">
                                                        {typedSignatureName}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Signing Controls */}
                                <div className="pt-6 border-t border-slate-100 flex flex-col gap-3 mt-6">
                                    <div className="flex items-start gap-2 bg-slate-50 p-2.5 rounded-xl border border-slate-150">
                                        <input type="checkbox" id="sign_consent" className="mt-1 shrink-0 rounded" required />
                                        <label htmlFor="sign_consent" className="text-[9px] text-slate-500 font-semibold leading-relaxed">
                                            I agree that this drawn/typed digital mark represents my legally-binding e-signature for this agreement.
                                        </label>
                                    </div>
                                    
                                    <div className="flex gap-2">
                                        <button
                                            onClick={() => setSigningAgreement(null)}
                                            className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-650 rounded-xl font-bold text-xs"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            onClick={handleEsignSubmit}
                                            className="flex-1 py-2.5 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-xs shadow-md active:scale-95 flex items-center justify-center gap-1"
                                        >
                                            <Check size={14} />
                                            Sign Document
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ==========================================
                MODAL B: DOCUMENT PREVIEW MODAL
               ========================================== */}
            {previewDoc && (
                <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-[110] p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-slate-50">
                            <div>
                                <h3 className="text-lg font-bold text-slate-800">{previewDoc.document_type}</h3>
                                <p className="text-xs text-slate-500 mt-0.5">{previewDoc.file_name || 'E-Signature Verification Certificate'}</p>
                            </div>
                            <button onClick={() => setPreviewDoc(null)} className="p-1.5 bg-slate-200 hover:bg-slate-350 text-slate-500 rounded-full"><XCircle size={22} /></button>
                        </div>
                        <div className="p-6 bg-slate-100 overflow-y-auto flex-1 flex items-center justify-center min-h-[400px]">
                            {previewDoc.category === 'esign' ? (
                                <div className="bg-white w-full max-w-xl p-8 rounded-3xl shadow-lg border border-slate-200 relative overflow-hidden select-none animate-in fade-in duration-200">
                                    <div className="absolute right-[-45px] top-[-10px] rotate-[35deg] bg-emerald-500 text-white font-extrabold text-[10px] py-1.5 px-12 tracking-widest uppercase shadow-sm select-none z-[1]">
                                        Verified E-Sign
                                    </div>

                                    <div className="text-center border-b border-slate-100 pb-5 mb-5 space-y-1">
                                        <h3 className="text-2xl font-black text-slate-800">LASAK SECURE CERTIFICATION</h3>
                                        <p className="text-xs text-sky-600 font-bold tracking-widest uppercase">Digital Signature Audit Log</p>
                                    </div>

                                    <div className="space-y-4 text-slate-600 text-sm">
                                        <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                                            <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Document Name</p>
                                            <p className="font-extrabold text-slate-800">{previewDoc.document_type}</p>
                                        </div>
                                        
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                                                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Signer Name</p>
                                                <p className="font-bold text-slate-800 truncate">{previewDoc.audit_name}</p>
                                            </div>
                                            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                                                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Signer Email</p>
                                                <p className="font-bold text-slate-800 truncate">{previewDoc.audit_email}</p>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                                                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Verification IP</p>
                                                <p className="font-mono font-bold text-slate-800">{previewDoc.audit_ip}</p>
                                            </div>
                                            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-150 space-y-1">
                                                <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Signature Date</p>
                                                <p className="font-bold text-slate-800">{format(new Date(previewDoc.signed_at || 0), 'MMM dd, yyyy hh:mm a')}</p>
                                            </div>
                                        </div>

                                        <div className="p-4 border-2 border-dashed border-slate-200 rounded-2xl flex flex-col items-center justify-center gap-1.5 bg-slate-50/50 mt-2">
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Drawn Signature Manifest</span>
                                            <div className="h-20 w-48 bg-white rounded-xl flex items-center justify-center p-2 border border-slate-100 select-none overflow-hidden">
                                                <img src={previewDoc.url} alt="Drawn signature" className="h-full object-contain filter contrast-125" />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : previewDoc.file_type?.startsWith('image/') || previewDoc.url?.startsWith('data:image/') ? (
                                <img src={previewDoc.url} alt={previewDoc.document_type} className="max-w-full max-h-[60vh] object-contain rounded-lg shadow-sm border border-slate-200" />
                            ) : previewDoc.file_type === 'application/pdf' || previewDoc.url?.startsWith('data:application/pdf') ? (
                                <iframe src={previewDoc.url} title={previewDoc.document_type} className="w-full h-[65vh] rounded-lg shadow-sm border border-slate-200" />
                            ) : (
                                <div className="text-center py-12">
                                    <FileText className="mx-auto text-slate-400 mb-4" size={64} />
                                    <p className="text-slate-700 font-bold mb-4">No online preview available.</p>
                                    <button onClick={() => handleDownload(previewDoc)} className="inline-flex items-center gap-2 bg-sky-600 hover:bg-sky-700 text-white px-5 py-2 rounded-lg font-bold shadow-sm"><FileDown size={16} /> Download File</button>
                                </div>
                            )}
                        </div>
                        <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
                            {previewDoc.category !== 'esign' && (
                                <button onClick={() => handleDownload(previewDoc)} className="inline-flex items-center gap-1.5 bg-sky-600 hover:bg-sky-700 text-white px-5 py-2.5 rounded-xl font-bold shadow-sm active:scale-95 text-xs"><FileDown size={14} /> Download File</button>
                            )}
                            <button onClick={() => setPreviewDoc(null)} className="px-5 py-2.5 bg-slate-250 hover:bg-slate-300 text-slate-600 rounded-xl transition-colors font-bold text-xs">Close</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ==========================================
                MODAL C: REJECTION REMARKS PROMPT MODAL
               ========================================== */}
            {isRejectModalOpen && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[110] p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-xl w-full max-w-md overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-red-50/30">
                            <h3 className="text-lg font-bold text-red-950">Reject Document</h3>
                            <button onClick={() => setIsRejectModalOpen(false)} className="text-slate-400 hover:text-slate-655"><XCircle size={22} /></button>
                        </div>
                        <form onSubmit={handleRejectDocumentSubmit}>
                            <div className="p-5 space-y-4">
                                <p className="text-xs text-slate-500 font-semibold">Provide the reason for rejecting this document.</p>
                                <textarea required rows="4" value={rejectRemarks} onChange={(e) => setRejectRemarks(e.target.value)} className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 text-sm" placeholder="Reason details..." />
                            </div>
                            <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
                                <button type="button" onClick={() => setIsRejectModalOpen(false)} className="px-4 py-2 text-slate-500 hover:bg-slate-100 rounded-xl font-bold text-xs">Cancel</button>
                                <button type="submit" className="px-5 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-xs shadow-sm">Reject Document</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* ==========================================
                MODAL D: UPLOAD ATTACHMENT MODAL
               ========================================== */}
            {isUploadModalOpen && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[110] p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-xl w-full max-w-md overflow-hidden">
                        <div className="p-5 border-b border-slate-100 flex justify-between items-center bg-sky-50/20">
                            <h3 className="text-lg font-bold text-sky-950">
                                {uploadCategory === 'contracts' ? 'Upload Contract Attachment' : 'Upload Document Attachment'}
                            </h3>
                            <button onClick={() => setIsUploadModalOpen(false)} className="text-slate-400 hover:text-slate-655"><XCircle size={22} /></button>
                        </div>
                        <div className="p-5 space-y-5">
                            {uploadCategory === 'documents' ? (
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Document Category</label>
                                    <select 
                                        value={uploadDocType}
                                        onChange={(e) => setUploadDocType(e.target.value)}
                                        className="w-full px-4 py-2.5 border-2 border-sky-100 bg-white rounded-xl text-sm font-semibold text-slate-700"
                                    >
                                        {activeChecklist.map(r => (
                                            <option key={r.type} value={r.type}>{r.type}</option>
                                        ))}
                                        <option value="Other">Other / Custom Document</option>
                                    </select>
                                </div>
                            ) : (
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Contract Category</label>
                                    <select 
                                        value={uploadDocType}
                                        onChange={(e) => setUploadDocType(e.target.value)}
                                        className="w-full px-4 py-2.5 border-2 border-sky-100 bg-white rounded-xl text-sm font-semibold text-slate-700"
                                    >
                                        <option value="Employment Contract">Employment Contract</option>
                                        <option value="NDA Agreement">NDA & Confidentiality Agreement</option>
                                        <option value="Office Policy Declaration">Office Policy Declaration</option>
                                        <option value="Other">Other Custom Contract</option>
                                    </select>
                                </div>
                            )}

                            {(uploadDocType === 'Other' || uploadCategory === 'contracts') && (
                                <div>
                                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Document Name</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Employment Offer Letter 2026"
                                        value={customDocName}
                                        onChange={(e) => setCustomDocName(e.target.value)}
                                        className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700"
                                    />
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Select File (Image / PDF up to 5MB)</label>
                                <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-slate-200 hover:border-sky-500 bg-slate-50/50 rounded-2xl cursor-pointer transition-all">
                                    <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
                                        <Upload className="text-slate-400 mb-2" size={24} />
                                        {uploadFile ? (
                                            <p className="text-xs font-bold text-sky-600 truncate max-w-[280px]">{uploadFile.name}</p>
                                        ) : (
                                            <>
                                                <p className="text-xs font-bold text-slate-700">Click to choose file</p>
                                                <p className="text-[10px] text-slate-400 mt-1">PNG, JPG, JPEG or PDF (Max 5MB)</p>
                                            </>
                                        )}
                                    </div>
                                    <input type="file" className="hidden" accept="image/*,application/pdf" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} />
                                </label>
                            </div>
                        </div>
                        <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
                            <button onClick={() => setIsUploadModalOpen(false)} className="px-4 py-2 text-slate-500 hover:bg-slate-100 rounded-xl font-bold text-xs">Cancel</button>
                            <button
                                onClick={() => {
                                    if (!uploadFile) {
                                        alert('Please select a file first.');
                                        return;
                                    }
                                    const mockEvent = { target: { files: [uploadFile] } };
                                    handleFileUpload(mockEvent);
                                }}
                                className={cn(
                                    "px-5 py-2 text-white rounded-xl font-bold text-xs shadow-sm flex items-center gap-1.5 bg-sky-600 hover:bg-sky-700 active:scale-95"
                                )}
                            >
                                <Upload size={14} /> Upload Attachment
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {/* DYNAMIC INITIAL CLASSIFICATION MODAL */}
            {isClassificationPromptOpen && pendingClassificationEmployee && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[120] p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-3xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in duration-200">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-sky-50/20">
                            <div>
                                <span className="text-[10px] font-black text-sky-600 tracking-widest uppercase">Vault Initialization</span>
                                <h3 className="text-lg font-black text-slate-800">Select Classification for {pendingClassificationEmployee.name || 'Your Account'}</h3>
                            </div>
                            <button onClick={() => { setIsClassificationPromptOpen(false); setPendingClassificationEmployee(null); }} className="text-slate-400 hover:text-slate-650"><XCircle size={22} /></button>
                        </div>
                        <div className="p-6 space-y-6">
                            <p className="text-sm text-slate-500 font-medium leading-relaxed">
                                Please select your experience classification to configure your document folders:
                            </p>
                            
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Fresher Entry Card */}
                                <button
                                    onClick={() => handleSelectInitialClassification('fresher')}
                                    className={cn(
                                        "p-5 border-2 rounded-2xl transition-all text-left flex flex-col justify-between shadow-sm active:scale-98 group relative",
                                        pendingClassificationEmployee.experience_level === 'fresher'
                                            ? "border-sky-500 bg-sky-50/30"
                                            : "border-slate-200 hover:border-sky-500 bg-white hover:bg-sky-50/10"
                                    )}
                                >
                                    {pendingClassificationEmployee.experience_level === 'fresher' && (
                                        <span className="absolute top-3 right-3 bg-sky-600 text-white rounded-full p-0.5"><Check size={12} /></span>
                                    )}
                                    <div className="h-10 w-10 bg-sky-100 text-sky-700 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                                        <GraduationCap size={22} />
                                    </div>
                                    <div>
                                        <h4 className="font-extrabold text-slate-900 group-hover:text-sky-700 transition-colors">Fresher Entry</h4>
                                        <p className="text-[10px] text-slate-400 font-semibold tracking-wide uppercase mt-1">1 Required ID</p>
                                        <p className="text-slate-500 text-xs mt-2 leading-relaxed">Only requires highest education details.</p>
                                    </div>
                                </button>

                                {/* Experienced Professional Card */}
                                <button
                                    onClick={() => handleSelectInitialClassification('experienced')}
                                    className={cn(
                                        "p-5 border-2 rounded-2xl transition-all text-left flex flex-col justify-between shadow-sm active:scale-98 group relative",
                                        pendingClassificationEmployee.experience_level === 'experienced'
                                            ? "border-indigo-500 bg-indigo-50/30"
                                            : "border-slate-200 hover:border-indigo-500 bg-white hover:bg-indigo-50/10"
                                    )}
                                >
                                    {pendingClassificationEmployee.experience_level === 'experienced' && (
                                        <span className="absolute top-3 right-3 bg-indigo-600 text-white rounded-full p-0.5"><Check size={12} /></span>
                                    )}
                                    <div className="h-10 w-10 bg-indigo-100 text-indigo-700 rounded-xl flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                                        <Briefcase size={22} />
                                    </div>
                                    <div>
                                        <h4 className="font-extrabold text-slate-900 group-hover:text-indigo-700 transition-colors">Experienced</h4>
                                        <p className="text-[10px] text-slate-400 font-semibold tracking-wide uppercase mt-1">8 Required IDs</p>
                                        <p className="text-slate-500 text-xs mt-2 leading-relaxed">Requires Education, Resume, Photo, PF/ESI, Statement, Experience or Relieving Letter, Payslips, Resignation.</p>
                                    </div>
                                </button>
                            </div>
                        </div>
                        <div className="p-4 border-t border-slate-100 bg-slate-50 flex justify-end">
                            <button
                                onClick={() => { setIsClassificationPromptOpen(false); setPendingClassificationEmployee(null); }}
                                className="px-5 py-2.5 bg-slate-250 hover:bg-slate-300 text-slate-650 rounded-xl font-bold text-xs"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StaffDocuments;
