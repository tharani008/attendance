import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/auth';
import {
    collection, query, where, getDocs, doc, getDoc,
    setDoc, addDoc, orderBy, limit, Timestamp
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
    format, startOfMonth, endOfMonth, subMonths, isSameMonth
} from 'date-fns';
import {
    Target, Phone, PhoneCall, Users, TrendingUp, IndianRupee,
    CheckCircle, AlertCircle, ChevronDown, ChevronUp, Loader2,
    BarChart2, Plus, Save, RefreshCw, Download, Calendar, Clock
} from 'lucide-react';

/* ─── helpers ─────────────────────────────────────────────── */
const TODAY = format(new Date(), 'yyyy-MM-dd');
const THIS_MONTH = format(new Date(), 'yyyy-MM');

const fieldConfig = [
    { key: 'daily_calls',           label: 'Daily Calls',              icon: Phone,         color: 'sky',    desc: 'Total calls made today' },
    { key: 'connected_calls',       label: 'Connected Calls',          icon: PhoneCall,     color: 'indigo', desc: 'Calls successfully connected' },
    { key: 'prospects',             label: 'Demo Booked',              icon: Users,         color: 'violet', desc: 'Total demos booked today' },
    { key: 'expected_conversions',  label: 'Demo Connected',           icon: TrendingUp,    color: 'emerald',desc: 'Total demos successfully connected today' },
    { key: 'conversion_value',      label: "Today's Talktime (mins)",  icon: Clock,         color: 'rose',   desc: 'Total talk time today in minutes' },
];

