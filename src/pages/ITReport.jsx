
import React, { useEffect, useState } from 'react';
import { doc, getDoc, setDoc, collection, query, where, getDocs, orderBy, limit } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/auth';
import { format } from 'date-fns';
import { 
    Code, BookOpen, Clock, CheckCircle2, AlertCircle, Loader2, 
    Save, Plus, BarChart3, ChevronRight, Layout, Zap, Database
} from 'lucide-react';
import { cn } from '../lib/utils';

const ITReport = () => {
    const { user, department } = useAuth();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [saved, setSaved] = useState(false);
    
    const [history, setHistory] = useState([]);
    const [todayReport, setTodayReport] = useState(null);

    const [form, setForm] = useState({
        course_name: '',
        scheduled_classes: 0,
        completed_classes: 0,
        tech_stack: '',
        teaching_hours: 0,
        dev_hours: 0,
        productivity_score: 5,
        task_status: 'In Progress',
        output_details: ''
    });

    const TODAY = format(new Date(), 'yyyy-MM-dd');
    const THIS_MONTH = format(new Date(), 'yyyy-MM');

    useEffect(() => {
        if (user?.uid) loadData();
    }, [user]);

    const loadData = async () => {
        setLoading(true);
        try {
            // Load today's report
            const reportId = `${user.uid}_${TODAY}`;
            const docSnap = await getDoc(doc(db, 'it_daily_reports', reportId));
            if (docSnap.exists()) {
                const data = docSnap.data();
                setTodayReport(data);
                setForm({
                    course_name: data.course_name || '',
                    scheduled_classes: data.scheduled_classes || 0,
                    completed_classes: data.completed_classes || 0,
                    tech_stack: data.tech_stack || '',
                    teaching_hours: data.teaching_hours || 0,
                    dev_hours: data.dev_hours || 0,
                    productivity_score: data.productivity_score || 5,
                    task_status: data.task_status || 'In Progress',
                    output_details: data.output_details || ''
                });
            }

            // Load history
            const q = query(
                collection(db, 'it_daily_reports'),
                where('employee_id', '==', user.uid),
                orderBy('date', 'desc'),
                limit(7)
            );
            const histSnap = await getDocs(q);
            setHistory(histSnap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
            console.error('IT Report Load Error:', e);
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
                department: 'IT',
                status: 'Pending',
                updated_at: new Date().toISOString()
            };

            await setDoc(doc(db, 'it_daily_reports', reportId), reportData, { merge: true });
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
            <Loader2 className="animate-spin text-sky-500" size={32} />
        </div>
    );

    return (
        <div className="max-w-5xl mx-auto space-y-6">
            {/* Header */}
            <div className="flex justify-between items-end bg-white p-8 rounded-3xl shadow-sm border border-slate-100">
                <div>
                    <div className="flex items-center gap-2 mb-2">
                        <Code className="text-sky-500" size={20} />
                        <span className="text-[10px] font-black uppercase tracking-[0.2em] text-sky-600/50">IT Department</span>
                    </div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight">Daily Productivity Report</h1>
                    <p className="text-slate-500 font-medium">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
                </div>
                {todayReport?.status === 'Approved' && (
                    <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-100 font-bold text-xs">
                        <CheckCircle2 size={16} /> APPROVED BY MANAGER
                    </div>
                )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Form Section */}
                <form onSubmit={handleSave} className="lg:col-span-2 space-y-6">
                    <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 space-y-8">
                        
                        {/* Course & Class Tracking */}
                        <section>
                            <div className="flex items-center gap-2 mb-4">
                                <BookOpen className="text-violet-500" size={18} />
                                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Workload Tracking</h3>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="md:col-span-2">
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 ml-1">Specific Course Name</label>
                                    <input 
                                        type="text" 
                                        value={form.course_name}
                                        onChange={e => setForm({...form, course_name: e.target.value})}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-sky-500 outline-none font-medium transition-all"
                                        placeholder="e.g. Full Stack Development, Java Selenium..."
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 ml-1">Scheduled Classes</label>
                                    <input 
                                        type="number" 
                                        value={form.scheduled_classes}
                                        onChange={e => setForm({...form, scheduled_classes: parseInt(e.target.value) || 0})}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-sky-500 outline-none font-medium"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 ml-1">Completed Classes</label>
                                    <input 
                                        type="number" 
                                        value={form.completed_classes}
                                        onChange={e => setForm({...form, completed_classes: parseInt(e.target.value) || 0})}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-sky-500 outline-none font-medium"
                                    />
                                </div>
                            </div>
                        </section>

                        {/* Tech Stack & Status */}
                        <section>
                            <div className="flex items-center gap-2 mb-4">
                                <Zap className="text-amber-500" size={18} />
                                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider">Technical Context</h3>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 ml-1">Tech Stack Used</label>
                                    <input 
                                        type="text" 
                                        value={form.tech_stack}
                                        onChange={e => setForm({...form, tech_stack: e.target.value})}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-sky-500 outline-none font-medium"
                                        placeholder="e.g. React, Node.js, Maven"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 ml-1">Task Status</label>
                                    <select 
                                        value={form.task_status}
                                        onChange={e => setForm({...form, task_status: e.target.value})}
                                        className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-sky-500 outline-none font-bold text-slate-700"
                                    >
                                        <option value="In Progress">In Progress</option>
                                        <option value="Completed">Completed</option>
                                        <option value="Blocked">Blocked</option>
                                    </select>
                                </div>
                            </div>
                        </section>

                        {/* Time & Productivity */}
                        <section className="bg-sky-50/50 p-6 rounded-3xl border border-sky-100">
                            <div className="flex items-center gap-2 mb-4">
                                <Clock className="text-sky-500" size={18} />
                                <h3 className="text-sm font-bold text-sky-900 uppercase tracking-wider">Metrics & Hours</h3>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <label className="block text-[10px] font-bold text-sky-600 uppercase mb-1 ml-1">Teaching Hours</label>
                                    <input 
                                        type="number" step="0.5"
                                        value={form.teaching_hours}
                                        onChange={e => setForm({...form, teaching_hours: parseFloat(e.target.value) || 0})}
                                        className="w-full px-4 py-3 bg-white border border-sky-100 rounded-2xl focus:ring-2 focus:ring-sky-500 outline-none font-medium"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-sky-600 uppercase mb-1 ml-1">Technical/Dev Hours</label>
                                    <input 
                                        type="number" step="0.5"
                                        value={form.dev_hours}
                                        onChange={e => setForm({...form, dev_hours: parseFloat(e.target.value) || 0})}
                                        className="w-full px-4 py-3 bg-white border border-sky-100 rounded-2xl focus:ring-2 focus:ring-sky-500 outline-none font-medium"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[10px] font-bold text-sky-600 uppercase mb-1 ml-1">Productivity Score (1-10)</label>
                                    <input 
                                        type="range" min="1" max="10"
                                        value={form.productivity_score}
                                        onChange={e => setForm({...form, productivity_score: parseInt(e.target.value)})}
                                        className="w-full h-2 bg-sky-200 rounded-lg appearance-none cursor-pointer mt-4"
                                    />
                                    <div className="text-center mt-1 text-lg font-black text-sky-600">{form.productivity_score}</div>
                                </div>
                            </div>
                        </section>

                        <section>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1 ml-1">Daily Output & Task Details</label>
                            <textarea 
                                value={form.output_details}
                                onChange={e => setForm({...form, output_details: e.target.value})}
                                rows={4}
                                className="w-full px-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-2 focus:ring-sky-500 outline-none font-medium resize-none"
                                placeholder="Describe what you accomplished today..."
                            />
                        </section>

                        <button 
                            disabled={saving || todayReport?.status === 'Approved'}
                            className="w-full py-4 bg-gradient-to-r from-sky-600 to-blue-700 text-white rounded-2xl font-bold shadow-lg shadow-sky-100 hover:shadow-xl transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                            {saving ? <Loader2 className="animate-spin" size={20} /> : <Save size={20} />}
                            {todayReport ? 'Update Daily Report' : 'Submit Daily Report'}
                        </button>

                        {saved && (
                            <p className="text-center text-emerald-600 font-bold animate-bounce mt-4">
                                Report Saved Successfully!
                            </p>
                        )}
                    </div>
                </form>

                {/* Sidebar Stats */}
                <div className="space-y-6">
                    <div className="bg-gradient-to-br from-slate-900 to-slate-800 p-6 rounded-3xl shadow-xl text-white">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Quick Stats (This Week)</h3>
                        <div className="space-y-4">
                            <div className="flex justify-between items-center">
                                <span className="text-slate-400 text-sm">Total Classes</span>
                                <span className="text-lg font-black">{history.reduce((s, r) => s + (r.completed_classes || 0), 0)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-slate-400 text-sm">Dev Hours</span>
                                <span className="text-lg font-black text-sky-400">{history.reduce((s, r) => s + (r.dev_hours || 0), 0)}h</span>
                            </div>
                            <div className="flex justify-between items-center border-t border-white/10 pt-4 mt-2">
                                <span className="text-slate-400 text-sm">Avg Productivity</span>
                                <span className="text-xl font-black text-emerald-400">
                                    {(history.reduce((s, r) => s + (r.productivity_score || 0), 0) / (history.length || 1)).toFixed(1)}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-widest mb-4">Recent Activity</h3>
                        <div className="space-y-3">
                            {history.map(item => (
                                <div key={item.id} className="p-3 bg-slate-50 rounded-xl flex items-center justify-between group hover:bg-sky-50 transition-colors">
                                    <div>
                                        <p className="text-[10px] font-bold text-slate-400 uppercase">{item.date}</p>
                                        <p className="text-xs font-bold text-slate-700 truncate max-w-[120px]">{item.course_name}</p>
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

export default ITReport;
