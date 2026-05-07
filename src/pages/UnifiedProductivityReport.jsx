
import React, { useState, useEffect } from 'react';
import { db } from '../lib/firebase';
import { collection, addDoc, query, where, getDocs, doc, setDoc, orderBy, limit, deleteDoc } from 'firebase/firestore';
import { useAuth } from '../lib/auth';
import { format } from 'date-fns';
import { 
    PenTool, CheckCircle2, Clock, 
    AlertCircle, Loader2, Save, 
    ChevronRight, Settings, Plus,
    BookOpen, Hammer, Compass, GraduationCap
} from 'lucide-react';
import { cn } from '../lib/utils';

const DEPARTMENTS = [
    { id: 'IT', label: 'IT / Education', icon: BookOpen, collection: 'it_daily_reports', color: 'sky' },
    { id: 'Mechanical', label: 'Mechanical', icon: Settings, collection: 'mechanical_daily_reports', color: 'orange' },
    { id: 'Civil', label: 'Civil', icon: Compass, collection: 'civil_daily_reports', color: 'emerald' }
];

const COURSES = {
    IT: [
        'C, C++, C#', 'CORE JAVA', 'CORE PYTHON', 'PYTHON DJANGO', 
        'WEB DEVELOPMENT', 'DATA Analytics', 'FULL STACK',
        'WEB DEVELOPMENT WITH ANGULAR JS', 'WEB DEVELOPMENT WITH REACT JS',
        'CYBER SECURITY', 'AWS', 'UI/UX', 'Software testing'
    ],
    Mechanical: [
        'AUTOCAD', 'SOLIDWORKS', 'CREO', 'CATIA', 'NXCAD', 
        'AUTODESK INVENTOR', 'ANSYS', 'HYPERMESH', 'LS DYNA', 
        '3D Printing', 'WIRING HARNESS'
    ],
    Civil: [
        'CIVILCAD', 'REVIT', 'STAAD PRO', 'SKETCHUP', '3DS MAX', 'tekla', 'LUMION', 'V-RAY'
    ]
};

