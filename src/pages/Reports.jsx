
import React, { useState } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { Download, FileText } from 'lucide-react';
import { useAuth } from '../lib/auth';

const Reports = () => {
    const { role, branchId } = useAuth();
    const [loading, setLoading] = useState(false);
    const [reportType, setReportType] = useState('attendance');
    const [dateRange, setDateRange] = useState({
        start: format(startOfMonth(new Date()), 'yyyy-MM-dd'),
        end: format(endOfMonth(new Date()), 'yyyy-MM-dd')
    });

    const generateReport = async () => {
        setLoading(true);
        try {
            let data = [];
            let fileName = '';

            if (reportType === 'attendance') {
                const startISO = new Date(dateRange.start).toISOString();
                const endISO = new Date(dateRange.end + 'T23:59:59').toISOString();
                let constraints = [where('timestamp', '>=', startISO), where('timestamp', '<=', endISO), orderBy('timestamp')];
                if (role === 'branch_admin' && branchId) constraints.push(where('branch_id', '==', branchId));

                const logsSnap = await getDocs(query(collection(db, 'attendance_logs'), ...constraints));
                const logs = logsSnap.docs.map(d => d.data());

                // Fetch employees for name lookup
                let empConstraints = [];
                if (role === 'branch_admin' && branchId) empConstraints.push(where('branch_id', '==', branchId));
                const empSnap = await getDocs(empConstraints.length > 0 ? query(collection(db, 'employees'), ...empConstraints) : collection(db, 'employees'));
                const empMap = {};
                empSnap.docs.forEach(d => { const e = d.data(); empMap[e.device_user_id] = e.name; });

                data = logs.map(l => ({
                    employeeId: l.device_user_id,
                    name: empMap[l.device_user_id] || 'Unknown',
                    date: format(new Date(l.timestamp), 'yyyy-MM-dd'),
                    time: new Date(l.timestamp),
                    type: l.punch_type.toLowerCase()
                }));

                // Group by Employee + Date
                const grouped = {};
                data.forEach(log => {
                    const key = `${log.employeeId}_${log.date}`;
                    if (!grouped[key]) {
                        grouped[key] = {
                            Name: log.name,
                            Date: log.date,
                            'Check In': null,
                            'Check Out': null,
                            firstTime: null,
                            lastTime: null
                        };
                    }
                    
                    const timeStr = format(log.time, 'HH:mm:ss');
                    if (!grouped[key].firstTime || log.time < grouped[key].firstTime) {
                        grouped[key].firstTime = log.time;
                        grouped[key]['Check In'] = timeStr;
                    }
                    if (!grouped[key].lastTime || log.time > grouped[key].lastTime) {
                        grouped[key].lastTime = log.time;
                        grouped[key]['Check Out'] = timeStr;
                    }
                });

                data = Object.values(grouped).map(row => {
                    const diff = row.lastTime - row.firstTime;
                    const hours = (diff / (1000 * 60 * 60)).toFixed(2);
                    return {
                        Employee: row.Name,
                        Date: row.Date,
                        'Check In': row['Check In'],
                        'Check Out': row['Check Out'],
                        'Total Hours': hours > 0 ? hours : '0.00'
                    };
                }).sort((a, b) => b.Date.localeCompare(a.Date) || a.Employee.localeCompare(b.Employee));

                fileName = `attendance_summary_${dateRange.start}_to_${dateRange.end}.csv`;
                
                const totalDays = Object.keys(grouped).length;
                const uniqueEmployees = new Set(data.map(d => d.Employee)).size;
                
                downloadCSV(data, fileName, 'DAILY ATTENDANCE REPORT', {
                    "Total Unique Employees": uniqueEmployees,
                    "Total Punch Records": data.length
                });
                return;
            } else if (reportType === 'productivity') {
                // Fetch from all department collections
                const collections = ['it_daily_reports', 'mechanical_daily_reports', 'civil_daily_reports'];
                let allReports = [];

                for (const colName of collections) {
                    const q = query(
                        collection(db, colName),
                        where('date', '>=', dateRange.start),
                        where('date', '<=', dateRange.end)
                    );
                    const snap = await getDocs(q);
                    allReports = [...allReports, ...snap.docs.map(d => ({ ...d.data(), source: colName }))];
                }

                data = allReports.map(r => ({
                    Date: r.date || '',
                    Employee: r.employee_name || '',
                    Department: r.department || '',
                    Course: r.course_name || '',
                    'Total Students': r.total_students || 0,
                    'Attended Students': r.attended_students || 0,
                    'Dept Hours': (r.edu_hours || r.mech_hours || r.civil_hours || 0),
                    'Lasak Tech Hours': r.lasak_tech_hours || 0,
                    'Total Hours': (r.edu_hours || r.mech_hours || r.civil_hours || 0) + (r.lasak_tech_hours || 0),
                    'Daily Report / Tech Work': (r.lasak_tech_work || '').replace(/\n/g, ' '),
                    Score: r.productivity_score || 0,
                    Status: r.status || 'Pending'
                })).sort((a, b) => b.Date.localeCompare(a.Date));
                
                fileName = `productivity_report_${dateRange.start}_to_${dateRange.end}.csv`;
                
                const totalReports = data.length;
                const totalHours = data.reduce((sum, row) => sum + (row['Total Hours'] || 0), 0);
                const avgScore = totalReports > 0 ? (data.reduce((sum, row) => sum + (row.Score || 0), 0) / totalReports).toFixed(1) : 0;
                
                downloadCSV(data, fileName, 'DAILY PRODUCTIVITY REPORT', {
                    "Total Reports Submitted": totalReports,
                    "Total Hours Logged": totalHours.toFixed(2),
                    "Average Score": avgScore
                });
                return;
            } else {
                let constraints = [where('from_date', '>=', dateRange.start), where('from_date', '<=', dateRange.end)];
                const leavesSnap = await getDocs(query(collection(db, 'leave_requests'), ...constraints));
                let leavesData = leavesSnap.docs.map(d => ({ id: d.id, ...d.data() }));

                // Enrich with employee info
                const empSnap = await getDocs(collection(db, 'employees'));
                const empCache = {};
                empSnap.docs.forEach(d => { empCache[d.id] = d.data(); });

                if (role === 'branch_admin' && branchId) {
                    leavesData = leavesData.filter(l => empCache[l.employee_id]?.branch_id === branchId);
                }

                data = leavesData.map(l => ({
                    Employee: empCache[l.employee_id]?.name || 'Unknown',
                    Type: l.leave_type, From: l.from_date, To: l.to_date,
                    Reason: l.reason, Status: l.status
                }));
                fileName = `leave_report_${dateRange.start}_to_${dateRange.end}.csv`;
                
                downloadCSV(data, fileName, 'LEAVE REQUESTS REPORT', {
                    "Total Requests": data.length
                });
                return;
            }

        } catch (error) {
            console.error('Error generating report:', error);
            alert('Error generating report');
        } finally {
            setLoading(false);
        }
    };

    const downloadCSV = (data, fileName, reportTitle, summaryStats = {}) => {
        if (!data.length) { alert('No data to export'); return; }
        
        let csvContent = `"${reportTitle.toUpperCase()} TEMPLATE"\n`;
        csvContent += `"Date Range:","${dateRange.start} to ${dateRange.end}","","Generated On:","${new Date().toLocaleDateString()}"\n`;
        
        const statKeys = Object.keys(summaryStats);
        for (let i = 0; i < statKeys.length; i++) {
            csvContent += `"${statKeys[i]}:","${summaryStats[statKeys[i]]}"\n`;
        }
        
        csvContent += `\n`; // Empty row to separate summary from table
        
        const headers = Object.keys(data[0]);
        csvContent += [headers.join(','), ...data.map(row => headers.map(f => {
            let val = row[f];
            if (val === null || val === undefined) val = '';
            return `"${String(val).replace(/"/g, '""')}"`;
        }).join(','))].join('\n');
        
        // Add BOM for Excel UTF-8 encoding
        const bom = '\uFEFF';
        const blob = new Blob([bom + csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url); link.setAttribute('download', fileName);
        link.style.visibility = 'hidden'; document.body.appendChild(link);
        link.click(); document.body.removeChild(link);
    };

    return (
        <div className="space-y-8">
            <div className="flex justify-between items-end">
                <div>
                    <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Generate Reports</h1>
                    <p className="text-slate-500 mt-2">Export attendance and leave data for analysis.</p>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                    <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100">
                        <h3 className="text-lg font-bold text-slate-800 mb-6">Report Configuration</h3>
                        <div className="space-y-8">
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wider">Select Report Type</label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {[
                                        { id: 'attendance', label: 'Attendance Report', desc: 'Daily punch-in/out logs and totals.', icon: FileText, color: 'sky' },
                                        { id: 'leaves', label: 'Leave Report', desc: 'Approved and pending leave requests.', icon: FileText, color: 'amber' },
                                        { id: 'productivity', label: 'Productivity Report', desc: 'Educational and technical work summaries.', icon: Download, color: 'indigo' }
                                    ].map(type => (
                                        <button 
                                            key={type.id} 
                                            onClick={() => setReportType(type.id)} 
                                            className={`group relative p-6 rounded-xl border-2 text-left transition-all duration-200 overflow-hidden ${reportType === type.id ? `border-${type.color}-500 bg-${type.color}-50/50` : 'border-slate-100 bg-white hover:border-slate-200'}`}
                                        >
                                            <div className={`p-2 rounded-lg w-fit mb-4 transition-colors ${reportType === type.id ? `bg-${type.color}-500 text-white shadow-md` : `bg-slate-100 text-slate-500 group-hover:bg-${type.color}-100 group-hover:text-${type.color}-600`}`}>
                                                <type.icon size={24} />
                                            </div>
                                            <h4 className={`font-bold text-lg mb-1 ${reportType === type.id ? `text-${type.color}-900` : 'text-slate-700'}`}>{type.label}</h4>
                                            <p className="text-sm text-slate-500">{type.desc}</p>
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-slate-700 mb-4 uppercase tracking-wider">Date Range</label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                    <div className="relative group"><label className="absolute -top-2.5 left-3 bg-white px-1 text-xs font-semibold text-sky-600">From</label><input type="date" value={dateRange.start} onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })} className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-sky-500 transition-colors bg-transparent font-medium text-slate-700" /></div>
                                    <div className="relative group"><label className="absolute -top-2.5 left-3 bg-white px-1 text-xs font-semibold text-sky-600">To</label><input type="date" value={dateRange.end} onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })} className="w-full px-4 py-3 border-2 border-slate-200 rounded-xl focus:outline-none focus:border-sky-500 transition-colors bg-transparent font-medium text-slate-700" /></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div className="space-y-6">
                    <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white p-8 rounded-2xl shadow-lg relative overflow-hidden">
                        <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-sky-500 rounded-full opacity-20 blur-3xl"></div>
                        <h3 className="text-lg font-bold mb-4 relative z-10">Ready to Export?</h3>
                        <p className="text-slate-300 mb-8 relative z-10 text-sm leading-relaxed">
                            You are about to generate a <strong>{reportType}</strong> report from <br />
                            <span className="font-mono text-sky-300">{dateRange.start}</span> to <span className="font-mono text-sky-300">{dateRange.end}</span>.
                        </p>
                        <button onClick={generateReport} disabled={loading} className="w-full bg-sky-500 hover:bg-sky-400 text-white font-bold py-4 rounded-xl transition-all shadow-lg flex items-center justify-center space-x-3 disabled:opacity-50 group relative z-10">
                            {loading ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div> : <><Download size={20} className="group-hover:-translate-y-1 transition-transform" /><span>Download CSV</span></>}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Reports;
