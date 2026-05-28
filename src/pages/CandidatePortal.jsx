import React, { useState } from 'react';
import { collection, addDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import { 
    User, Mail, Phone, Briefcase, GraduationCap, FileText, 
    Upload, Trash2, CheckCircle2, ChevronRight, ChevronLeft,
    Clock, AlertCircle, Building, Award, Calendar
} from 'lucide-react';
import { cn } from '../lib/utils';

const CandidatePortal = () => {
    // Current Step
    const [step, setStep] = useState(1);
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    // Form Data State
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [appliedRole, setAppliedRole] = useState('React Developer');
    const [experienceLevel, setExperienceLevel] = useState('fresher'); // 'fresher' | 'experienced'

    // Fresher details
    const [degree, setDegree] = useState('');
    const [gradYear, setGradYear] = useState(new Date().getFullYear());
    const [cgpa, setCgpa] = useState('');

    // Experienced details
    const [yearsExp, setYearsExp] = useState('');
    const [currentCompany, setCurrentCompany] = useState('');
    const [designation, setDesignation] = useState('');
    const [noticePeriod, setNoticePeriod] = useState('30');
    const [currentCtc, setCurrentCtc] = useState('');
    const [expectedCtc, setExpectedCtc] = useState('');

    // Upload Files State
    const [resumeFile, setResumeFile] = useState(null);
    const [extraFiles, setExtraFiles] = useState([]);
    const [uploadProgress, setUploadProgress] = useState({});

    // Dynamic Role Options
    const roleOptions = [
        'React Developer',
        'Node.js Developer',
        'Full Stack Engineer',
        'UI/UX Designer',
        'Sales Representative',
        'Marketing Specialist',
        'HR Executive',
        'Operations Manager',
        'Finance Associate'
    ];

    // Notice Period Options
    const noticeOptions = [
        { label: 'Immediate Joiner', value: '0' },
        { label: '15 Days', value: '15' },
        { label: '30 Days', value: '30' },
        { label: '60 Days', value: '60' },
        { label: '90 Days', value: '90' }
    ];

    // Handle Extra Files upload selection
    const handleExtraFilesChange = (e) => {
        const files = Array.from(e.target.files || []);
        const validFiles = files.filter(file => {
            if (file.size > 5 * 1024 * 1024) {
                alert(`File ${file.name} exceeds the 5MB size limit.`);
                return false;
            }
            return true;
        });
        setExtraFiles(prev => [...prev, ...validFiles]);
    };

    // Remove file
    const removeExtraFile = (index) => {
        setExtraFiles(prev => prev.filter((_, i) => i !== index));
    };

    // Validation per step
    const validateStep = () => {
        setErrorMsg('');
        if (step === 1) {
            if (!name.trim()) return 'Please enter your full name.';
            if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) return 'Please enter a valid email address.';
            if (!phone.trim() || phone.length < 10) return 'Please enter a valid phone number.';
            return '';
        }
        if (step === 2) {
            if (experienceLevel === 'fresher') {
                if (!degree.trim()) return 'Please enter your degree/major.';
                if (!cgpa.trim()) return 'Please enter your CGPA or Graduation Percentage.';
            } else {
                if (!yearsExp || Number(yearsExp) < 0) return 'Please enter valid years of experience.';
                if (!designation.trim()) return 'Please enter your current/last designation.';
                if (!currentCompany.trim()) return 'Please enter your current/last company.';
            }
            return '';
        }
        if (step === 3) {
            if (!resumeFile) return 'Please upload your Resume (PDF or Word doc).';
            return '';
        }
        return '';
    };

    const handleNext = () => {
        const err = validateStep();
        if (err) {
            setErrorMsg(err);
            return;
        }
        setStep(prev => Math.min(prev + 1, 3));
    };

    const handlePrev = () => {
        setErrorMsg('');
        setStep(prev => Math.max(prev - 1, 1));
    };

    // Main Submit Function
    const handleSubmit = async (e) => {
        e.preventDefault();
        const err = validateStep();
        if (err) {
            setErrorMsg(err);
            return;
        }

        setSubmitting(true);
        setErrorMsg('');

        try {
            // 1. Create a unique candidate record
            const candidateRef = await addDoc(collection(db, 'candidates'), {
                name,
                email: email.toLowerCase().trim(),
                phone,
                applied_role: appliedRole,
                experience_level: experienceLevel,
                experience_details: experienceLevel === 'experienced' ? {
                    years_of_experience: Number(yearsExp),
                    current_company: currentCompany,
                    designation,
                    notice_period_days: Number(noticePeriod),
                    current_ctc: currentCtc ? Number(currentCtc) : null,
                    expected_ctc: expectedCtc ? Number(expectedCtc) : null
                } : {
                    degree,
                    graduation_year: Number(gradYear),
                    cgpa_percentage: cgpa
                },
                status: 'pending',
                applied_at: new Date().toISOString(),
                last_updated: new Date().toISOString()
            });

            const candidateId = candidateRef.id;

            // 2. Upload Resume File
            const uploadFileMetadata = async (file, docType) => {
                let downloadUrl = '';
                let isStorageSaved = false;

                // Try Firebase Storage First
                try {
                    const storagePath = `candidates/${candidateId}/${docType}_${Date.now()}_${file.name}`;
                    const fileRef = ref(storage, storagePath);
                    await uploadBytes(fileRef, file);
                    downloadUrl = await getDownloadURL(fileRef);
                    isStorageSaved = true;
                } catch (storageError) {
                    console.warn('[Storage Error] Falling back to base64 encoding inside Firestore:', storageError.message);
                    
                    if (file.size > 800 * 1024) {
                        throw new Error(`Cloud storage configuration failed. Large files (>800KB) cannot be uploaded. Please compress your file: ${file.name}`);
                    }

                    // Convert file to base64
                    downloadUrl = await new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.readAsDataURL(file);
                        reader.onload = () => resolve(reader.result);
                        reader.onerror = (err) => reject(err);
                    });
                }

                // Add document metadata record to candidate_documents collection
                await addDoc(collection(db, 'candidate_documents'), {
                    candidate_id: candidateId,
                    document_type: docType,
                    file_name: file.name,
                    file_url: downloadUrl,
                    uploaded_at: new Date().toISOString(),
                    is_fallback_base64: !isStorageSaved,
                    uploaded_by: {
                        user_type: 'candidate',
                        uid: candidateId,
                        name: name
                    }
                });
            };

            // Process Resume Upload
            await uploadFileMetadata(resumeFile, 'resume');

            // Process Additional Credentials
            for (const file of extraFiles) {
                await uploadFileMetadata(file, 'degree_certificate');
            }

            setSubmitted(true);
        } catch (error) {
            console.error('Candidate portal submission error:', error);
            setErrorMsg('Failed to submit application: ' + error.message);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="font-sans min-h-screen bg-slate-900 flex flex-col justify-between text-slate-100 selection:bg-sky-500 selection:text-white relative overflow-hidden">
            {/* Ambient Background Glows */}
            <div className="absolute top-[-20%] left-[-20%] w-[60%] h-[60%] rounded-full bg-sky-900/20 blur-[150px] pointer-events-none" />
            <div className="absolute bottom-[-20%] right-[-20%] w-[60%] h-[60%] rounded-full bg-violet-900/20 blur-[150px] pointer-events-none" />

            {/* Header */}
            <header className="px-6 py-6 md:px-12 flex justify-between items-center max-w-7xl w-full mx-auto relative z-10">
                <div className="flex items-center space-x-3">
                    <div className="h-10 w-10 bg-sky-500 rounded-2xl flex items-center justify-center shadow-lg shadow-sky-500/20">
                        <Briefcase className="text-white" size={20} />
                    </div>
                    <div>
                        <h1 className="text-lg font-black tracking-tight text-white">Lasak Careers</h1>
                        <p className="text-[10px] text-sky-400 font-bold tracking-[0.25em] uppercase">Join Our Team</p>
                    </div>
                </div>
                <div className="text-xs font-semibold px-4 py-2 rounded-xl bg-slate-800 border border-slate-700/50 text-slate-300">
                    Apply Online Portal
                </div>
            </header>

            {/* Main Form container */}
            <main className="flex-1 flex items-center justify-center p-6 md:p-12 max-w-4xl w-full mx-auto relative z-10">
                <div className="w-full bg-slate-800/60 backdrop-blur-xl border border-slate-700/40 rounded-3xl p-6 md:p-10 shadow-2xl relative">
                    
                    {submitted ? (
                        /* SUCCESS VIEW */
                        <div className="text-center py-12 flex flex-col items-center">
                            <div className="h-20 w-20 bg-emerald-500/10 rounded-full border border-emerald-500/20 text-emerald-400 flex items-center justify-center mb-6">
                                <CheckCircle2 size={44} className="animate-pulse" />
                            </div>
                            <h2 className="text-3xl font-black text-white">Application Received!</h2>
                            <p className="text-slate-400 font-semibold mt-3 max-w-lg">
                                Thank you, <span className="text-white">{name}</span>! Your profile and credentials have been securely stored in our recruiter vault. 
                            </p>
                            <p className="text-slate-500 mt-2 text-sm font-semibold max-w-md">
                                Our HR administration and operations managers will review your documents. Keep an eye on your email ({email}) for further correspondence.
                            </p>
                            <button 
                                onClick={() => {
                                    setSubmitted(false);
                                    setStep(1);
                                    setName('');
                                    setEmail('');
                                    setPhone('');
                                    setDegree('');
                                    setCgpa('');
                                    setYearsExp('');
                                    setCurrentCompany('');
                                    setDesignation('');
                                    setResumeFile(null);
                                    setExtraFiles([]);
                                }}
                                className="mt-8 px-6 py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold shadow-lg shadow-sky-600/20 hover:shadow-sky-500/30 transition-all text-sm"
                            >
                                Submit Another Profile
                            </button>
                        </div>
                    ) : (
                        /* FORM STEF FLOW */
                        <div>
                            {/* Step Indicators */}
                            <div className="flex justify-between items-center mb-10 max-w-md mx-auto">
                                {[1, 2, 3].map((s) => (
                                    <React.Fragment key={s}>
                                        <div className="flex flex-col items-center">
                                            <div className={cn(
                                                "w-10 h-10 rounded-xl flex items-center justify-center font-bold text-sm border-2 transition-all duration-300",
                                                step >= s 
                                                    ? "bg-sky-500 border-sky-400 text-white shadow-lg shadow-sky-500/10" 
                                                    : "bg-slate-800 border-slate-700 text-slate-500"
                                            )}>
                                                {s}
                                            </div>
                                            <span className={cn(
                                                "text-[10px] font-bold uppercase tracking-wider mt-2.5",
                                                step >= s ? "text-sky-400" : "text-slate-500"
                                            )}>
                                                {s === 1 ? 'Personal' : s === 2 ? 'Experience' : 'Documents'}
                                            </span>
                                        </div>
                                        {s < 3 && (
                                            <div className={cn(
                                                "flex-1 h-[2px] mx-4 transition-all duration-300",
                                                step > s ? "bg-sky-500" : "bg-slate-700"
                                            )} />
                                        )}
                                    </React.Fragment>
                                ))}
                            </div>

                            {/* Error alerts */}
                            {errorMsg && (
                                <div className="mb-6 px-4 py-3 bg-red-950/40 border border-red-500/20 text-red-300 rounded-xl text-sm font-semibold flex items-center gap-2">
                                    <AlertCircle size={16} className="text-red-400 shrink-0" />
                                    {errorMsg}
                                </div>
                            )}

                            {/* Form */}
                            <form onSubmit={handleSubmit} className="space-y-6">
                                
                                {/* STEP 1: BASIC INFO */}
                                {step === 1 && (
                                    <div className="space-y-6 animate-fadeIn">
                                        <div className="text-center md:text-left mb-6">
                                            <h3 className="text-xl font-bold text-white">Let's start with your basics</h3>
                                            <p className="text-slate-400 text-sm">Provide your secure identity details and target position.</p>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Full Name</label>
                                                <div className="relative">
                                                    <User className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                    <input 
                                                        type="text" 
                                                        value={name} 
                                                        onChange={(e) => setName(e.target.value)}
                                                        placeholder="Arun Kumar"
                                                        className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white placeholder-slate-600 text-sm font-semibold"
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Email Address</label>
                                                <div className="relative">
                                                    <Mail className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                    <input 
                                                        type="email" 
                                                        value={email} 
                                                        onChange={(e) => setEmail(e.target.value)}
                                                        placeholder="arun@example.com"
                                                        className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white placeholder-slate-600 text-sm font-semibold"
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Phone Number</label>
                                                <div className="relative">
                                                    <Phone className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                    <input 
                                                        type="tel" 
                                                        value={phone} 
                                                        onChange={(e) => setPhone(e.target.value)}
                                                        placeholder="9876543210"
                                                        className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white placeholder-slate-600 text-sm font-semibold"
                                                    />
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Applied Role</label>
                                                <div className="relative">
                                                    <Briefcase className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                    <select 
                                                        value={appliedRole} 
                                                        onChange={(e) => setAppliedRole(e.target.value)}
                                                        className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white text-sm font-semibold appearance-none cursor-pointer"
                                                    >
                                                        {roleOptions.map((role) => (
                                                            <option key={role} value={role}>{role}</option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Experience Selection Tabs */}
                                        <div className="space-y-3 pt-2">
                                            <label className="text-xs font-bold text-slate-400 uppercase tracking-widest block text-center md:text-left">Experience Level</label>
                                            <div className="flex bg-slate-900 p-1.5 rounded-2xl max-w-md mx-auto md:mx-0 border border-slate-700/50">
                                                <button
                                                    type="button"
                                                    onClick={() => setExperienceLevel('fresher')}
                                                    className={cn(
                                                        "flex-1 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all",
                                                        experienceLevel === 'fresher' 
                                                            ? "bg-sky-500 text-white shadow-md shadow-sky-500/10" 
                                                            : "text-slate-500 hover:text-slate-300"
                                                    )}
                                                >
                                                    <GraduationCap size={15} />
                                                    Fresher
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setExperienceLevel('experienced')}
                                                    className={cn(
                                                        "flex-1 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all",
                                                        experienceLevel === 'experienced' 
                                                            ? "bg-sky-500 text-white shadow-md shadow-sky-500/10" 
                                                            : "text-slate-500 hover:text-slate-300"
                                                    )}
                                                >
                                                    <Briefcase size={15} />
                                                    Experienced
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* STEP 2: EXPERIENCE / EDUCATION DETAILS */}
                                {step === 2 && (
                                    <div className="space-y-6 animate-fadeIn">
                                        <div className="text-center md:text-left mb-6">
                                            <h3 className="text-xl font-bold text-white">
                                                {experienceLevel === 'fresher' ? 'Academic Credentials' : 'Employment History'}
                                            </h3>
                                            <p className="text-slate-400 text-sm">
                                                {experienceLevel === 'fresher' ? 'Tell us about your college achievements.' : 'Provide details regarding your professional timeline.'}
                                            </p>
                                        </div>

                                        {experienceLevel === 'fresher' ? (
                                            /* FRESHERS FORM FIELDS */
                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                                <div className="space-y-2 md:col-span-2">
                                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Degree / Major</label>
                                                    <div className="relative">
                                                        <GraduationCap className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                        <input 
                                                            type="text" 
                                                            value={degree} 
                                                            onChange={(e) => setDegree(e.target.value)}
                                                            placeholder="B.E. Computer Science, M.B.A. Marketing"
                                                            className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white placeholder-slate-600 text-sm font-semibold"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="space-y-2">
                                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Graduation Year</label>
                                                    <div className="relative">
                                                        <Calendar className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                        <select 
                                                            value={gradYear} 
                                                            onChange={(e) => setGradYear(Number(e.target.value))}
                                                            className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white text-sm font-semibold cursor-pointer appearance-none"
                                                        >
                                                            {[2023, 2024, 2025, 2026, 2027].map(y => (
                                                                <option key={y} value={y}>{y}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                </div>

                                                <div className="space-y-2 md:col-span-3">
                                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">CGPA or Percentage</label>
                                                    <div className="relative">
                                                        <Award className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                        <input 
                                                            type="text" 
                                                            value={cgpa} 
                                                            onChange={(e) => setCgpa(e.target.value)}
                                                            placeholder="8.45 CGPA or 84.5%"
                                                            className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white placeholder-slate-600 text-sm font-semibold"
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            /* EXPERIENCED FORM FIELDS */
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div className="space-y-2">
                                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Years of Experience</label>
                                                    <div className="relative">
                                                        <Clock className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                        <input 
                                                            type="number" 
                                                            value={yearsExp} 
                                                            onChange={(e) => setYearsExp(e.target.value)}
                                                            placeholder="3.5"
                                                            step="0.1"
                                                            className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white placeholder-slate-600 text-sm font-semibold"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="space-y-2">
                                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Current/Last Company</label>
                                                    <div className="relative">
                                                        <Building className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                        <input 
                                                            type="text" 
                                                            value={currentCompany} 
                                                            onChange={(e) => setCurrentCompany(e.target.value)}
                                                            placeholder="TCS, Wipro, Lasak Tech"
                                                            className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white placeholder-slate-600 text-sm font-semibold"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="space-y-2">
                                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Current Designation</label>
                                                    <div className="relative">
                                                        <Briefcase className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                        <input 
                                                            type="text" 
                                                            value={designation} 
                                                            onChange={(e) => setDesignation(e.target.value)}
                                                            placeholder="Software Engineer"
                                                            className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white placeholder-slate-600 text-sm font-semibold"
                                                        />
                                                    </div>
                                                </div>

                                                <div className="space-y-2">
                                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Notice Period</label>
                                                    <div className="relative">
                                                        <Calendar className="absolute left-3 top-3.5 text-slate-500" size={16} />
                                                        <select 
                                                            value={noticePeriod} 
                                                            onChange={(e) => setNoticePeriod(e.target.value)}
                                                            className="w-full bg-slate-900 border border-slate-700/60 rounded-xl pl-10 pr-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white text-sm font-semibold cursor-pointer appearance-none"
                                                        >
                                                            {noticeOptions.map(o => (
                                                                <option key={o.value} value={o.value}>{o.label}</option>
                                                            ))}
                                                        </select>
                                                    </div>
                                                </div>

                                                <div className="space-y-2">
                                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest font-sans">Current Annual CTC (in LPA)</label>
                                                    <input 
                                                        type="number" 
                                                        value={currentCtc} 
                                                        onChange={(e) => setCurrentCtc(e.target.value)}
                                                        placeholder="4.5"
                                                        className="w-full bg-slate-900 border border-slate-700/60 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white placeholder-slate-600 text-sm font-semibold"
                                                    />
                                                </div>

                                                <div className="space-y-2">
                                                    <label className="text-xs font-bold text-slate-400 uppercase tracking-widest">Expected Annual CTC (in LPA)</label>
                                                    <input 
                                                        type="number" 
                                                        value={expectedCtc} 
                                                        onChange={(e) => setExpectedCtc(e.target.value)}
                                                        placeholder="6.5"
                                                        className="w-full bg-slate-900 border border-slate-700/60 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-sky-500/50 text-white placeholder-slate-600 text-sm font-semibold"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                )}

                                {/* STEP 3: DOCUMENT UPLOAD */}
                                {step === 3 && (
                                    <div className="space-y-6 animate-fadeIn">
                                        <div className="text-center md:text-left mb-6">
                                            <h3 className="text-xl font-bold text-white font-sans">Verification Documents Vault</h3>
                                            <p className="text-slate-400 text-sm font-semibold">Upload your resume and degree certificate files (max size 5MB each).</p>
                                        </div>

                                        <div className="space-y-6">
                                            {/* Resume File Upload Field */}
                                            <div className="space-y-2">
                                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest block">Resume / CV (Required)</label>
                                                <div className="flex flex-col md:flex-row gap-4 items-center">
                                                    <label className="w-full md:w-auto shrink-0 px-6 py-3 bg-slate-900 hover:bg-slate-900/80 text-sky-400 hover:text-sky-300 border border-dashed border-slate-700 hover:border-sky-500/50 rounded-xl flex items-center justify-center gap-2 cursor-pointer font-bold transition-all text-xs uppercase tracking-wider">
                                                        <Upload size={16} />
                                                        Choose Resume File
                                                        <input 
                                                            type="file" 
                                                            accept=".pdf,.doc,.docx" 
                                                            onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                                                            className="hidden" 
                                                        />
                                                    </label>
                                                    {resumeFile ? (
                                                        <div className="flex-1 bg-slate-900/60 border border-sky-500/20 px-4 py-3 rounded-xl flex items-center justify-between text-xs font-bold w-full">
                                                            <div className="flex items-center gap-2 text-sky-400">
                                                                <FileText size={16} />
                                                                <span className="truncate max-w-[200px] md:max-w-sm" title={resumeFile.name}>{resumeFile.name}</span>
                                                                <span className="text-[10px] text-slate-500">({(resumeFile.size / (1024 * 1024)).toFixed(2)} MB)</span>
                                                            </div>
                                                            <button 
                                                                type="button" 
                                                                onClick={() => setResumeFile(null)}
                                                                className="text-slate-500 hover:text-red-400 transition-colors p-1"
                                                            >
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    ) : (
                                                        <div className="text-slate-500 text-xs font-semibold italic">No resume file selected yet.</div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Degrees / Certificates Upload Field */}
                                            <div className="space-y-2 border-t border-slate-700/40 pt-4">
                                                <label className="text-xs font-bold text-slate-400 uppercase tracking-widest block">Educational Certificates / IDs (Optional)</label>
                                                <div className="flex flex-col gap-4">
                                                    <label className="w-full md:w-fit px-6 py-3 bg-slate-900 hover:bg-slate-900/80 text-slate-300 hover:text-slate-100 border border-dashed border-slate-700 hover:border-slate-500 rounded-xl flex items-center justify-center gap-2 cursor-pointer font-bold transition-all text-xs uppercase tracking-wider">
                                                        <Upload size={16} />
                                                        Select Supporting Files
                                                        <input 
                                                            type="file" 
                                                            multiple
                                                            accept=".pdf,.png,.jpg,.jpeg" 
                                                            onChange={handleExtraFilesChange}
                                                            className="hidden" 
                                                        />
                                                    </label>

                                                    {extraFiles.length > 0 && (
                                                        <div className="space-y-2">
                                                            {extraFiles.map((file, idx) => (
                                                                <div key={idx} className="bg-slate-900/40 border border-slate-700/60 px-4 py-2.5 rounded-xl flex items-center justify-between text-xs font-semibold">
                                                                    <div className="flex items-center gap-2 text-slate-300">
                                                                        <FileText size={14} className="text-slate-500" />
                                                                        <span className="truncate max-w-[200px] md:max-w-xs">{file.name}</span>
                                                                        <span className="text-[10px] text-slate-500">({(file.size / 1024).toFixed(0)} KB)</span>
                                                                    </div>
                                                                    <button 
                                                                        type="button" 
                                                                        onClick={() => removeExtraFile(idx)}
                                                                        className="text-slate-500 hover:text-red-400 p-1"
                                                                    >
                                                                        <Trash2 size={13} />
                                                                    </button>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}

                                {/* Form Footer Actions */}
                                <div className="flex justify-between items-center pt-6 border-t border-slate-700/40 mt-8">
                                    {step > 1 ? (
                                        <button
                                            type="button"
                                            onClick={handlePrev}
                                            disabled={submitting}
                                            className="px-5 py-3 border border-slate-700 hover:border-slate-500 text-slate-300 hover:text-white rounded-xl font-bold flex items-center gap-2 transition-all text-xs uppercase tracking-wider"
                                        >
                                            <ChevronLeft size={16} />
                                            Back
                                        </button>
                                    ) : (
                                        <div />
                                    )}

                                    {step < 3 ? (
                                        <button
                                            type="button"
                                            onClick={handleNext}
                                            className="px-6 py-3 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-sky-600/10 hover:shadow-sky-500/20 transition-all text-xs uppercase tracking-wider"
                                        >
                                            Next Step
                                            <ChevronRight size={16} />
                                        </button>
                                    ) : (
                                        <button
                                            type="submit"
                                            disabled={submitting}
                                            className={cn(
                                                "px-8 py-3 rounded-xl font-bold flex items-center gap-2 shadow-lg transition-all text-xs uppercase tracking-wider",
                                                submitting 
                                                    ? "bg-slate-700 text-slate-400 cursor-not-allowed" 
                                                    : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/10 hover:shadow-emerald-500/20"
                                            )}
                                        >
                                            {submitting ? 'Submitting Applications...' : 'Submit Application'}
                                            <CheckCircle2 size={16} />
                                        </button>
                                    )}
                                </div>

                            </form>
                        </div>
                    )}
                </div>
            </main>

            {/* Footer */}
            <footer className="px-6 py-6 border-t border-slate-800/40 text-center text-xs font-semibold text-slate-500 max-w-7xl w-full mx-auto relative z-10">
                <p>&copy; {new Date().getFullYear()} Lasak Tech Attendance Systems. All recruitment credentials stored with advanced cryptographic security protocols.</p>
            </footer>
        </div>
    );
};

export default CandidatePortal;
