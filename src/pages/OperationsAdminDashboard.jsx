
import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, doc, setDoc, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { format, startOfWeek, endOfWeek, eachDayOfInterval } from 'date-fns';
import { 
    LayoutDashboard, CheckCircle, AlertCircle, Clock, 
    BarChart3, ChevronRight, Search, Calendar, Filter,
    Code, Settings, Download, Loader2, ArrowUpRight
} from 'lucide-react';
import { cn } from '../lib/utils';

const OperationsAdminDashboard = () => {
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('IT'); // 'IT', 'Mechanical', or 'Civil'
    const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));
    const [reports, setReports] = useState([]);
    const [error, setError] = useState(null);
    const [stats, setStats] = useState({ avgProductivity: 0, totalHours: 0, completionRate: 0 });

    const TODAY = format(new Date(), 'yyyy-MM-dd');

    useEffect(() => {
        fetchData();
    }, [activeTab, selectedMonth]);

    const fetchData = async () => {
        setLoading(true);
        try {
            let collectionName = '';
            if (activeTab === 'IT') collectionName = 'it_daily_reports';
            else if (activeTab === 'Mechanical') collectionName = 'mechanical_daily_reports';
            else if (activeTab === 'Civil') collectionName = 'civil_daily_reports';
            
            console.log(`[OPERATIONS ADMIN] Fetching from ${collectionName} for ${selectedMonth}...`);
            
            // Fetch reports (filtered by month if possible, but for now we fetch all and filter in JS)
            const reportSnap = await getDocs(collection(db, collectionName));
            
            const reportList = reportSnap.docs.map(d => ({ id: d.id, ...d.data() }))
                .filter(r => r.month === selectedMonth || (r.date && r.date.startsWith(selectedMonth)))
                .sort((a, b) => {
                    const dateCompare = (b.date || '').localeCompare(a.date || '');
                    if (dateCompare !== 0) return dateCompare;
                    return (b.updated_at || '').localeCompare(a.updated_at || '');
                });
            
            setReports(reportList);

            // Calculate Stats for the filtered list
            const totalScore = reportList.reduce((s, r) => s + (r.productivity_score || 0), 0);
            const totalHrs = reportList.reduce((s, r) => s + (r.edu_hours || r.mech_hours || r.civil_hours || 0) + (r.lasak_tech_hours || 0), 0);
            const avgScore = reportList.length > 0 ? (totalScore / reportList.length).toFixed(1) : 0;
            
            setStats({
                avgProductivity: avgScore,
                totalHours: totalHrs.toFixed(1),
                completionRate: reportList.length > 0 ? ((reportList.filter(r => r.task_status === 'Completed').length / reportList.length) * 100).toFixed(0) : 0
            });

        } catch (e) {
            console.error('Error fetching reports:', e);
            setError('Missing permissions for this department. Please contact Superadmin.');
        } finally {
            setLoading(false);
        }
    };

    const approveReport = async (reportId) => {
        try {
            let collectionName = '';
            if (activeTab === 'IT') collectionName = 'it_daily_reports';
            else if (activeTab === 'Mechanical') collectionName = 'mechanical_daily_reports';
            else if (activeTab === 'Civil') collectionName = 'civil_daily_reports';
            
            await setDoc(doc(db, collectionName, reportId), { status: 'Approved' }, { merge: true });
            setReports(reports.map(r => r.id === reportId ? { ...r, status: 'Approved' } : r));
        } catch (e) {
            console.error('Approval failed:', e.message);
        }
    };

    const handleExportMonthly = () => {
        if (reports.length === 0) {
            alert('No reports to export for this month.');
            return;
        }

        // CSV Headers
        const headers = ['Date', 'Employee Name', 'Department', 'Course Name', 'Total Students', 'Attended Students', 'Dept Hours', 'Lasak Tech Hours', 'Total Hours', 'Technical Work / Daily Report', 'Productivity Score', 'Status'];
        
        // CSV Data Rows
        const rows = reports.map(r => [
            r.date || '',
            r.employee_name || '',
            r.department || '',
            r.course_name || '',
            r.total_students || 0,
            r.attended_students || 0,
            (r.edu_hours || r.mech_hours || r.civil_hours || 0),
            r.lasak_tech_hours || 0,
            (r.edu_hours || r.mech_hours || r.civil_hours || 0) + (r.lasak_tech_hours || 0),
            `"${(r.lasak_tech_work || '').replace(/"/g, '""').replace(/\n/g, ' ')}"`, // Sanitize text for CSV
            r.productivity_score || 0,
            r.status || 'Pending'
        ]);

        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.join(','))
        ].join('\n');
        
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `Lasak_Productivity_Report_${activeTab}_${selectedMonth}.csv`;
        link.click();
    };

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        <LayoutDashboard className="text-sky-500" size={32} />
                        Productivity Tracker
                    </h1>
                    <p className="text-slate-500 font-medium mt-1">Reviewing productivity & progress across technical teams</p>
                </div>
                <div className="flex flex-col md:flex-row items-center gap-4">
                    <div className="flex bg-slate-100 p-1 rounded-xl">
                        <button 
                            onClick={() => setActiveTab('IT')}
                            className={cn(
                                "px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                                activeTab === 'IT' ? "bg-white text-sky-600 shadow-sm" : "text-slate-400"
                            )}
                        >
                            IT
                        </button>
                        <button 
                            onClick={() => setActiveTab('Mechanical')}
                            className={cn(
                                "px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                                activeTab === 'Mechanical' ? "bg-white text-orange-600 shadow-sm" : "text-slate-400"
                            )}
                        >
                            Mech
                        </button>
                        <button 
                            onClick={() => setActiveTab('Civil')}
                            className={cn(
                                "px-6 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all",
                                activeTab === 'Civil' ? "bg-white text-emerald-600 shadow-sm" : "text-slate-400"
                            )}
                        >
                            Civil
                        </button>
                    </div>
                    
                    {/* Submission Links */}
                    <div className="flex gap-2">
                        <a href="/employee/it-report" className="px-3 py-2 bg-sky-50 text-sky-600 rounded-xl text-[10px] font-bold uppercase hover:bg-sky-100 transition-all border border-sky-100">IT Report</a>
                        <a href="/employee/mechanical-report" className="px-3 py-2 bg-orange-50 text-orange-600 rounded-xl text-[10px] font-bold uppercase hover:bg-orange-100 transition-all border border-orange-100">Mech Report</a>
                        <a href="/employee/civil-report" className="px-3 py-2 bg-emerald-50 text-emerald-600 rounded-xl text-[10px] font-bold uppercase hover:bg-emerald-100 transition-all border border-emerald-100">Civil Report</a>
                    </div>

                    <div className="flex items-center gap-2 px-4 py-2 bg-slate-50 border border-slate-100 rounded-xl">
                        <Calendar size={14} className="text-slate-400" />
                        <input 
                            type="month" 
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(e.target.value)}
                            className="bg-transparent border-none text-xs font-bold text-slate-600 focus:outline-none"
                        />
                    </div>
                    <button 
                        onClick={handleExportMonthly}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl font-bold text-xs hover:bg-slate-800 transition-all"
                    >
                        <Download size={14} /> Export (CSV)
                    </button>
                </div>
            </div>

            {error && (
                <div className="bg-red-50 border border-red-100 p-4 rounded-2xl flex items-center gap-3 text-red-600 text-sm font-bold animate-in fade-in slide-in-from-top-4">
                    <AlertCircle size={20} />
                    {error}
                </div>
            )}

            {/* Quick Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
                    <div className="p-4 bg-sky-50 text-sky-600 rounded-2xl">
                        <BarChart3 size={24} />
                    </div>
                    <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Avg Productivity</p>
                        <p className="text-2xl font-black text-slate-900">{stats.avgProductivity} / 10</p>
                    </div>
                </div>
                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
                    <div className="p-4 bg-emerald-50 text-emerald-600 rounded-2xl">
                        <CheckCircle size={24} />
                    </div>
                    <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Completed Submissions</p>
                        <p className="text-2xl font-black text-slate-900">{reports.length}</p>
                    </div>
                </div>
                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
                    <div className="p-4 bg-violet-50 text-violet-600 rounded-2xl">
                        <Clock size={24} />
                    </div>
                    <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Hours</p>
                        <p className="text-2xl font-black text-slate-900">{stats.totalHours}h</p>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
                <div className="p-8 border-b border-slate-50 flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-black text-slate-800">Productivity Submissions</h2>
                        <p className="text-sm text-slate-400 font-medium">Monthly view for {format(new Date(selectedMonth), 'MMMM yyyy')}</p>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="p-20 text-center">
                            <Loader2 className="animate-spin mx-auto text-slate-300" size={32} />
                        </div>
                    ) : (
                        <table className="w-full text-left">
                            <thead>
                                <tr className="bg-slate-50/50">
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Staff</th>
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest">Course / Task</th>
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Students</th>
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Hours</th>
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Score</th>
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                                {reports.length === 0 ? (
                                    <tr>
                                        <td colSpan="6" className="px-8 py-20 text-center">
                                            <div className="flex flex-col items-center gap-2 text-slate-400">
                                                <AlertCircle size={32} className="opacity-20" />
                                                <p className="font-medium">No {activeTab} reports found for this period.</p>
                                                <p className="text-xs opacity-60">Reports submitted by employees will appear here.</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    reports.map(report => (
                                    <tr key={report.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="px-8 py-4">
                                            <div className="flex items-center gap-3">
                                                <div>
                                                    <p className="font-bold text-slate-800 text-sm">{report.employee_name}</p>
                                                    <p className="text-[10px] font-bold text-slate-400 uppercase">{report.date}</p>
                                                </div>
                                                {(report.employee_email === 'karthi.lasak@gmail.com' || report.employee_email === 'elavarasan.lasak@gmail.com') && (
                                                    <span className="px-2 py-0.5 bg-indigo-100 text-indigo-700 text-[8px] font-black uppercase rounded">Key Member</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-8 py-4">
                                            <p className="text-sm font-bold text-slate-700">{report.course_name || 'General Task'}</p>
                                            <p className="text-[10px] text-slate-400 truncate max-w-[200px] mb-1">{report.lasak_tech_work || 'No technical notes'}</p>
                                            {report.task_status === 'On Hold' && report.hold_reason && (
                                                <div className="flex items-center gap-1.5 p-1.5 bg-amber-50 rounded-lg border border-amber-100 max-w-[200px]">
                                                    <AlertCircle size={10} className="text-amber-500 shrink-0" />
                                                    <p className="text-[9px] font-bold text-amber-700 leading-tight italic">Reason: {report.hold_reason}</p>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-8 py-4 text-center">
                                            {report.total_students > 0 ? (
                                                <div className="flex flex-col items-center">
                                                    <span className="text-sm font-black text-indigo-600">{report.attended_students || 0}/{report.total_students}</span>
                                                    <span className="text-[8px] font-bold text-slate-400 uppercase">Attended</span>
                                                </div>
                                            ) : (
                                                <span className="text-slate-300 text-xs">-</span>
                                            )}
                                        </td>
                                        <td className="px-8 py-4 text-center">
                                            <div className="flex flex-col items-center">
                                                <span className="text-sm font-black text-slate-700">{(report.edu_hours || report.mech_hours || report.civil_hours || 0) + (report.lasak_tech_hours || 0)}h</span>
                                                <span className="text-[8px] font-bold text-slate-400 uppercase">Total</span>
                                            </div>
                                        </td>
                                        <td className="px-8 py-4">
                                            <div className="flex flex-col items-center">
                                                <div className="w-16 h-1 bg-slate-100 rounded-full overflow-hidden mb-1">
                                                    <div 
                                                        className={cn(
                                                            "h-full rounded-full",
                                                            activeTab === 'IT' ? "bg-sky-500" : activeTab === 'Mechanical' ? "bg-orange-500" : "bg-emerald-500"
                                                        )}
                                                        style={{ width: `${report.productivity_score * 10}%` }}
                                                    />
                                                </div>
                                                <span className="text-[10px] font-black text-slate-500">{report.productivity_score}/10</span>
                                            </div>
                                        </td>
                                        <td className="px-8 py-4 text-right">
                                            <div className="flex flex-col items-end gap-2">
                                                {report.status === 'Approved' ? (
                                                    <div className="flex items-center justify-end gap-1 text-emerald-500 font-bold text-[10px] uppercase">
                                                        <CheckCircle size={14} /> Approved
                                                    </div>
                                                ) : (
                                                    <button 
                                                        onClick={() => approveReport(report.id)}
                                                        className="px-4 py-1.5 bg-sky-50 text-sky-600 hover:bg-sky-600 hover:text-white rounded-lg font-bold text-[10px] uppercase transition-all shadow-sm"
                                                    >
                                                        Approve
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* Low Productivity Alert Section */}
            {!loading && reports.filter(r => r.productivity_score <= 4).length > 0 && (
                <div className="bg-rose-50 p-6 rounded-3xl border border-rose-100">
                    <div className="flex items-center gap-3 mb-4 text-rose-800">
                        <AlertCircle size={24} />
                        <h3 className="text-lg font-black tracking-tight">Attention Required: Low Productivity Areas</h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {reports.filter(r => r.productivity_score <= 4).map(r => (
                            <div key={r.id} className="bg-white p-4 rounded-2xl border border-rose-200 shadow-sm hover:shadow-md transition-all">
                                <div className="flex justify-between items-start mb-2">
                                    <p className="font-bold text-slate-800">{r.employee_name}</p>
                                    <span className="text-rose-600 font-black text-sm">{r.productivity_score}/10</span>
                                </div>
                                <p className="text-xs text-slate-500 mb-2 truncate italic">"{r.course_name}"</p>
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-black uppercase text-rose-400 bg-rose-50 px-2 py-0.5 rounded-md">
                                        {r.task_status}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default OperationsAdminDashboard;
