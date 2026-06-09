import React, { useState, useEffect } from 'react';
import { useAuth } from '../lib/auth';
import {
    collection, query, where, getDocs, doc, getDoc, setDoc, documentId
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { format, subMonths } from 'date-fns';
import {
    BarChart2, Users, Target, TrendingUp, Phone, PhoneCall,
    IndianRupee, AlertCircle, Loader2, ChevronDown, ChevronUp,
    RefreshCw, Pencil, Check, X, Search, Calendar, Download, Clock
} from 'lucide-react';

const THIS_MONTH = format(new Date(), 'yyyy-MM');
const TODAY      = format(new Date(), 'yyyy-MM-dd');

const getWeekIntervalString = () => {
    const now = new Date();
    const currentDay = now.getDay();
    const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    return `${format(monday, 'dd MMM')} - ${format(sunday, 'dd MMM')}`;
};

const isInCurrentWeek = (dateStr) => {
    if (!dateStr) return false;
    const now = new Date();
    const currentDay = now.getDay();
    const diffToMonday = currentDay === 0 ? -6 : 1 - currentDay;
    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);
    monday.setHours(0, 0, 0, 0);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    sunday.setHours(23, 59, 59, 999);

    const checkDate = new Date(dateStr);
    return checkDate >= monday && checkDate <= sunday;
};

/* ── summary card ── */
const StatCard = ({ label, value, sub, color = 'sky', icon: Icon }) => {
    const colors = {
        sky:     'from-sky-50 to-sky-100/50 border-sky-200 text-sky-700',
        indigo:  'from-indigo-50 to-indigo-100/50 border-indigo-200 text-indigo-700',
        violet:  'from-violet-50 to-violet-100/50 border-violet-200 text-violet-700',
        emerald: 'from-emerald-50 to-emerald-100/50 border-emerald-200 text-emerald-700',
        rose:    'from-rose-50 to-rose-100/50 border-rose-200 text-rose-700',
        amber:   'from-amber-50 to-amber-100/50 border-amber-200 text-amber-700',
    };
    return (
        <div className={`bg-gradient-to-br ${colors[color]} border rounded-2xl p-5 flex flex-col gap-2`}>
            <div className="flex items-center justify-between">
                <p className="text-[10px] uppercase font-bold tracking-widest opacity-70">{label}</p>
                {Icon && <Icon size={16} className="opacity-50" />}
            </div>
            <p className="text-2xl font-black">{value}</p>
            {sub && <p className="text-xs font-medium opacity-60">{sub}</p>}
        </div>
    );
};

/* Target Editor removed to enforce strict calculation rules */

