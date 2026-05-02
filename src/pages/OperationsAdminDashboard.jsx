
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
    const [activeTab, setActiveTab] = useState('IT'); // 'IT' or 'Mechanical'
    const [reports, setReports] = useState([]);
    const [employees, setEmployees] = useState([]);
    const [stats, setStats] = useState({ avgProductivity: 0, totalHours: 0, completionRate: 0 });

    const TODAY = format(new Date(), 'yyyy-MM-dd');

    useEffect(() => {
        fetchData();
    }, [activeTab]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const collectionName = activeTab === 'IT' ? 'it_daily_reports' : 'mechanical_daily_reports';
            
            // Fetch employees for this department
            const empSnap = await getDocs(query(collection(db, 'employees'), where('department', '==', activeTab)));
            const empList = empSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            setEmployees(empList);

            // Fetch reports for today/recent
            const reportSnap = await getDocs(query(collection(db, collectionName), orderBy('date', 'desc')));
            const reportList = reportSnap.docs.map(d => ({ id: d.id, ...d.data() }));
            setReports(reportList);

            // Calculate Stats
            const totalScore = reportList.reduce((s, r) => s + (r.productivity_score || 0), 0);
            const totalHrs = reportList.reduce((s, r) => s + (r.edu_hours || r.mech_hours || 0) + (r.lasak_tech_hours || 0), 0);
            const avgScore = reportList.length > 0 ? (totalScore / reportList.length).toFixed(1) : 0;
            
            setStats({
                avgProductivity: avgScore,
                totalHours: totalHrs.toFixed(1),
                completionRate: reportList.length > 0 ? ((reportList.filter(r => r.task_status === 'Completed').length / reportList.length) * 100).toFixed(0) : 0
            });

        } catch (e) {
            console.error('Admin Dashboard Load Error:', e);
        } finally {
            setLoading(false);
        }
    };

    const approveReport = async (reportId) => {
        try {
            const collectionName = activeTab === 'IT' ? 'it_daily_reports' : 'mechanical_daily_reports';
            await setDoc(doc(db, collectionName, reportId), { status: 'Approved' }, { merge: true });
            setReports(reports.map(r => r.id === reportId ? { ...r, status: 'Approved' } : r));
        } catch (e) {
            console.error('Approval failed:', e.message);
        }
    };

    const handleExportWeekly = () => {
        const csv = 'Date,Staff,Department,Course,Students,Attended,Classes,Status,Score,Output\n' + 
            reports.filter(r => r.status === 'Approved').map(r => 
                `"${r.date}","${r.employee_name}","${r.department}","${r.course_name}",${r.total_students},${r.attended_students},"${r.completed_classes}/${r.scheduled_classes}","${r.task_status}",${r.productivity_score},"${(r.lasak_tech_work || r.output_details || '').replace(/"/g, '""')}"`
            ).join('\n');
        
        const blob = new Blob([csv], { type: 'text/csv' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `Operations_Weekly_Report_${activeTab}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
        link.click();
    };

    return (
        <div className="space-y-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
                <div>
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
                        <LayoutDashboard className="text-sky-500" size={32} />
                        Operations Manager
                    </h1>
                    <p className="text-slate-500 font-medium mt-1">Reviewing productivity & progress across technical teams</p>
                </div>
                <div className="flex bg-slate-100 p-1.5 rounded-2xl">
                    <button 
                        onClick={() => setActiveTab('IT')}
                        className={cn(
                            "px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2",
                            activeTab === 'IT' ? "bg-white text-sky-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                        )}
                    >
                        <Code size={18} /> IT Team
                    </button>
                    <button 
                        onClick={() => setActiveTab('Mechanical')}
                        className={cn(
                            "px-6 py-2.5 rounded-xl text-sm font-bold transition-all flex items-center gap-2",
                            activeTab === 'Mechanical' ? "bg-white text-orange-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
                        )}
                    >
                        <Settings size={18} /> Mechanical
                    </button>
                </div>
            </div>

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
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Completion Rate</p>
                        <p className="text-2xl font-black text-slate-900">{stats.completionRate}%</p>
                    </div>
                </div>
                <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm flex items-center gap-4">
                    <div className="p-4 bg-violet-50 text-violet-600 rounded-2xl">
                        <Clock size={24} />
                    </div>
                    <div>
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Total Work Hours</p>
                        <p className="text-2xl font-black text-slate-900">{stats.totalHours}h</p>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden">
                <div className="p-8 border-b border-slate-50 flex items-center justify-between">
                    <div>
                        <h2 className="text-xl font-black text-slate-800">Productivity Submissions</h2>
                        <p className="text-sm text-slate-400 font-medium">Click on a report to view details and approve</p>
                    </div>
                    <button 
                        onClick={handleExportWeekly}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-900 text-white rounded-xl font-bold text-xs hover:bg-slate-800 transition-all"
                    >
                        <Download size={14} /> Export Approved (CSV)
                    </button>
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
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Students (A/T)</th>
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Classes</th>
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Hours (M/T)</th>
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-center">Score</th>
                                    <th className="px-8 py-4 text-[10px] font-black text-slate-400 uppercase tracking-widest text-right">Approval Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-50">
                                {reports.map(report => (
                                    <tr key={report.id} className="hover:bg-slate-50/50 transition-colors group">
                                        <td className="px-8 py-4">
                                            <p className="font-bold text-slate-800 text-sm">{report.employee_name}</p>
                                            <p className="text-[10px] font-bold text-slate-400 uppercase">{report.date}</p>
                                        </td>
                                        <td className="px-8 py-4 text-center">
                                            <div className="flex flex-col items-center">
                                                <span className="text-sm font-black text-slate-700">{report.attended_students || 0} / {report.total_students || 0}</span>
                                                <span className="text-[8px] font-bold text-slate-400 uppercase">Attended</span>
                                            </div>
                                        </td>
                                        <td className="px-8 py-4 text-center">
                                            <div className="flex flex-col items-center">
                                                <span className="text-sm font-bold text-slate-600">{report.completed_classes || 0} / {report.scheduled_classes || 0}</span>
                                                <span className="text-[8px] font-bold text-slate-400 uppercase">Completed</span>
                                            </div>
                                        </td>
                                        <td className="px-8 py-4 text-center">
                                            <div className="flex gap-2 justify-center">
                                                <span className="px-2 py-1 bg-violet-50 text-violet-700 rounded-md text-[10px] font-black" title="Main Dept Hours">
                                                    {report.edu_hours || report.mech_hours || 0}h
                                                </span>
                                                <span className="px-2 py-1 bg-amber-50 text-amber-700 rounded-md text-[10px] font-black" title="Lasak Tech Hours">
                                                    {report.lasak_tech_hours || 0}h
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-8 py-4 text-center">
                                            <span className={cn(
                                                "text-sm font-black",
                                                report.productivity_score >= 8 ? "text-emerald-500" : 
                                                report.productivity_score <= 4 ? "text-rose-500" : "text-amber-500"
                                            )}>
                                                {report.productivity_score}
                                            </span>
                                        </td>
                                        <td className="px-8 py-4 text-right">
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
                                        </td>
                                    </tr>
                                ))}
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
