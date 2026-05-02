
import React, { useEffect, useState } from 'react';
import { doc, getDoc, setDoc, collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/auth';
import { format } from 'date-fns';
import { 
    Settings, BookOpen, Clock, CheckCircle2, AlertCircle, Loader2, 
    Save, Plus, PenTool, ChevronRight, Layout, Zap, Drill
} from 'lucide-react';
import { cn } from '../lib/utils';

const MechanicalReport = () => {
    const { user } = useAuth();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [saved, setSaved] = useState(false);
    
    const [history, setHistory] = useState([]);
    const [todayReport, setTodayReport] = useState(null);
 
    const [form, setForm] = useState({
        course_name: '',
        total_students: 0,
        attended_students: 0,
        scheduled_classes: 0,
        completed_classes: 0,
        mech_hours: 0,
        lasak_tech_work: '',
        lasak_tech_hours: 0,
        productivity_score: 5,
        task_status: 'In Progress'
    });
 
    const TODAY = format(new Date(), 'yyyy-MM-dd');
    const THIS_MONTH = format(new Date(), 'yyyy-MM');
 
    useEffect(() => {
        if (user?.uid) loadData();
    }, [user]);
 
    const loadData = async () => {
        setLoading(true);
        try {
            const reportId = `${user.uid}_${TODAY}`;
            const docSnap = await getDoc(doc(db, 'mechanical_daily_reports', reportId));
            if (docSnap.exists()) {
                const data = docSnap.data();
                setTodayReport(data);
                setForm({
                    course_name: data.course_name || '',
                    total_students: data.total_students || 0,
                    attended_students: data.attended_students || 0,
                    scheduled_classes: data.scheduled_classes || 0,
                    completed_classes: data.completed_classes || 0,
                    mech_hours: data.mech_hours || 0,
                    lasak_tech_work: data.lasak_tech_work || '',
                    lasak_tech_hours: data.lasak_tech_hours || 0,
                    productivity_score: data.productivity_score || 5,
                    task_status: data.task_status || 'In Progress'
                });
            }
 
            const q = query(
                collection(db, 'mechanical_daily_reports'),
                where('employee_id', '==', user.uid),
                orderBy('date', 'desc'),
                limit(7)
            );
            const histSnap = await getDocs(q);
            setHistory(histSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
            console.error('Mechanical Report Load Error:', e);
            setError('Failed to load report data.');
        } finally {
            setLoading(false);
        }
    };
 
    const handleSave = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const reportId = `${user.uid}_${TODAY}`;
            const reportData = {
                ...form,
                employee_id: user.uid,
                employee_name: user.displayName || user.email,
                date: TODAY,
                month: THIS_MONTH,
                department: 'Mechanical',
                status: 'Pending',
                updated_at: new Date().toISOString()
            };
 
            await setDoc(doc(db, 'mechanical_daily_reports', reportId), reportData, { merge: true });
            setSaved(true);
            setTimeout(() => setSaved(false), 3000);
            loadData();
        } catch (e) {
            setError('Failed to save report.');
        } finally {
            setSaving(false);
        }
    };
 
    if (loading) return (
        <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-orange-500" size={32} />
        </div>
    );
 
    return (
        <div className="max-w-5xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex justify-between items-end bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <Settings className="text-orange-500" size={20} />
                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-orange-600/50">Mechanical Department</span>
                    </div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">Productivity Tracker</h1>
                    <p className="text-slate-500 font-medium">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
                </div>
                {todayReport?.status === 'Approved' && (
                    <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100 font-bold text-xs">
                        <CheckCircle2 size={16} /> APPROVED
                    </div>
                )}
            </div>
 
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <form onSubmit={handleSave} className="lg:col-span-2 space-y-6">
                    <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 space-y-8">
                        
                        {/* MECH SECTION */}
                        <section className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                                <PenTool className="text-indigo-500" size={18} />
                                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Mechanical Department Work</h3>
                            </div>
                            
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Course / Project Name</label>
                                    <input 
                                        type="text" 
                                        value={form.course_name}
                                        onChange={e => setForm({...form, course_name: e.target.value})}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                                        placeholder="e.g. AutoCAD - Batch 1"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Total Students</label>
                                    <input 
                                        type="number" 
                                        value={form.total_students}
                                        onChange={e => setForm({...form, total_students: parseInt(e.target.value) || 0})}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Students Attended Today</label>
                                    <input 
                                        type="number" 
                                        value={form.attended_students}
                                        onChange={e => setForm({...form, attended_students: parseInt(e.target.value) || 0})}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Scheduled Classes</label>
                                    <input 
                                        type="number" 
                                        value={form.scheduled_classes}
                                        onChange={e => setForm({...form, scheduled_classes: parseInt(e.target.value) || 0})}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Completed Classes</label>
                                    <input 
                                        type="number" 
                                        value={form.completed_classes}
                                        onChange={e => setForm({...form, completed_classes: parseInt(e.target.value) || 0})}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-orange-500 outline-none font-medium"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-[10px] font-bold text-indigo-600 uppercase mb-1">Hours Spent on Mech Dept</label>
                                    <input 
                                        type="number" step="0.5"
                                        value={form.mech_hours}
                                        onChange={e => setForm({...form, mech_hours: parseFloat(e.target.value) || 0})}
                                        className="w-full px-4 py-3 bg-indigo-50 border border-indigo-100 rounded-2xl focus:ring-2 focus:ring-indigo-500 outline-none font-bold text-indigo-900"
                                    />
                                </div>
                            </div>
                        </section>
 
                        {/* LASAK TECH SECTION */}
                        <section className="space-y-4">
                            <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                                <Zap className="text-amber-500" size={18} />
                                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Lasak Tech Work</h3>
                            </div>
                            
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">What work did you do for Lasak Tech?</label>
                                    <textarea 
                                        value={form.lasak_tech_work}
                                        onChange={e => setForm({...form, lasak_tech_work: e.target.value})}
                                        rows={3}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none font-medium resize-none"
                                        placeholder="Describe any technical tasks, design work, or other Lasak Tech support..."
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-amber-600 uppercase mb-1">Hours Spent on Lasak Tech</label>
                                    <input 
                                        type="number" step="0.5"
                                        value={form.lasak_tech_hours}
                                        onChange={e => setForm({...form, lasak_tech_hours: parseFloat(e.target.value) || 0})}
                                        className="w-full px-4 py-3 bg-amber-50 border border-amber-100 rounded-2xl focus:ring-2 focus:ring-amber-500 outline-none font-bold text-amber-900"
                                    />
                                </div>
                            </div>
                        </section>
 
                        <section className="pt-4 border-t border-slate-100">
                            <div className="flex items-center justify-between mb-4">
                                <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Productivity Score</span>
                                <span className="text-xl font-black text-orange-600">{form.productivity_score}/10</span>
                            </div>
                            <input 
                                type="range" min="1" max="10"
                                value={form.productivity_score}
                                onChange={e => setForm({...form, productivity_score: parseInt(e.target.value)})}
                                className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-orange-600"
                            />
                        </section>
 
                        <button 
                            disabled={saving || todayReport?.status === 'Approved'}
                            className="w-full py-4 bg-gradient-to-r from-orange-600 to-rose-700 text-white rounded-2xl font-bold shadow-lg shadow-orange-100 hover:shadow-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                            {todayReport ? 'Update Today\'s Report' : 'Submit Today\'s Report'}
                        </button>
 
                        {saved && (
                            <p className="text-center text-emerald-600 font-bold animate-bounce mt-4">
                                Saved Successfully!
                            </p>
                        )}
                    </div>
                </form>
 
                {/* Sidebar Stats */}
                <div className="space-y-6">
                    <div className="bg-slate-900 p-6 rounded-3xl shadow-xl text-white relative overflow-hidden">
                        <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl" />
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Productivity Summary</h3>
                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <span className="text-slate-400 text-sm">Mech Hours</span>
                                <span className="text-lg font-black text-indigo-400">{form.mech_hours}h</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-slate-400 text-sm">Tech Hours</span>
                                <span className="text-lg font-black text-amber-400">{form.lasak_tech_hours}h</span>
                            </div>
                            <div className="flex justify-between items-center pt-4 border-t border-white/10">
                                <span className="text-slate-400 text-sm">Total Hours</span>
                                <span className="text-xl font-black text-orange-400">{form.mech_hours + form.lasak_tech_hours}h</span>
                            </div>
                        </div>
                    </div>
 
                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest mb-4">Recent Submissions</h3>
                        <div className="space-y-3">
                            {history.map(item => (
                                <div key={item.id} className="p-3 bg-slate-50 rounded-xl flex items-center justify-between group hover:bg-orange-50 transition-colors">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">{item.date}</p>
                                        <p className="text-xs font-bold text-slate-700 truncate max-w-[120px]">{item.course_name || 'N/A'}</p>
                                    </div>
                                    <div className={cn(
                                        "px-2 py-1 rounded-md text-[8px] font-black uppercase",
                                        item.status === 'Approved' ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                                    )}>
                                        {item.status}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default MechanicalReport;