const colorMap = {
    sky:     { bg: 'bg-sky-50',     border: 'border-sky-200',     text: 'text-sky-700',     icon: 'text-sky-500',     ring: 'ring-sky-300' },
    indigo:  { bg: 'bg-indigo-50',  border: 'border-indigo-200',  text: 'text-indigo-700',  icon: 'text-indigo-500',  ring: 'ring-indigo-300' },
    violet:  { bg: 'bg-violet-50',  border: 'border-violet-200',  text: 'text-violet-700',  icon: 'text-violet-500',  ring: 'ring-violet-300' },
    emerald: { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', icon: 'text-emerald-500', ring: 'ring-emerald-300' },
    rose:    { bg: 'bg-rose-50',    border: 'border-rose-200',    text: 'text-rose-700',    icon: 'text-rose-500',    ring: 'ring-rose-300' },
};

/* ─── component ───────────────────────────────────────────── */
const SalesReport = ({ employeeId: propEmployeeId, readOnly = false }) => {
    const { user, role, department } = useAuth();
    const employeeId = propEmployeeId || user?.uid;
    const isAuthorized = role === 'superadmin' || role === 'admin' || role === 'manager' || role === 'branch_admin' || 
                         ['Sales and Marketing', 'Sales & Marketing', 'Sales', 'Marketing', 'Sales and Executive Manager', 'Sales & Executive Manager', 'Sales and Executive', 'Sales & Executive', 'Sales and Marketing Manager', 'Sales & Marketing Manager'].includes(department);

    /* state */
    const [employee, setEmployee]           = useState(null);
    const [monthlyTarget, setMonthlyTarget] = useState(null); // Firestore doc
    const [todayReport, setTodayReport]     = useState(null); // Firestore doc
    const [loading, setLoading]             = useState(true);
    const [saving, setSaving]               = useState(false);
    const [saved, setSaved]                 = useState(false);
    const [error, setError]                 = useState('');
    const [showHistory, setShowHistory]     = useState(false);
    const [history, setHistory]             = useState([]);
    const [historyLoading, setHistoryLoading] = useState(false);

    /* form values */
    const [form, setForm] = useState({
        morning: {
            daily_calls: '',
            connected_calls: '',
            prospects: '',
            expected_conversions: '',
            conversion_value: '',
        },
        afternoon: {
            daily_calls: '',
            connected_calls: '',
            prospects: '',
            expected_conversions: '',
            conversion_value: '',
        }
    });

    /* ── fetch employee + current month target + today's report ── */
    useEffect(() => {
        if (!employeeId) return;
        loadAll();
    }, [employeeId]);

    const loadAll = async () => {
        setLoading(true);
        setError('');
        try {
            /* employee */
            const empSnap = await getDoc(doc(db, 'employees', employeeId));
            if (empSnap.exists()) setEmployee({ id: empSnap.id, ...empSnap.data() });

            /* monthly target doc id: `<empId>_<yyyy-MM>` */
            const targetId = `${employeeId}_${THIS_MONTH}`;
            const targetSnap = await getDoc(doc(db, 'sales_targets', targetId));

            if (targetSnap.exists()) {
                setMonthlyTarget({ id: targetSnap.id, ...targetSnap.data() });
            } else {
                /* Check previous month for rollover */
                const prevMonth = format(subMonths(new Date(), 1), 'yyyy-MM');
                const prevTargetId = `${employeeId}_${prevMonth}`;
                const prevSnap = await getDoc(doc(db, 'sales_targets', prevTargetId));

                let rollover = 0;
                if (prevSnap.exists()) {
                    const pd = prevSnap.data();
                    const remaining = (pd.target_amount || 0) - (pd.achieved_amount || 0);
                    if (remaining > 0) rollover = remaining;
                }

                /* create this month's target doc with rollover */
                const newTarget = {
                    employee_id: employeeId,
                    month: THIS_MONTH,
                    target_amount: rollover, // admin will update with actual target; starts with rollover
                    rollover_amount: rollover,
                    achieved_amount: 0,
                    created_at: new Date().toISOString(),
                };
                await setDoc(doc(db, 'sales_targets', targetId), newTarget);
                setMonthlyTarget({ id: targetId, ...newTarget });
            }

            /* today's report doc id: `<empId>_<yyyy-MM-dd>` */
            const reportId = `${employeeId}_${TODAY}`;
            const reportSnap = await getDoc(doc(db, 'sales_daily_reports', reportId));
            if (reportSnap.exists()) {
                const rd = reportSnap.data();
                setTodayReport({ id: reportSnap.id, ...rd });
                setForm({
                    morning: rd.morning || {
                        daily_calls:          rd.daily_calls          ?? '',
                        connected_calls:      rd.connected_calls      ?? '',
                        prospects:            rd.prospects            ?? '',
                        expected_conversions: rd.expected_conversions ?? '',
                        conversion_value:     rd.conversion_value     ?? '',
                    },
                    afternoon: rd.afternoon || {
                        daily_calls: '',
                        connected_calls: '',
                        prospects: '',
                        expected_conversions: '',
                        conversion_value: '',
                    }
                });
            } else {
                setForm({
                    morning: { daily_calls: '', connected_calls: '', prospects: '', expected_conversions: '', conversion_value: '' },
                    afternoon: { daily_calls: '', connected_calls: '', prospects: '', expected_conversions: '', conversion_value: '' },
                });
            }
        } catch (e) {
            console.error('[SalesReport] load error:', e);
            setError('Failed to load sales data. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    /* ── submit handler ── */
    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setSaved(false);
        setError('');
        try {
            const reportId = `${employeeId}_${TODAY}`;
            const m = form.morning;
            const a = form.afternoon;
            
            const mCalls = parseInt(m.daily_calls) || 0;
            const mConnected = parseInt(m.connected_calls) || 0;
            const mProspects = parseInt(m.prospects) || 0;
            const mExpected = parseInt(m.expected_conversions) || 0;
            const mVal = parseFloat(m.conversion_value) || 0;

            const aCalls = parseInt(a.daily_calls) || 0;
            const aConnected = parseInt(a.connected_calls) || 0;
            const aProspects = parseInt(a.prospects) || 0;
            const aExpected = parseInt(a.expected_conversions) || 0;
            const aVal = parseFloat(a.conversion_value) || 0;

            const totalCalls = mCalls + aCalls;
            const totalConnected = mConnected + aConnected;
            const totalProspects = mProspects + aProspects;
            const totalExpected = mExpected + aExpected;
            const totalVal = mVal + aVal;

            /* upsert daily report */
            const reportData = {
                employee_id:          employeeId,
                date:                 TODAY,
                month:                THIS_MONTH,
                morning: {
                    daily_calls: mCalls,
                    connected_calls: mConnected,
                    prospects: mProspects,
                    expected_conversions: mExpected,
                    conversion_value: mVal
                },
                afternoon: {
                    daily_calls: aCalls,
                    connected_calls: aConnected,
                    prospects: aProspects,
                    expected_conversions: aExpected,
                    conversion_value: aVal
                },
                daily_calls:          totalCalls,
                connected_calls:      totalConnected,
                prospects:            totalProspects,
                expected_conversions: totalExpected,
                conversion_value:     totalVal,
                updated_at:           new Date().toISOString(),
                submitted_by:         user?.uid,
                status:               'Pending',
            };
            await setDoc(doc(db, 'sales_daily_reports', reportId), reportData, { merge: true });

            setSaved(true);
            await loadAll();
            setTimeout(() => setSaved(false), 3000);
        } catch (e) {
            console.error('[SalesReport] save error:', e);
            setError('Failed to save report. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    /* ── fetch history ── */
    const loadHistory = async () => {
        setHistoryLoading(true);
        try {
            const snap = await getDocs(
                query(collection(db, 'sales_daily_reports'),
                    where('employee_id', '==', employeeId),
                    where('month', '==', THIS_MONTH),
                    orderBy('date', 'desc'),
                    limit(15))
            );
            setHistory(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (e) {
            console.error('[SalesReport] history error:', e);
        } finally {
            setHistoryLoading(true);
        }
    };

    const handleDownloadApproved = () => {
        const approved = history.filter(r => r.status === 'Approved');
        if (approved.length === 0) {
            alert('No approved reports available for download yet.');
            return;
        }

        let csv = 'Date,Calls,Connected,Demo Booked,Demo Connected,Talktime (mins)\n';
        approved.sort((a,b) => a.date.localeCompare(b.date)).forEach(r => {
            csv += `"${r.date}",${r.daily_calls || 0},${r.connected_calls || 0},${r.prospects || 0},${r.expected_conversions || 0},${r.conversion_value || 0}\n`;
        });

        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `My_Approved_Sales_Report_${THIS_MONTH}.csv`;
        link.click();
    };

    const handleAddCalendarReminder = () => {
        const title = encodeURIComponent('Daily Sales Reporting');
        const details = encodeURIComponent('Submit my daily sales and marketing report.');
        // Daily at 5 PM
        const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&dates=20240101T170000/20240101T173000&recur=RRULE:FREQ=DAILY;BYDAY=MO,TU,WE,TH,FR,SA`;
        window.open(url, '_blank');
    };

    /* ── derived values ── */
    const targetAmount   = monthlyTarget?.target_amount   || 0;
    const rolloverAmount = monthlyTarget?.rollover_amount || 0;
    const achievedAmount = monthlyTarget?.achieved_amount || 0;
    const remaining      = Math.max(0, targetAmount - achievedAmount);
    const pct            = targetAmount > 0 ? Math.min(100, (achievedAmount / targetAmount) * 100) : 0;

    /* ── loading state ── */
    if (loading) return (
        <div className="flex items-center justify-center py-16">
            <Loader2 className="animate-spin text-violet-500" size={32} />
        </div>
    );

    if (!isAuthorized) return (
        <div className="p-8 bg-red-50 border border-red-100 rounded-2xl text-center">
            <AlertCircle className="mx-auto text-red-500 mb-2" size={32} />
            <h3 className="text-lg font-bold text-red-800">Access Restricted</h3>
            <p className="text-red-600">This report is only accessible to Sales, Marketing, and Administrative staff.</p>
        </div>
    );

    return (
        <div className="space-y-6">
            {/* ─── header ─── */}
            <div className="flex items-center gap-3">
                <div className="p-2.5 bg-gradient-to-br from-violet-600 to-indigo-600 rounded-xl shadow-lg shadow-violet-200">
                    <BarChart2 size={22} className="text-white" />
                </div>
                <div>
                    <h2 className="text-xl font-black text-slate-900 tracking-tight">Sales & Marketing Report</h2>
                    <p className="text-sm text-slate-500 font-medium">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
                </div>
                <div className="flex-1" />
                <div className="flex gap-2">
                    <button
                        onClick={handleAddCalendarReminder}
                        className="flex items-center gap-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 px-3 py-2 rounded-xl transition-all shadow-sm"
                    >
                        <Calendar size={14} className="text-violet-500" /> Remind Me
                    </button>
                    <button
                        onClick={handleDownloadApproved}
                        className="flex items-center gap-2 text-xs font-bold text-white bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 px-3 py-2 rounded-xl transition-all shadow-md shadow-violet-200"
                    >
                        <Download size={14} /> Download Approved
                    </button>
                </div>
            </div>

            {/* ─── monthly target progress ─── */}
            <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6 rounded-2xl shadow-xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-48 h-48 bg-violet-500/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
                <div className="absolute bottom-0 left-0 w-32 h-32 bg-sky-500/10 rounded-full translate-y-1/2 -translate-x-1/2 blur-2xl" />

                <div className="relative z-10">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest mb-1">Monthly Target — {format(new Date(), 'MMMM yyyy')}</p>
                            <p className="text-3xl font-black text-white">{targetAmount.toLocaleString('en-IN')} mins</p>
                            {rolloverAmount > 0 && (
                                <p className="text-xs text-amber-400 font-semibold mt-1 flex items-center gap-1">
                                    <RefreshCw size={11} />
                                    Includes {rolloverAmount.toLocaleString('en-IN')} mins rolled over from last month
                                </p>
                            )}
                        </div>
                        <div className="text-right">
                            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest mb-1">Achieved</p>
                            <p className="text-3xl font-black text-emerald-400">{achievedAmount.toLocaleString('en-IN')} mins</p>
                        </div>
                    </div>

                    {/* progress bar */}
                    <div className="h-3 bg-white/10 rounded-full overflow-hidden mb-3">
                        <div
                            className="h-full bg-gradient-to-r from-violet-500 to-emerald-400 rounded-full transition-all duration-700"
                            style={{ width: `${pct}%` }}
                        />
                    </div>

                    <div className="flex justify-between items-center">
                        <p className="text-sm font-bold text-white/60">{pct.toFixed(1)}% achieved</p>
                        <div className="text-right">
                            <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">Remaining Balance</p>
                            <p className={`text-lg font-black ${remaining === 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {remaining.toLocaleString('en-IN')} mins
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            {/* ─── daily report form ─── */}
            {!readOnly && (
                <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                    <div className="p-5 border-b border-slate-100 bg-gradient-to-r from-violet-50 to-indigo-50 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <Plus size={18} className="text-violet-600" />
                            <h3 className="font-bold text-slate-800">
                                {todayReport ? "Update Today's Report" : "Submit Today's Report"}
                            </h3>
                        </div>
                        {todayReport && (
                            <span className="text-[10px] bg-violet-100 text-violet-700 font-bold px-2 py-1 rounded-full uppercase tracking-wide">
                                Last saved {format(new Date(todayReport.updated_at), 'hh:mm a')}
                            </span>
                        )}
                    </div>

                    <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-6 bg-slate-50/50">
                        {/* ─── Morning Session ─── */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-violet-600 font-bold">
                                <Clock size={16} />
                                <h4 className="text-sm font-black text-slate-800">Morning Session (9:00 AM - 1:30 PM)</h4>
                            </div>
                            <div className="space-y-4">
                                {fieldConfig.map(({ key, label, icon: Icon, color, desc }) => {
                                    const c = colorMap[color];
                                    return (
                                        <div key={`m_${key}`} className="p-3 rounded-xl border border-slate-100 bg-slate-50/30">
                                            <label className="flex items-center gap-2 mb-1">
                                                <Icon size={13} className={c.icon} />
                                                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">{label}</span>
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={form.morning[key]}
                                                onChange={e => setForm(prev => ({
                                                    ...prev,
                                                    morning: { ...prev.morning, [key]: e.target.value }
                                                }))}
                                                placeholder="0"
                                                className={`w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 font-bold text-sm focus:outline-none focus:ring-2 ${c.ring} transition-all`}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* ─── Afternoon Session ─── */}
                        <div className="bg-white p-5 rounded-2xl border border-slate-100 shadow-sm space-y-4">
                            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-indigo-600 font-bold">
                                <Clock size={16} />
                                <h4 className="text-sm font-black text-slate-800">Afternoon Session (1:30 PM - 6:00 PM)</h4>
                            </div>
                            <div className="space-y-4">
                                {fieldConfig.map(({ key, label, icon: Icon, color, desc }) => {
                                    const c = colorMap[color];
                                    return (
                                        <div key={`a_${key}`} className="p-3 rounded-xl border border-slate-100 bg-slate-50/30">
                                            <label className="flex items-center gap-2 mb-1">
                                                <Icon size={13} className={c.icon} />
                                                <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">{label}</span>
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                value={form.afternoon[key]}
                                                onChange={e => setForm(prev => ({
                                                    ...prev,
                                                    afternoon: { ...prev.afternoon, [key]: e.target.value }
                                                }))}
                                                placeholder="0"
                                                className={`w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-800 font-bold text-sm focus:outline-none focus:ring-2 ${c.ring} transition-all`}
                                            />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Aggregated Totals Bar */}
                    <div className="mx-6 my-4 p-4 bg-gradient-to-r from-violet-50 to-indigo-50 rounded-2xl border border-violet-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div>
                            <h4 className="text-xs font-bold text-violet-800 uppercase tracking-wider">Today's Aggregated Totals</h4>
                            <p className="text-[10px] text-violet-500">Auto-calculated sum of Morning + Afternoon sessions</p>
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 flex-1 md:max-w-xl">
                            {[
                                { label: 'Calls', val: (parseInt(form.morning.daily_calls) || 0) + (parseInt(form.afternoon.daily_calls) || 0), color: 'text-sky-600' },
                                { label: 'Connected', val: (parseInt(form.morning.connected_calls) || 0) + (parseInt(form.afternoon.connected_calls) || 0), color: 'text-indigo-600' },
                                { label: 'Demos Booked', val: (parseInt(form.morning.prospects) || 0) + (parseInt(form.afternoon.prospects) || 0), color: 'text-violet-600' },
                                { label: 'Demos Conn.', val: (parseInt(form.morning.expected_conversions) || 0) + (parseInt(form.afternoon.expected_conversions) || 0), color: 'text-emerald-600' },
                                { label: 'Talktime', val: `${(parseFloat(form.morning.conversion_value) || 0) + (parseFloat(form.afternoon.conversion_value) || 0)} mins`, color: 'text-rose-600' },
                            ].map(({ label, val, color }) => (
                                <div key={label} className="bg-white p-2.5 rounded-xl border border-violet-100/50 text-center shadow-sm">
                                    <p className="text-[8px] font-bold uppercase text-slate-400">{label}</p>
                                    <p className={`text-sm font-black ${color} mt-0.5`}>{val}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* errors / success */}
                    {error && (
                        <div className="mx-5 mb-4 flex items-center gap-2 p-3 bg-red-50 border border-red-100 rounded-xl text-red-700 text-sm font-medium">
                            <AlertCircle size={16} /> {error}
                        </div>
                    )}
                    {saved && (
                        <div className="mx-5 mb-4 flex items-center gap-2 p-3 bg-emerald-50 border border-emerald-100 rounded-xl text-emerald-700 text-sm font-medium">
                            <CheckCircle size={16} /> Report saved successfully!
                        </div>
                    )}

                    <div className="px-5 pb-5 flex justify-end">
                        <button
                            type="submit"
                            disabled={saving}
                            className="flex items-center gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white px-6 py-2.5 rounded-xl font-bold shadow-lg shadow-violet-200 transition-all disabled:opacity-60"
                        >
                            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                            {saving ? 'Saving...' : (todayReport ? 'Update Report' : 'Submit Report')}
                        </button>
                    </div>
                </form>
            )}

            {/* ─── this month history ─── */}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                <button
                    onClick={() => { setShowHistory(h => !h); if (!showHistory) loadHistory(); }}
                    className="w-full p-5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between hover:bg-slate-50 transition-colors"
                >
                    <h3 className="font-bold text-slate-800 flex items-center gap-2">
                        <BarChart2 size={18} className="text-indigo-500" />
                        This Month's Activity Log
                    </h3>
                    {showHistory ? <ChevronUp size={18} className="text-slate-400" /> : <ChevronDown size={18} className="text-slate-400" />}
                </button>

                {showHistory && (
                    <div className="overflow-x-auto">
                        {historyLoading ? (
                            <div className="flex items-center justify-center py-10">
                                <Loader2 className="animate-spin text-indigo-400" size={24} />
                            </div>
                        ) : history.length === 0 ? (
                            <p className="text-center text-slate-400 py-10 text-sm">No reports submitted this month yet.</p>
                        ) : (
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="bg-slate-50 text-[10px] text-slate-400 uppercase tracking-wider font-bold">
                                        <th className="p-4 border-b border-slate-100">Date</th>
                                        <th className="p-4 border-b border-slate-100">Calls</th>
                                        <th className="p-4 border-b border-slate-100">Connected</th>
                                        <th className="p-4 border-b border-slate-100">Demo Booked</th>
                                        <th className="p-4 border-b border-slate-100">Demo Connected</th>
                                        <th className="p-4 border-b border-slate-100">Talktime (mins)</th>
                                        <th className="p-4 border-b border-slate-100">Status</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-50">
                                    {history.map(r => (
                                        <tr key={r.id} className="hover:bg-slate-50/50 transition-colors">
                                            <td className="p-4 font-bold text-slate-700">{format(new Date(r.date), 'dd MMM')}</td>
                                            <td className="p-4 text-sky-600 font-semibold">{r.daily_calls ?? '-'}</td>
                                            <td className="p-4 text-indigo-600 font-semibold">{r.connected_calls ?? '-'}</td>
                                            <td className="p-4 text-violet-600 font-semibold">{r.prospects ?? '-'}</td>
                                            <td className="p-4 text-emerald-600 font-semibold">{r.expected_conversions ?? '-'}</td>
                                            <td className="p-4 text-rose-600 font-bold">{(r.conversion_value || 0).toLocaleString('en-IN')}</td>
                                            <td className="p-4 font-bold text-xs">{r.status === 'Approved' ? <span className="text-emerald-600">Approved</span> : <span className="text-amber-500 bg-amber-50 px-2 py-1 rounded-full border border-amber-100">Pending</span>}</td>
                                        </tr>
                                    ))}
                                </tbody>
                                <tfoot>
                                    <tr className="bg-slate-50 font-bold text-slate-700 text-sm">
                                        <td className="p-4">Month Total</td>
                                        <td className="p-4 text-sky-700">{history.reduce((s, r) => s + (r.daily_calls || 0), 0)}</td>
                                        <td className="p-4 text-indigo-700">{history.reduce((s, r) => s + (r.connected_calls || 0), 0)}</td>
                                        <td className="p-4 text-violet-700">{history.reduce((s, r) => s + (r.prospects || 0), 0)}</td>
                                        <td className="p-4 text-emerald-700">{history.reduce((s, r) => s + (r.expected_conversions || 0), 0)}</td>
                                        <td className="p-4 text-rose-700">{history.reduce((s, r) => s + (r.conversion_value || 0), 0).toLocaleString('en-IN')} mins</td>
                                        <td className="p-4"></td>
                                    </tr>
                                </tfoot>
                            </table>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default SalesReport;