const UnifiedProductivityReport = () => {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [saved, setSaved] = useState(false);
    const [error, setError] = useState(null);
    const [history, setHistory] = useState([]);
    const [todaySubmissions, setTodaySubmissions] = useState([]);
    const [currentReportId, setCurrentReportId] = useState(null);
    
    const [selectedDept, setSelectedDept] = useState('IT');
    const [form, setForm] = useState({
        course_name: '',
        total_students: 0,
        attended_students: 0,
        scheduled_classes: 0,
        completed_classes: 0,
        dept_hours: 0,
        lasak_tech_work: '',
        lasak_tech_hours: 0,
        productivity_score: 5,
        task_status: 'In Progress',
        hold_reason: ''
    });

    const TODAY = format(new Date(), 'yyyy-MM-dd');
    const THIS_MONTH = format(new Date(), 'yyyy-MM');

    useEffect(() => {
        if (user?.uid) loadData();
    }, [user, selectedDept]);

    const resetForm = () => {
        setCurrentReportId(null);
        setForm({
            course_name: '',
            total_students: 0,
            attended_students: 0,
            scheduled_classes: 0,
            completed_classes: 0,
            dept_hours: 0,
            lasak_tech_work: '',
            lasak_tech_hours: 0,
            productivity_score: 5,
            task_status: 'In Progress',
            hold_reason: ''
        });
        setSaved(false);
    };

    const loadData = async () => {
        setLoading(true);
        try {
            const collectionName = DEPARTMENTS.find(d => d.id === selectedDept).collection;
            
            // Fetch all submissions for today in this department
            const qToday = query(
                collection(db, collectionName),
                where('employee_id', '==', user.uid),
                where('date', '==', TODAY)
            );
            const todaySnap = await getDocs(qToday);
            const todayList = todaySnap.docs.map(d => ({ id: d.id, ...d.data() }));
            setTodaySubmissions(todayList);

            // Fetch history for this department
            const qHist = query(
                collection(db, collectionName),
                where('employee_id', '==', user.uid),
                orderBy('date', 'desc'),
                limit(10)
            );
            const histSnap = await getDocs(qHist);
            // Filter out today's reports from history since they are shown in "Today's Submissions"
            const histData = histSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(item => item.date !== TODAY);
            setHistory(histData);
        } catch (e) {
            console.error('Load Error:', e);
            // Don't show error for missing indexes on first load
        } finally {
            setLoading(false);
        }
    };

    const editReport = (report) => {
        setCurrentReportId(report.id);
        setForm({
            course_name: report.course_name || '',
            total_students: report.total_students || 0,
            attended_students: report.attended_students || 0,
            scheduled_classes: report.scheduled_classes || 0,
            completed_classes: report.completed_classes || 0,
            dept_hours: report.dept_hours || report.edu_hours || report.mech_hours || report.civil_hours || 0,
            lasak_tech_work: report.lasak_tech_work || '',
            lasak_tech_hours: report.lasak_tech_hours || 0,
            productivity_score: report.productivity_score || 5,
            task_status: report.task_status || 'In Progress',
            hold_reason: report.hold_reason || ''
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleSave = async (e) => {
        e.preventDefault();
        if (!form.course_name) {
            alert('Please select a course');
            return;
        }
        setSaving(true);
        try {
            const dept = DEPARTMENTS.find(d => d.id === selectedDept);
            const reportRef = currentReportId 
                ? doc(db, dept.collection, currentReportId)
                : doc(collection(db, dept.collection));

            const parsedDeptHours = parseFloat(form.dept_hours) || 0;
            const parsedTechHours = parseFloat(form.lasak_tech_hours) || 0;

            const reportData = {
                ...form,
                dept_hours: parsedDeptHours,
                lasak_tech_hours: parsedTechHours,
                // Map generic dept_hours to specific collection field names for backward compatibility if needed
                ...(selectedDept === 'IT' ? { edu_hours: parsedDeptHours } : {}),
                ...(selectedDept === 'Mechanical' ? { mech_hours: parsedDeptHours } : {}),
                ...(selectedDept === 'Civil' ? { civil_hours: parsedDeptHours } : {}),
                employee_id: user.uid,
                employee_name: user.displayName || user.email.split('@')[0],
                employee_email: user.email,
                date: TODAY,
                month: THIS_MONTH,
                department: selectedDept,
                status: 'Pending',
                updated_at: new Date().toISOString()
            };

            await setDoc(reportRef, reportData, { merge: true });
            setSaved(true);
            setTimeout(() => setSaved(false), 3000);
            resetForm();
            loadData();
        } catch (e) {
            setError('Failed to save report: ' + e.message);
        } finally {
            setSaving(false);
        }
    };

    const currentDept = DEPARTMENTS.find(d => d.id === selectedDept);

    return (
        <div className="max-w-6xl mx-auto space-y-8 pb-20">
            {/* Header */}
            <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 flex flex-col md:flex-row justify-between items-center gap-6">
                <div className="flex items-center gap-4">
                    <div className={cn("p-4 rounded-3xl", `bg-${currentDept.color}-50 text-${currentDept.color}-600`)}>
                        <GraduationCap size={32} />
                    </div>
                    <div>
                        <h1 className="text-3xl font-black text-slate-900 tracking-tight">Daily Productivity</h1>
                        <p className="text-slate-500 font-medium">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
                    </div>
                </div>
                
                {/* Department Selector */}
                <div className="flex bg-slate-100 p-1.5 rounded-2xl">
                    {DEPARTMENTS.map(dept => (
                        <button
                            key={dept.id}
                            onClick={() => { setSelectedDept(dept.id); resetForm(); }}
                            className={cn(
                                "flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all",
                                selectedDept === dept.id 
                                    ? `bg-white text-${dept.color}-600 shadow-sm` 
                                    : "text-slate-400 hover:text-slate-600"
                            )}
                        >
                            <dept.icon size={16} />
                            {dept.id}
                        </button>
                    ))}
                </div>
            </div>

            {/* Today's Summary */}
            {todaySubmissions.length > 0 && (
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                            <CheckCircle2 className={`text-${currentDept.color}-500`} size={18} />
                            Today's {selectedDept} Submissions ({todaySubmissions.length})
                        </h3>
                        {!currentReportId && (
                            <span className={cn("text-[10px] font-bold px-2 py-1 rounded-full animate-pulse", `bg-${currentDept.color}-50 text-${currentDept.color}-600`)}>
                                NEW ENTRY MODE
                            </span>
                        )}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {todaySubmissions.map(sub => (
                            <div 
                                key={sub.id} 
                                onClick={() => editReport(sub)}
                                className={cn(
                                    "p-4 rounded-2xl border transition-all cursor-pointer group relative overflow-hidden",
                                    currentReportId === sub.id 
                                        ? `bg-${currentDept.color}-50 border-${currentDept.color}-200 ring-2 ring-${currentDept.color}-500/20` 
                                        : "bg-slate-50 border-slate-100 hover:border-slate-200 hover:bg-white"
                                )}
                            >
                                <div className="flex justify-between items-start mb-2">
                                    <p className="font-bold text-slate-800 text-sm group-hover:text-sky-600 truncate mr-2">{sub.course_name}</p>
                                    <div className={cn(
                                        "px-2 py-0.5 rounded text-[8px] font-black uppercase",
                                        sub.status === 'Approved' ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                                    )}>
                                        {sub.status}
                                    </div>
                                </div>
                                <div className="flex gap-3 text-[10px] font-bold text-slate-400">
                                    <span>{sub.attended_students}/{sub.total_students} Std</span>
                                    <span>•</span>
                                    <span>{sub.dept_hours || sub.edu_hours || sub.mech_hours || sub.civil_hours || 0}h</span>
                                </div>
                            </div>
                        ))}
                        <button 
                            onClick={resetForm}
                            className="p-4 rounded-2xl border border-dashed border-slate-200 flex flex-col items-center justify-center gap-1 text-slate-400 hover:border-sky-300 hover:text-sky-500 transition-all bg-slate-50/50"
                        >
                            <Plus size={20} />
                            <span className="text-[10px] font-bold uppercase">New Course</span>
                        </button>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <form onSubmit={handleSave} className="lg:col-span-2 space-y-8">
                    <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100 space-y-10 relative overflow-hidden">
                        <div className={cn("absolute top-0 right-0 w-32 h-32 opacity-5 blur-3xl rounded-full -mr-16 -mt-16", `bg-${currentDept.color}-500`)}></div>
                        
                        {/* Course Selection */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                                <PenTool className={`text-${currentDept.color}-500`} size={20} />
                                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest">
                                    {selectedDept} Report Details
                                </h3>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="md:col-span-2 space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Course / Project Name</label>
                                    <select 
                                        value={form.course_name}
                                        onChange={(e) => setForm({...form, course_name: e.target.value})}
                                        className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all font-bold text-slate-700 appearance-none"
                                        required
                                    >
                                        <option value="">Select a Course</option>
                                        {COURSES[selectedDept].map(course => (
                                            <option key={course} value={course}>{course}</option>
                                        ))}
                                    </select>
                                </div>

                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Total Students</label>
                                    <input 
                                        type="number"
                                        value={form.total_students}
                                        onChange={(e) => setForm({...form, total_students: e.target.value === '' ? '' : parseInt(e.target.value) || 0})}
                                        className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all font-bold text-slate-700"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Students Attended Today</label>
                                    <input 
                                        type="number"
                                        value={form.attended_students}
                                        onChange={(e) => setForm({...form, attended_students: e.target.value === '' ? '' : parseInt(e.target.value) || 0})}
                                        className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all font-bold text-slate-700"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Hours Spent on {selectedDept}</label>
                                    <input 
                                        type="number"
                                        step="0.5"
                                        value={form.dept_hours}
                                        onChange={(e) => setForm({...form, dept_hours: e.target.value === '' ? '' : e.target.value})}
                                        className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all font-bold text-slate-700"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Status</label>
                                    <select 
                                        value={form.task_status}
                                        onChange={(e) => setForm({...form, task_status: e.target.value})}
                                        className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all font-bold text-slate-700"
                                    >
                                        <option value="In Progress">In Progress</option>
                                        <option value="Completed">Completed</option>
                                        <option value="On Hold">On Hold</option>
                                    </select>
                                </div>

                                {form.task_status === 'On Hold' && (
                                    <div className="md:col-span-2 space-y-2 animate-in fade-in slide-in-from-top-2 duration-300">
                                        <label className="text-[10px] font-black text-amber-500 uppercase tracking-widest ml-1 flex items-center gap-2">
                                            <AlertCircle size={12} />
                                            Reason for Holding
                                        </label>
                                        <textarea 
                                            value={form.hold_reason}
                                            onChange={(e) => setForm({...form, hold_reason: e.target.value})}
                                            placeholder="Please explain why this task/course is currently on hold..."
                                            className="w-full px-6 py-4 bg-amber-50/30 border border-amber-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:bg-white transition-all font-bold text-slate-700 min-h-[100px]"
                                            required={form.task_status === 'On Hold'}
                                        />
                                    </div>
                                )}
                            </div>
                        </section>

                        {/* LASAK TECH WORK */}
                        <section className="space-y-6">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                                <Plus className="text-amber-500" size={20} />
                                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest">Lasak Tech Work</h3>
                            </div>
                            
                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">What work did you do for Lasak Tech?</label>
                                    <textarea 
                                        value={form.lasak_tech_work}
                                        onChange={(e) => setForm({...form, lasak_tech_work: e.target.value})}
                                        className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:bg-white transition-all font-bold text-slate-700 min-h-[120px]"
                                        placeholder="Describe any technical tasks, design work, or other support..."
                                    />
                                </div>
                                <div className="space-y-2 max-w-xs">
                                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Lasak Tech Hours</label>
                                    <input 
                                        type="number"
                                        step="0.5"
                                        value={form.lasak_tech_hours}
                                        onChange={(e) => setForm({...form, lasak_tech_hours: e.target.value === '' ? '' : e.target.value})}
                                        className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:bg-white transition-all font-bold text-slate-700"
                                    />
                                </div>
                            </div>
                        </section>

                        {/* PRODUCTIVITY SCORE */}
                        <section className="space-y-6">
                            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                                <div className="flex items-center gap-2">
                                    <Clock className="text-indigo-500" size={20} />
                                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-widest">Productivity Score</h3>
                                </div>
                                <span className="text-2xl font-black text-indigo-600">{form.productivity_score}/10</span>
                            </div>
                            <input 
                                type="range"
                                min="1"
                                max="10"
                                value={form.productivity_score}
                                onChange={(e) => setForm({...form, productivity_score: parseInt(e.target.value)})}
                                className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-indigo-500"
                            />
                            <div className="flex justify-between text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                                <span>1 - Low</span>
                                <span>5 - Standard</span>
                                <span>10 - Peak</span>
                            </div>
                        </section>

                        <button 
                            type="submit" 
                            disabled={saving}
                            className={cn(
                                "w-full py-5 rounded-3xl font-black uppercase tracking-widest transition-all flex items-center justify-center gap-3 shadow-lg shadow-sky-500/20",
                                saved ? "bg-emerald-500 text-white" : "bg-slate-900 text-white hover:bg-slate-800 active:scale-[0.98]"
                            )}
                        >
                            {saving ? <Loader2 className="animate-spin" size={24} /> : saved ? <CheckCircle2 size={24} /> : <Save size={24} />}
                            {saved ? 'REPORT SAVED!' : currentReportId ? 'UPDATE REPORT' : 'SUBMIT DAILY REPORT'}
                        </button>
                    </div>
                </form>

                <div className="space-y-8">
                    {/* Stats Card */}
                    <div className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-xl relative overflow-hidden group">
                        <div className="absolute top-0 right-0 w-40 h-40 bg-sky-500/20 blur-3xl rounded-full -mr-20 -mt-20 group-hover:bg-sky-500/30 transition-all duration-700"></div>
                        <h3 className="text-xs font-black uppercase tracking-[0.2em] text-sky-400 mb-6">Productivity Summary</h3>
                        <div className="space-y-6">
                            {(() => {
                                let deptTotal = 0;
                                let techTotal = 0;
                                
                                todaySubmissions.forEach(sub => {
                                    if (sub.id !== currentReportId) {
                                        deptTotal += (sub.dept_hours || sub.edu_hours || sub.mech_hours || sub.civil_hours || 0);
                                        techTotal += (sub.lasak_tech_hours || 0);
                                    }
                                });
                                
                                deptTotal += (Number(form.dept_hours) || 0);
                                techTotal += (Number(form.lasak_tech_hours) || 0);
                                
                                return (
                                    <>
                                        <div className="flex justify-between items-end">
                                            <p className="text-slate-400 font-bold text-sm">{selectedDept} Hours</p>
                                            <p className="text-2xl font-black">{deptTotal}h</p>
                                        </div>
                                        <div className="flex justify-between items-end">
                                            <p className="text-slate-400 font-bold text-sm">Tech Hours</p>
                                            <p className="text-2xl font-black text-amber-400">{techTotal}h</p>
                                        </div>
                                        <div className="pt-6 border-t border-slate-800 flex justify-between items-end">
                                            <p className="text-white font-black text-sm uppercase">Total Hours Today</p>
                                            <p className="text-3xl font-black text-sky-400">{deptTotal + techTotal}h</p>
                                        </div>
                                    </>
                                );
                            })()}
                        </div>
                    </div>

                    {/* Recent History */}
                    <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                        <h3 className="text-xs font-black uppercase tracking-[0.2em] text-slate-400 mb-6">Recent History</h3>
                        <div className="space-y-4">
                            {history.length === 0 ? (
                                <p className="text-slate-400 text-xs font-bold italic">No previous reports found</p>
                            ) : (
                                history.map(item => (
                                    <div key={item.id} className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                                        <div className="flex justify-between items-start mb-1">
                                            <p className="text-xs font-black text-slate-700 truncate mr-2">{item.course_name}</p>
                                            <p className="text-[9px] font-black text-slate-400">{item.date}</p>
                                        </div>
                                        <div className="flex gap-2">
                                            <span className="text-[9px] font-bold text-sky-600 bg-sky-50 px-2 py-0.5 rounded uppercase">{item.dept_hours || item.edu_hours || item.mech_hours || item.civil_hours || 0}h</span>
                                            <span className="text-[9px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded uppercase">{item.status}</span>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default UnifiedProductivityReport;