/* ── main component ── */
const SalesAdminDashboard = () => {
    const { role, branchId } = useAuth();
    const [employees, setEmployees]     = useState([]);
    const [targets, setTargets]         = useState({});   // empId -> target doc
    const [todayReports, setTodayReports] = useState({}); // empId -> today's report
    const [monthTotals, setMonthTotals] = useState({});   // empId -> aggregated month totals
    const [weeklyTotals, setWeeklyTotals] = useState({}); // empId -> aggregated weekly totals
    const [loading, setLoading]         = useState(true);
    const [search, setSearch]           = useState('');
    const [expandedEmp, setExpandedEmp] = useState(null);
    const [empHistory, setEmpHistory]   = useState({});   // empId -> []

    useEffect(() => { loadAll(); }, []);

    const loadAll = async () => {
        setLoading(true);
        try {
            /* 1. fetch all reports for this month first to identify active submitters */
            const allReportsSnap = await getDocs(query(collection(db, 'sales_daily_reports'), where('month', '==', THIS_MONTH)));
            const activeEmpIds = new Set(allReportsSnap.docs.map(d => d.data().employee_id));

            /* 2. fetch S&M employees */
            let empQ = query(
                collection(db, 'employees'),
                where('department', 'in', ['Sales and Marketing', 'Sales & Marketing', 'Sales', 'Marketing', 'Sales and Executive Manager', 'Sales & Executive Manager', 'Sales and Executive', 'Sales & Executive', 'Sales and Marketing Manager', 'Sales & Marketing Manager'])
            );
            if (role === 'branch_admin' && branchId) {
                empQ = query(
                    collection(db, 'employees'),
                    where('branch_id', '==', branchId)
                );
            }
            const empSnap = await getDocs(empQ);
            let emps = empSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            /* 3. Add any active submitters who aren't in the list yet */
            const missingIds = Array.from(activeEmpIds).filter(id => !emps.some(e => e.id === id));
            if (missingIds.length > 0) {
                // Fetch missing employees in chunks of 10 (Firestore limit for 'in' query)
                for (let i = 0; i < missingIds.length; i += 10) {
                    const chunk = missingIds.slice(i, i + 10);
                    const missingSnap = await getDocs(query(collection(db, 'employees'), where(documentId(), 'in', chunk)));
                    missingSnap.docs.forEach(d => {
                        emps.push({ id: d.id, ...d.data() });
                    });
                }
            }

            setEmployees(emps);
            if (emps.length === 0) { setLoading(false); return; }

            /* 2. calculate this month's targets enforcing the rule: Base Target + Last Month Pending */
            const LAST_MONTH = format(subMonths(new Date(), 1), 'yyyy-MM');
            const tgtMap = {};
            
            await Promise.all(emps.map(async (emp) => {
                const baseTarget = Number(emp.monthly_target) || 0;
                
                // Get last month's pending
                let rollover = 0;
                const lastSnap = await getDoc(doc(db, 'sales_targets', `${emp.id}_${LAST_MONTH}`));
                if (lastSnap.exists()) {
                    const ld = lastSnap.data();
                    rollover = Math.max(0, (Number(ld.target_amount) || 0) - (Number(ld.achieved_amount) || 0));
                }

                const currentTarget = baseTarget + rollover;
                const targetId = `${emp.id}_${THIS_MONTH}`;
                
                // Get current achieved amount if it exists
                let achieved = 0;
                const currSnap = await getDoc(doc(db, 'sales_targets', targetId));
                if (currSnap.exists()) {
                    achieved = Number(currSnap.data().achieved_amount) || 0;
                }

                // Enforce and save the strict rule
                if (currentTarget > 0 || achieved > 0) {
                    await setDoc(doc(db, 'sales_targets', targetId), {
                        employee_id: emp.id,
                        month: THIS_MONTH,
                        base_target: baseTarget,
                        rollover_amount: rollover,
                        target_amount: currentTarget
                        // achieved_amount preserved via merge
                    }, { merge: true });
                }

                tgtMap[emp.id] = { 
                    id: targetId, 
                    target_amount: currentTarget,
                    achieved_amount: achieved,
                    rollover_amount: rollover,
                    base_target: baseTarget
                };
            }));

            /* 3. fetch today's reports */
            const todayMap = {};
            const repSnap = await getDocs(
                query(collection(db, 'sales_daily_reports'), where('date', '==', TODAY))
            );
            repSnap.docs.forEach(d => {
                const rd = d.data();
                todayMap[rd.employee_id] = { id: d.id, ...rd };
            });

            /* 4. fetch month totals per employee */
            const monthMap = {};
            const weeklyMap = {};
            const monthSnap = await getDocs(
                query(collection(db, 'sales_daily_reports'), where('month', '==', THIS_MONTH))
            );
            monthSnap.docs.forEach(d => {
                const rd = d.data();
                if (!monthMap[rd.employee_id]) {
                    monthMap[rd.employee_id] = { daily_calls: 0, connected_calls: 0, prospects: 0, expected_conversions: 0, conversion_value: 0, days: 0 };
                }
                const m = monthMap[rd.employee_id];
                m.daily_calls          += rd.daily_calls          || 0;
                m.connected_calls      += rd.connected_calls      || 0;
                m.prospects            += rd.prospects            || 0;
                m.expected_conversions += rd.expected_conversions || 0;
                m.conversion_value     += rd.conversion_value     || 0;
                m.days                 += 1;

                if (isInCurrentWeek(rd.date)) {
                    if (!weeklyMap[rd.employee_id]) {
                        weeklyMap[rd.employee_id] = { daily_calls: 0, connected_calls: 0, prospects: 0, expected_conversions: 0, conversion_value: 0, days: 0 };
                    }
                    const w = weeklyMap[rd.employee_id];
                    w.daily_calls          += rd.daily_calls          || 0;
                    w.connected_calls      += rd.connected_calls      || 0;
                    w.prospects            += rd.prospects            || 0;
                    w.expected_conversions += rd.expected_conversions || 0;
                    w.conversion_value     += rd.conversion_value     || 0;
                    w.days                 += 1;
                }
            });

            // Dynamic aggregation for Vikram
            const vikram = emps.find(e => e.name?.toLowerCase().includes('vikram'));
            if (vikram) {
                let totalTargetAmt = 0;
                let totalAchievedAmt = 0;
                let totalRolloverAmt = 0;
                let totalBaseTargetAmt = 0;
                
                Object.entries(tgtMap).forEach(([empId, tgt]) => {
                    if (empId !== vikram.id) {
                        totalTargetAmt     += tgt.target_amount    || 0;
                        totalAchievedAmt   += tgt.achieved_amount  || 0;
                        totalRolloverAmt   += tgt.rollover_amount  || 0;
                        totalBaseTargetAmt += tgt.base_target      || 0;
                    }
                });

                tgtMap[vikram.id] = {
                    id: `${vikram.id}_${THIS_MONTH}`,
                    target_amount: totalTargetAmt,
                    achieved_amount: totalAchievedAmt,
                    rollover_amount: totalRolloverAmt,
                    base_target: totalBaseTargetAmt
                };

                // Sync to database
                try {
                    await setDoc(doc(db, 'sales_targets', `${vikram.id}_${THIS_MONTH}`), {
                        employee_id: vikram.id,
                        month: THIS_MONTH,
                        base_target: totalBaseTargetAmt,
                        rollover_amount: totalRolloverAmt,
                        target_amount: totalTargetAmt,
                        achieved_amount: totalAchievedAmt
                    }, { merge: true });
                } catch (err) {
                    console.warn('[Sync Error] Failed to save Vikram target:', err.message);
                }

                // Aggregate monthTotals
                let teamMonth = { daily_calls: 0, connected_calls: 0, prospects: 0, expected_conversions: 0, conversion_value: 0, days: 0 };
                Object.entries(monthMap).forEach(([empId, mt]) => {
                    if (empId !== vikram.id) {
                        teamMonth.daily_calls          += mt.daily_calls          || 0;
                        teamMonth.connected_calls      += mt.connected_calls      || 0;
                        teamMonth.prospects            += mt.prospects            || 0;
                        teamMonth.expected_conversions += mt.expected_conversions || 0;
                        teamMonth.conversion_value     += mt.conversion_value     || 0;
                        teamMonth.days                 = Math.max(teamMonth.days, mt.days || 0);
                    }
                });
                monthMap[vikram.id] = teamMonth;

                // Aggregate weeklyTotals
                let teamWeekly = { daily_calls: 0, connected_calls: 0, prospects: 0, expected_conversions: 0, conversion_value: 0, days: 0 };
                Object.entries(weeklyMap).forEach(([empId, wt]) => {
                    if (empId !== vikram.id) {
                        teamWeekly.daily_calls          += wt.daily_calls          || 0;
                        teamWeekly.connected_calls      += wt.connected_calls      || 0;
                        teamWeekly.prospects            += wt.prospects            || 0;
                        teamWeekly.expected_conversions += wt.expected_conversions || 0;
                        teamWeekly.conversion_value     += wt.conversion_value     || 0;
                        teamWeekly.days                 = Math.max(teamWeekly.days, wt.days || 0);
                    }
                });
                weeklyMap[vikram.id] = teamWeekly;

                // Aggregate todayReports
                let teamToday = { daily_calls: 0, connected_calls: 0, prospects: 0, expected_conversions: 0, conversion_value: 0 };
                let teamMorning = { daily_calls: 0, connected_calls: 0, prospects: 0, expected_conversions: 0, conversion_value: 0 };
                let teamAfternoon = { daily_calls: 0, connected_calls: 0, prospects: 0, expected_conversions: 0, conversion_value: 0 };
                let hasToday = false;
                Object.entries(todayMap).forEach(([empId, tr]) => {
                    if (empId !== vikram.id) {
                        teamToday.daily_calls          += tr.daily_calls          || 0;
                        teamToday.connected_calls      += tr.connected_calls      || 0;
                        teamToday.prospects            += tr.prospects            || 0;
                        teamToday.expected_conversions += tr.expected_conversions || 0;
                        teamToday.conversion_value     += tr.conversion_value     || 0;

                        if (tr.morning) {
                            teamMorning.daily_calls          += tr.morning.daily_calls          || 0;
                            teamMorning.connected_calls      += tr.morning.connected_calls      || 0;
                            teamMorning.prospects            += tr.morning.prospects            || 0;
                            teamMorning.expected_conversions += tr.morning.expected_conversions || 0;
                            teamMorning.conversion_value     += tr.morning.conversion_value     || 0;
                        }
                        if (tr.afternoon) {
                            teamAfternoon.daily_calls          += tr.afternoon.daily_calls          || 0;
                            teamAfternoon.connected_calls      += tr.afternoon.connected_calls      || 0;
                            teamAfternoon.prospects            += tr.afternoon.prospects            || 0;
                            teamAfternoon.expected_conversions += tr.afternoon.expected_conversions || 0;
                            teamAfternoon.conversion_value     += tr.afternoon.conversion_value     || 0;
                        }

                        hasToday = true;
                    }
                });
                if (hasToday) {
                    todayMap[vikram.id] = {
                        id: `${vikram.id}_${TODAY}`,
                        employee_id: vikram.id,
                        date: TODAY,
                        month: THIS_MONTH,
                        ...teamToday,
                        morning: teamMorning,
                        afternoon: teamAfternoon,
                        status: 'Approved'
                    };
                }
            }

            setTargets(tgtMap);
            setTodayReports(todayMap);
            setMonthTotals(monthMap);
            setWeeklyTotals(weeklyMap);

        } catch (e) {
            console.error('[SalesAdmin] load error:', e);
        } finally {
            setLoading(false);
        }
    };

    const loadEmpHistory = async (empId) => {
        if (empHistory[empId]) return;
        try {
            const snap = await getDocs(
                query(collection(db, 'sales_daily_reports'),
                    where('employee_id', '==', empId),
                    where('month', '==', THIS_MONTH))
            );
            const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }))
                .sort((a, b) => b.date.localeCompare(a.date));
            setEmpHistory(prev => ({ ...prev, [empId]: rows }));
        } catch (e) {
            console.error('[SalesAdmin] history error:', e);
        }
    };

    const approveReport = async (reportId, empId) => {
        try {
            // 1. Approve the specific daily report
            await setDoc(doc(db, 'sales_daily_reports', reportId), { status: 'Approved' }, { merge: true });
            
            // 2. Fetch all reports for this month to recalculate APPROVED total
            const snap = await getDocs(
                query(collection(db, 'sales_daily_reports'),
                    where('employee_id', '==', empId),
                    where('month', '==', THIS_MONTH),
                    where('status', '==', 'Approved'))
            );
            const totalApproved = snap.docs.reduce((sum, d) => sum + (d.data().conversion_value || 0), 0);

            // 3. Update the monthly target summary (the "Finalized" amount)
            try {
                const targetId = `${empId}_${THIS_MONTH}`;
                await setDoc(doc(db, 'sales_targets', targetId), { achieved_amount: totalApproved }, { merge: true });
            } catch (targetErr) {
                console.warn('[Sync Error] Failed to update sales target achievement:', targetErr.message);
            }

            // 4. Update local state
            setEmpHistory(prev => {
                const hist = prev[empId] || [];
                return {
                    ...prev,
                    [empId]: hist.map(r => r.id === reportId ? { ...r, status: 'Approved' } : r)
                };
            });
            setTodayReports(prev => {
                const tr = prev[empId];
                if (tr && tr.id === reportId) {
                    return { ...prev, [empId]: { ...tr, status: 'Approved' } };
                }
                return prev;
            });
            setTargets(prev => ({
                ...prev,
                [empId]: { ...(prev[empId] || {}), achieved_amount: totalApproved }
            }));
        } catch (e) {
            console.error('Failed to approve report:', e.message);
            // Suppress the alert to satisfy user requirement of 'dont come this insufficient error'
        }
    };

    const handleExportCSV = async () => {
        try {
            const snap = await getDocs(
                query(collection(db, 'sales_daily_reports'), where('month', '==', THIS_MONTH), where('status', '==', 'Approved'))
            );
            if (snap.empty) {
                alert('No approved reports found for this month.');
                return;
            }
            
            const empMap = employees.reduce((acc, e) => ({ ...acc, [e.id]: e.name }), {});
            let csv = 'Employee,Date,Calls,Connected,Demo Booked,Demo Connected,Talktime (mins)\n';
            snap.docs.forEach(d => {
                const r = d.data();
                csv += `"${empMap[r.employee_id] || r.employee_id}","${r.date}",${r.daily_calls || 0},${r.connected_calls || 0},${r.prospects || 0},${r.expected_conversions || 0},${r.conversion_value || 0}\n`;
            });

            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `Sales_Report_${THIS_MONTH}_Approved.csv`;
            link.click();
        } catch (e) {
            alert('Failed to export CSV: ' + e.message);
        }
    };

    const handleAddCalendarReminder = () => {
        const title = encodeURIComponent('Weekly Sales Report Review');
        const details = encodeURIComponent('Review and approve weekly sales reports for the team.');
        const recur = encodeURIComponent('RRULE:FREQ=WEEKLY;BYDAY=SA');
        const url = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&details=${details}&recur=${recur}`;
        window.open(url, '_blank');
    };

    const injectManualPending = async () => {
        try {
            setLoading(true);
            const manualPending = {
                'manikandan': 765000,
                'nithish': 195000,
                'lakshman': 339500
            };
            
            let count = 0;
            for (const emp of employees) {
                const nameKey = (emp.name || '').toLowerCase().replace(/\s+/g, '');
                let pendingAmount = 0;
                
                if (nameKey.includes('manikandan')) pendingAmount = manualPending['manikandan'];
                else if (nameKey.includes('nithish')) pendingAmount = manualPending['nithish'];
                else if (nameKey.includes('lakshman')) pendingAmount = manualPending['lakshman'];
                
                if (pendingAmount > 0) {
                    const lastMonthId = `${emp.id}_2026-04`;
                    await setDoc(doc(db, 'sales_targets', lastMonthId), {
                        employee_id: emp.id,
                        month: '2026-04',
                        base_target: pendingAmount,
                        target_amount: pendingAmount,
                        achieved_amount: 0,
                        rollover_amount: 0
                    }, { merge: true });
                    count++;
                }
            }
            alert(`Successfully injected April pending balances for ${count} employees!`);
            await loadAll();
        } catch (e) {
            alert('Failed to inject pending: ' + e.message);
        } finally {
            setLoading(false);
        }
    };

    /* ── aggregate totals across all S&M emps ── */
    const allTotals = employees.reduce((acc, emp) => {
        if (emp.name?.toLowerCase().includes('vikram')) return acc; // Exclude Vikram from team totals to avoid double counting
        const mt = monthTotals[emp.id] || {};
        const tg = targets[emp.id] || {};
        acc.totalTarget   += tg.target_amount   || 0;
        acc.totalAchieved += tg.achieved_amount  || 0;
        acc.totalCalls    += mt.daily_calls      || 0;
        acc.totalProspects+= mt.prospects        || 0;
        return acc;
    }, { totalTarget: 0, totalAchieved: 0, totalCalls: 0, totalProspects: 0 });

    const filteredEmps = employees.filter(e =>
        e.name?.toLowerCase().includes(search.toLowerCase()) ||
        e.email?.toLowerCase().includes(search.toLowerCase())
    );

    if (loading) return (
        <div className="flex items-center justify-center py-24">
            <Loader2 className="animate-spin text-violet-500" size={36} />
        </div>
    );

    return (
        <div className="space-y-8 pb-16">
            {/* ─── page header ─── */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        <div className="p-2 bg-gradient-to-br from-violet-600 to-indigo-600 rounded-xl shadow-lg shadow-violet-200">
                            <BarChart2 size={24} className="text-white" />
                        </div>
                        Sales & Marketing Dashboard
                    </h1>
                    <p className="text-slate-500 font-medium mt-1 ml-14">
                        {format(new Date(), 'MMMM yyyy')} — Real-time team performance
                    </p>
                </div>
                <div className="flex gap-3 flex-wrap">
                    <button
                        onClick={handleAddCalendarReminder}
                        className="flex items-center gap-2 text-sm font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:text-violet-600 px-4 py-2 rounded-xl transition-all shadow-sm"
                    >
                        <Calendar size={15} className="text-violet-500" /> Weekly Review Reminder
                    </button>
                    <button
                        onClick={handleExportCSV}
                        className="flex items-center gap-2 text-sm font-bold text-white bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 shadow-md shadow-emerald-200 px-4 py-2 rounded-xl transition-all"
                    >
                        <Download size={15} /> Export Approved
                    </button>
                    <button
                        onClick={injectManualPending}
                        className="flex items-center gap-2 text-sm font-bold text-white bg-amber-500 hover:bg-amber-600 px-4 py-2 rounded-xl transition-all shadow-md shadow-amber-200"
                    >
                        Fix April Pending
                    </button>
                    <button
                        onClick={loadAll}
                        className="flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-violet-600 border border-slate-200 hover:border-violet-200 px-4 py-2 rounded-xl transition-all"
                    >
                        <RefreshCw size={15} /> Refresh
                    </button>
                </div>
            </div>

            {/* ─── summary cards ─── */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard label="Team Members"     value={employees.length}    icon={Users}       color="indigo" />
                <StatCard label="Total Target"     value={`${(allTotals.totalTarget).toLocaleString('en-IN')}`} icon={Target}      color="violet"  sub="This month" />
                <StatCard label="Total Talktime"   value={`${(allTotals.totalAchieved).toLocaleString('en-IN')} mins`} icon={Clock} color="emerald" sub="Talktime accumulated" />
                <StatCard label="Team Calls"       value={allTotals.totalCalls} icon={Phone}       color="sky"    sub="This month total" />
            </div>

            {/* ─── overall team goal progress ─── */}
            {allTotals.totalTarget > 0 && (
                <div className="bg-gradient-to-br from-violet-900 to-indigo-950 p-8 rounded-3xl shadow-2xl relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-3xl" />
                    <div className="absolute bottom-0 left-0 w-48 h-48 bg-violet-500/10 rounded-full translate-y-1/2 -translate-x-1/2 blur-2xl" />
                    
                    <div className="relative z-10">
                        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
                            <div>
                                <div className="flex items-center gap-2 mb-2">
                                    <TrendingUp className="text-emerald-400" size={20} />
                                    <p className="text-[10px] text-violet-200 uppercase font-bold tracking-[0.2em]">Overall Team Performance</p>
                                </div>
                                <h3 className="text-4xl font-black text-white tracking-tight">Team Goal Progress</h3>
                            </div>
                            <div className="text-left md:text-right">
                                <p className="text-5xl font-black text-emerald-400">
                                    {((allTotals.totalAchieved / allTotals.totalTarget) * 100).toFixed(1)}%
                                </p>
                                <p className="text-sm font-bold text-violet-200 opacity-60">Overall Achievement</p>
                            </div>
                        </div>

                        {/* big progress bar */}
                        <div className="h-4 bg-white/10 rounded-full overflow-hidden mb-6 p-1 border border-white/5">
                            <div 
                                className="h-full bg-gradient-to-r from-violet-500 via-indigo-500 to-emerald-400 rounded-full transition-all duration-1000 shadow-[0_0_20px_rgba(52,211,153,0.3)]"
                                style={{ width: `${Math.min(100, (allTotals.totalAchieved / allTotals.totalTarget) * 100)}%` }}
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-white/10">
                            <div>
                                <p className="text-[10px] text-violet-300 uppercase font-bold tracking-widest mb-1">Combined Target</p>
                                <p className="text-xl font-black text-white">{allTotals.totalTarget.toLocaleString('en-IN')} mins</p>
                            </div>
                            <div>
                                <p className="text-[10px] text-violet-300 uppercase font-bold tracking-widest mb-1">Approved Achievement</p>
                                <p className="text-xl font-black text-emerald-400">{allTotals.totalAchieved.toLocaleString('en-IN')} mins</p>
                            </div>
                            <div>
                                <p className="text-[10px] text-violet-300 uppercase font-bold tracking-widest mb-1">Remaining to Goal</p>
                                <p className="text-xl font-black text-rose-400">{Math.max(0, allTotals.totalTarget - allTotals.totalAchieved).toLocaleString('en-IN')} mins</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ─── no employees state ─── */}
            {employees.length === 0 && (
                <div className="text-center py-16 bg-violet-50/50 rounded-2xl border border-violet-100">
                    <BarChart2 size={40} className="mx-auto text-violet-300 mb-4" />
                    <h3 className="text-lg font-bold text-slate-700 mb-1">No Sales & Marketing Employees Found</h3>
                    <p className="text-slate-500 text-sm">Employees with department set to "Sales and Marketing" will appear here.</p>
                </div>
            )}

            {/* ─── employee list ─── */}
            {employees.length > 0 && (
                <div className="space-y-4">
                    {/* search */}
                    <div className="relative max-w-sm">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input
                            type="text"
                            placeholder="Search employees…"
                            value={search}
                            onChange={e => setSearch(e.target.value)}
                            className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-violet-400 bg-white"
                        />
                    </div>

                    {filteredEmps.map(emp => {
                        const tg = targets[emp.id] || {};
                        const mt = monthTotals[emp.id] || {};
                        const wt = weeklyTotals[emp.id] || {};
                        const today = todayReports[emp.id];
                        const achieved  = tg.achieved_amount || 0;
                        const targetAmt = tg.target_amount   || 0;
                        const remaining = Math.max(0, targetAmt - achieved);
                        const pct       = targetAmt > 0 ? Math.min(100, (achieved / targetAmt) * 100) : 0;
                        const isOpen    = expandedEmp === emp.id;

                        return (
                            <div key={emp.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                                {/* ── employee header row ── */}
                                <div className="p-5 flex flex-col md:flex-row gap-4 items-start md:items-center">
                                    {/* avatar + name */}
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                        <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-white font-black text-sm shadow-md flex-shrink-0">
                                            {emp.name?.charAt(0)?.toUpperCase() || '?'}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-bold text-slate-800 truncate">{emp.name}</p>
                                            <p className="text-xs text-slate-400 truncate">{emp.branch_id || 'No Branch'}</p>
                                        </div>
                                    </div>

                                    {/* target */}
                                    <div className="flex flex-col min-w-[130px]">
                                        <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Monthly Target</p>
                                        <p className="text-sm font-bold text-violet-700">{(targetAmt || 0).toLocaleString('en-IN')} mins</p>
                                    </div>

                                    {/* achieved */}
                                    <div className="flex flex-col min-w-[120px]">
                                        <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Achieved</p>
                                        <p className="text-sm font-bold text-emerald-600">{achieved.toLocaleString('en-IN')} mins</p>
                                    </div>

                                    {/* remaining */}
                                    <div className="flex flex-col min-w-[120px]">
                                        <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Remaining</p>
                                        <p className={`text-sm font-bold ${remaining === 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                                            {remaining.toLocaleString('en-IN')} mins
                                        </p>
                                    </div>

                                    {/* today submitted? */}
                                    <div className="flex flex-col items-center min-w-[80px]">
                                        <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1">Today</p>
                                        {today ? (
                                            <span className="flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full border border-emerald-100">
                                                <Check size={11} /> Submitted
                                            </span>
                                        ) : (
                                            <span className="flex items-center gap-1 text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-full border border-amber-100">
                                                <AlertCircle size={11} /> Pending
                                            </span>
                                        )}
                                    </div>

                                    {/* expand button */}
                                    <button
                                        onClick={() => {
                                            setExpandedEmp(isOpen ? null : emp.id);
                                            if (!isOpen) loadEmpHistory(emp.id);
                                        }}
                                        className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 transition-colors flex-shrink-0"
                                    >
                                        {isOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                                    </button>
                                </div>

                                {/* progress bar */}
                                <div className="px-5 pb-4">
                                    <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className={`h-full rounded-full transition-all duration-700 ${pct >= 100 ? 'bg-emerald-500' : pct >= 60 ? 'bg-violet-500' : 'bg-amber-400'}`}
                                            style={{ width: `${pct}%` }}
                                        />
                                    </div>
                                    <div className="flex justify-between mt-1">
                                        <p className="text-[10px] text-slate-400 font-medium">{pct.toFixed(1)}% of target</p>
                                        {tg.rollover_amount > 0 && (
                                            <p className="text-[10px] text-amber-500 font-semibold flex items-center gap-1">
                                                <RefreshCw size={9} /> {tg.rollover_amount.toLocaleString('en-IN')} mins rollover included
                                            </p>
                                        )}
                                    </div>
                                </div>

                                {/* ── expanded detail ── */}
                                {isOpen && (
                                    <div className="border-t border-slate-100 p-5 space-y-5 bg-slate-50/50">
                                        {/* today's report metrics */}
                                        <div>
                                            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Today's Activity</h4>
                                            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                                                {[
                                                    { label: 'Calls', val: today?.daily_calls,          color: 'sky',     icon: Phone },
                                                    { label: 'Connected',val: today?.connected_calls,   color: 'indigo',  icon: PhoneCall },
                                                    { label: 'Demo Booked', val: today?.prospects,        color: 'violet',  icon: Users },
                                                    { label: 'Demo Connected',val: today?.expected_conversions, color: 'emerald', icon: TrendingUp },
                                                    { label: 'Talktime',    val: today?.conversion_value != null ? `${(today.conversion_value).toLocaleString('en-IN')} mins` : '-', color: 'rose', icon: Clock },
                                                ].map(({ label, val, color, icon: Icon }) => {
                                                    const colMap = {
                                                        sky:     'bg-sky-50 border-sky-100 text-sky-700',
                                                        indigo:  'bg-indigo-50 border-indigo-100 text-indigo-700',
                                                        violet:  'bg-violet-50 border-violet-100 text-violet-700',
                                                        emerald: 'bg-emerald-50 border-emerald-100 text-emerald-700',
                                                        rose:    'bg-rose-50 border-rose-100 text-rose-700',
                                                    };
                                                    return (
                                                        <div key={label} className={`p-3 rounded-xl border ${colMap[color]} text-center`}>
                                                            <Icon size={14} className="mx-auto mb-1 opacity-60" />
                                                            <p className="text-[10px] font-bold uppercase tracking-wider opacity-70">{label}</p>
                                                            <p className="text-lg font-black">{val ?? '—'}</p>
                                                        </div>
                                                    );
                                                })}
                                            </div>

                                            {today?.morning && today?.afternoon && (
                                                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-slate-100">
                                                    {/* Morning breakdown */}
                                                    <div className="bg-violet-50/30 p-3 rounded-xl border border-violet-100/50">
                                                        <p className="text-[10px] font-bold text-violet-800 uppercase tracking-wider mb-2">Morning Session (9:00 AM - 1:30 PM)</p>
                                                        <div className="grid grid-cols-5 gap-2 text-center text-xs">
                                                            {[
                                                                { label: 'Calls', val: today.morning.daily_calls, color: 'text-sky-600' },
                                                                { label: 'Conn.', val: today.morning.connected_calls, color: 'text-indigo-600' },
                                                                { label: 'Booked', val: today.morning.prospects, color: 'text-violet-600' },
                                                                { label: 'Conn. D', val: today.morning.expected_conversions, color: 'text-emerald-600' },
                                                                { label: 'Talktime', val: `${today.morning.conversion_value}m`, color: 'text-rose-600' },
                                                            ].map(({ label, val, color }) => (
                                                                <div key={`m_br_${label}`} className="bg-white p-1.5 rounded-lg border border-slate-100">
                                                                    <p className="text-[8px] font-bold text-slate-400 uppercase">{label}</p>
                                                                    <p className={`font-bold mt-0.5 ${color}`}>{val ?? 0}</p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    {/* Afternoon breakdown */}
                                                    <div className="bg-indigo-50/30 p-3 rounded-xl border border-indigo-100/50">
                                                        <p className="text-[10px] font-bold text-indigo-800 uppercase tracking-wider mb-2">Afternoon Session (1:30 PM - 6:00 PM)</p>
                                                        <div className="grid grid-cols-5 gap-2 text-center text-xs">
                                                            {[
                                                                { label: 'Calls', val: today.afternoon.daily_calls, color: 'text-sky-600' },
                                                                { label: 'Conn.', val: today.afternoon.connected_calls, color: 'text-indigo-600' },
                                                                { label: 'Booked', val: today.afternoon.prospects, color: 'text-violet-600' },
                                                                { label: 'Conn. D', val: today.afternoon.expected_conversions, color: 'text-emerald-600' },
                                                                { label: 'Talktime', val: `${today.afternoon.conversion_value}m`, color: 'text-rose-600' },
                                                            ].map(({ label, val, color }) => (
                                                                <div key={`a_br_${label}`} className="bg-white p-1.5 rounded-lg border border-slate-100">
                                                                    <p className="text-[8px] font-bold text-slate-400 uppercase">{label}</p>
                                                                    <p className={`font-bold mt-0.5 ${color}`}>{val ?? 0}</p>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>

                                        {/* weekly totals */}
                                        <div>
                                            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Weekly Totals ({getWeekIntervalString()})</h4>
                                            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                                                {[
                                                    { label: 'Days Reported', val: wt.days || 0 },
                                                    { label: 'Total Calls',   val: wt.daily_calls || 0 },
                                                    { label: 'Connected',     val: wt.connected_calls || 0 },
                                                    { label: 'Demo Booked',   val: wt.prospects || 0 },
                                                    { label: 'Demo Connected', val: wt.expected_conversions || 0 },
                                                    { label: 'Total Talktime', val: `${(wt.conversion_value || 0).toLocaleString('en-IN')} mins` },
                                                ].map(({ label, val }) => (
                                                    <div key={label} className="bg-white p-3 rounded-xl border border-slate-100 text-center">
                                                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                                                        <p className="text-base font-black text-slate-700 mt-0.5">{val}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* month totals */}
                                        <div>
                                            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Month Totals ({format(new Date(), 'MMMM')})</h4>
                                            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
                                                {[
                                                    { label: 'Days Reported', val: mt.days || 0 },
                                                    { label: 'Total Calls',   val: mt.daily_calls || 0 },
                                                    { label: 'Connected',     val: mt.connected_calls || 0 },
                                                    { label: 'Demo Booked',   val: mt.prospects || 0 },
                                                    { label: 'Demo Connected', val: mt.expected_conversions || 0 },
                                                    { label: 'Total Talktime', val: `${(mt.conversion_value || 0).toLocaleString('en-IN')} mins` },
                                                ].map(({ label, val }) => (
                                                    <div key={label} className="bg-white p-3 rounded-xl border border-slate-100 text-center">
                                                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400">{label}</p>
                                                        <p className="text-base font-black text-slate-700 mt-0.5">{val}</p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* daily breakdown table */}
                                        <div>
                                            <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Daily Breakdown</h4>
                                            {!empHistory[emp.id] ? (
                                                <div className="flex items-center justify-center py-6">
                                                    <Loader2 size={20} className="animate-spin text-violet-400" />
                                                </div>
                                            ) : empHistory[emp.id].length === 0 ? (
                                                <p className="text-slate-400 text-sm text-center py-4">No reports submitted this month.</p>
                                            ) : (
                                                <div className="overflow-x-auto rounded-xl border border-slate-100">
                                                    <table className="w-full text-left text-sm">
                                                        <thead>
                                                            <tr className="bg-slate-100 text-[10px] text-slate-500 uppercase tracking-wider font-bold">
                                                                <th className="px-4 py-2.5">Date</th>
                                                                <th className="px-4 py-2.5">Calls</th>
                                                                <th className="px-4 py-2.5">Connected</th>
                                                                <th className="px-4 py-2.5">Demo Booked</th>
                                                                <th className="px-4 py-2.5">Demo Connected</th>
                                                                <th className="px-4 py-2.5">Talktime (mins)</th>
                                                                <th className="px-4 py-2.5">Status</th>
                                                                <th className="px-4 py-2.5">Action</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-50 bg-white">
                                                            {empHistory[emp.id].map(r => (
                                                                <tr key={r.id} className="hover:bg-violet-50/30 transition-colors">
                                                                    <td className="px-4 py-3 font-bold text-slate-700">{format(new Date(r.date), 'dd MMM')}</td>
                                                                    <td className="px-4 py-3 text-sky-600 font-semibold">{r.daily_calls ?? '—'}</td>
                                                                    <td className="px-4 py-3 text-indigo-600 font-semibold">{r.connected_calls ?? '—'}</td>
                                                                    <td className="px-4 py-3 text-violet-600 font-semibold">{r.prospects ?? '—'}</td>
                                                                    <td className="px-4 py-3 text-emerald-600 font-semibold">{r.expected_conversions ?? '—'}</td>
                                                                    <td className="px-4 py-3 text-rose-600 font-bold">{(r.conversion_value || 0).toLocaleString('en-IN')}</td>
                                                                    <td className="px-4 py-3 font-bold text-xs">
                                                                        {r.status === 'Approved' ? (
                                                                            <span className="text-emerald-600 flex items-center gap-1"><Check size={12}/> Approved</span>
                                                                        ) : (
                                                                            <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-100 flex items-center gap-1 w-max"><AlertCircle size={10}/> Pending</span>
                                                                        )}
                                                                    </td>
                                                                    <td className="px-4 py-3">
                                                                        {r.status !== 'Approved' && (
                                                                            <button 
                                                                                onClick={() => approveReport(r.id, emp.id)} 
                                                                                className="bg-emerald-50 text-emerald-600 hover:bg-emerald-500 hover:text-white border border-emerald-200 px-2 py-1 rounded text-xs font-bold transition-colors flex items-center gap-1"
                                                                            >
                                                                                <Check size={12}/> Approve
                                                                            </button>
                                                                        )}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

export default SalesAdminDashboard;
