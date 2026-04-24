import React, { useState, useEffect } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { DollarSign, Calendar, Printer, Info, Download } from 'lucide-react';
import { calculateEmployeePayroll } from '../utils/payroll';


const Payroll = () => {
    const [employees, setEmployees] = useState([]);
    const [loading, setLoading] = useState(true);
    const [selectedMonth, setSelectedMonth] = useState(format(new Date(), 'yyyy-MM'));

    useEffect(() => {
        fetchPayrollData();
    }, [selectedMonth]);

    const fetchPayrollData = async () => {
        setLoading(true);
        try {
            const empSnap = await getDocs(query(collection(db, 'employees'), orderBy('name')));
            const empData = empSnap.docs.map(d => ({ id: d.id, ...d.data() }));

            const holSnap = await getDocs(collection(db, 'holidays'));
            const allHolidays = holSnap.docs.map(d => d.data());
            
            const start = startOfMonth(new Date(selectedMonth));
            const end = endOfMonth(new Date(selectedMonth));

            const logSnap = await getDocs(query(
                collection(db, 'attendance_logs'),
                where('timestamp', '>=', start.toISOString()),
                where('timestamp', '<=', end.toISOString())
            ));
            const allLogs = logSnap.docs.map(d => d.data());

            const processedPayroll = empData.map(emp => {
                const empLogs = allLogs.filter(log => String(log.device_user_id) === String(emp.device_user_id));
                const results = calculateEmployeePayroll(emp, empLogs, allHolidays, selectedMonth);
                return { ...emp, ...results };
            });

            setEmployees(processedPayroll);
        } catch (error) {
            console.error("Error fetching payroll:", error);
        } finally {
            setLoading(false);
        }
    };

    const handlePrint = () => {
        window.print();
    };

    const handleDownloadCSV = () => {
        if (employees.length === 0) return;

        // Define CSV Headers
        const headers = [
            'Employee Name',
            'Department',
            'Base Salary',
            'Salary Type',
            'Present Days',
            'Absent (LOP) Days',
            'Late/Early Deduction',
            'Lunch Penalty Deduction',
            'Punctuality Incentive',
            'Net Payout'
        ];

        // Map employee data to CSV rows
        const rows = employees.map(emp => [
            `"${emp.name}"`,
            `"${emp.department}"`,
            emp.baseSalary,
            emp.salary_type,
            emp.presentDays,
            emp.absentDays,
            Math.round(emp.shortfallDeduction || 0),
            Math.round(emp.lunchPenaltyDeduction || 0),
            emp.incentiveAmount || 0,
            Math.round(emp.finalSalary)
        ]);

        // Combine headers and rows
        const csvContent = [
            headers.join(','),
            ...rows.map(r => r.join(','))
        ].join('\n');

        // Create and trigger download
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        
        link.setAttribute('href', url);
        link.setAttribute('download', `Payroll_Report_${selectedMonth}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    return (
        <div>
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4 print:hidden">
                <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
                    <DollarSign className="text-sky-600" />
                    Payroll Management
                </h1>

                <div className="flex gap-3">
                    <div className="relative">
                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="month"
                            value={selectedMonth}
                            onChange={(e) => setSelectedMonth(e.target.value)}
                            className="pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500 text-slate-600"
                        />
                    </div>
                    <button
                        onClick={handleDownloadCSV}
                        className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
                        title="Download CSV"
                    >
                        <Download size={18} />
                        <span className="hidden sm:inline">Download CSV</span>
                    </button>
                    <button
                        onClick={handlePrint}
                        className="flex items-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-900 transition-colors"
                    >
                        <Printer size={18} />
                        <span className="hidden sm:inline">Print Report</span>
                    </button>
                </div>
            </div>

            {/* Payroll Summary Cards */}
            {!loading && employees.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 print:hidden">
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm">
                        <div className="text-slate-500 text-xs font-medium uppercase mb-1">Total Gross Salary</div>
                        <div className="text-2xl font-bold text-slate-800">₹{employees.reduce((sum, e) => sum + e.baseSalary, 0).toLocaleString()}</div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-l-4 border-l-red-500">
                        <div className="text-slate-500 text-xs font-medium uppercase mb-1">Total Deductions (LOP/Late)</div>
                        <div className="text-2xl font-bold text-red-600">-₹{Math.round(employees.reduce((sum, e) => {
                            const lopRate = e.salary_type === 'Monthly' ? (e.baseSalary / e.totalDaysInMonth) : 0;
                            const lopDeduction = e.chargeableLeaves * lopRate;
                            return sum + lopDeduction + e.shortfallDeduction + e.lunchPenaltyDeduction;
                        }, 0)).toLocaleString()}</div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm border-l-4 border-l-sky-500">
                        <div className="text-slate-500 text-xs font-medium uppercase mb-1">Total Punctuality Increments</div>
                        <div className="text-2xl font-bold text-sky-600">+₹{employees.reduce((sum, e) => sum + e.incentiveAmount, 0).toLocaleString()}</div>
                    </div>
                    <div className="bg-white p-4 rounded-xl border border-slate-800 shadow-sm bg-slate-800 text-white">
                        <div className="text-slate-300 text-xs font-medium uppercase mb-1">Net Payout</div>
                        <div className="text-2xl font-bold text-white">₹{employees.reduce((sum, e) => sum + e.finalSalary, 0).toLocaleString()}</div>
                    </div>
                </div>
            )}

            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden print:shadow-none print:border-none">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 border-b border-slate-200">
                                <th className="p-4 font-semibold text-slate-700 text-sm">Employee</th>
                                <th className="p-4 font-semibold text-slate-700 text-sm">Base Salary</th>
                                <th className="p-4 font-semibold text-slate-700 text-sm text-center">Attendance</th>
                                <th className="p-4 font-semibold text-slate-700 text-sm text-center">Deductions</th>
                                <th className="p-4 font-semibold text-slate-700 text-sm text-right">Calculated Pay</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan="5" className="p-8 text-center text-slate-400">Calculating payroll...</td>
                                </tr>
                            ) : employees.length === 0 ? (
                                <tr>
                                    <td colSpan="5" className="p-8 text-center text-slate-400">No employees found.</td>
                                </tr>
                            ) : (
                                employees.map((emp) => (
                                    <tr key={emp.id} className="border-b border-slate-50 hover:bg-slate-50/50">
                                        <td className="p-4">
                                            <div className="font-medium text-slate-900">{emp.name}</div>
                                            <div className="text-xs text-slate-500">{emp.department}</div>
                                        </td>
                                        <td className="p-4 text-slate-600">
                                            ₹{emp.baseSalary.toLocaleString()}
                                            <span className="text-xs text-slate-400 ml-1">({emp.salary_type})</span>
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="text-sm">
                                                <span className="text-sky-600 font-medium">{emp.presentDays} P</span> /
                                                <span className="text-red-500 font-medium ml-1">{emp.absentDays} LOP</span>
                                                {emp.sundaysNotWorked > 0 && <span className="text-amber-500 font-medium ml-1">({emp.sundaysNotWorked} S)</span>}
                                                {emp.holidaysNotWorked > 0 && <span className="text-blue-500 font-medium ml-1">({emp.holidaysNotWorked} H)</span>}
                                            </div>
                                            <div className="text-[10px] text-slate-400">
                                                Total Days: {emp.totalDaysInMonth} | Working: {emp.totalDaysInMonth - emp.totalHolidaysInMonth - emp.totalSundaysInMonth}
                                            </div>
                                            {emp.shortfallMinutes > 0 && (
                                                <div className="flex items-center justify-center gap-1 mt-1">
                                                    <div className="text-[10px] text-amber-600 font-medium uppercase tracking-tighter">
                                                        Shortfall: {(emp.shortfallMinutes / 60).toFixed(1)} hrs
                                                    </div>
                                                    <div
                                                        className="group relative cursor-help"
                                                        title={Object.entries(emp.shortfallBreakdown)
                                                            .map(([date, hrs]) => `${format(new Date(date), 'MMM dd')}: ${hrs.toFixed(1)}h`)
                                                            .join('\n')}
                                                    >
                                                        <Info size={10} className="text-amber-400 hover:text-amber-600 transition-colors" />

                                                        {/* Optional: Simple Custom CSS Tooltip */}
                                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block w-32 bg-slate-800 text-white text-[10px] p-2 rounded shadow-lg z-50 pointer-events-none">
                                                            <div className="font-bold border-b border-slate-700 pb-1 mb-1">Daily Breakdown</div>
                                                            {Object.entries(emp.shortfallBreakdown).map(([date, hrs]) => (
                                                                <div key={date} className="flex justify-between">
                                                                    <span>{format(new Date(date), 'MMM dd')}</span>
                                                                    <span>{hrs.toFixed(1)}h</span>
                                                                </div>
                                                            ))}
                                                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-800"></div>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                            {emp.lunchPenaltyMinutes > 0 && (
                                                <div className="flex items-center justify-center gap-1 mt-1">
                                                    <div className="text-[10px] text-orange-600 font-medium uppercase tracking-tighter">
                                                        Lunch Penalty: {(emp.lunchPenaltyMinutes / 60).toFixed(1)} hrs
                                                    </div>
                                                    <div
                                                        className="group relative cursor-help"
                                                        title={Object.entries(emp.lunchPenaltyBreakdown)
                                                            .map(([date, hrs]) => `${format(new Date(date), 'MMM dd')}: ${hrs.toFixed(1)}h`)
                                                            .join('\n')}
                                                    >
                                                        <Info size={10} className="text-orange-400 hover:text-orange-600 transition-colors" />

                                                        {/* Tooltip */}
                                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block w-32 bg-slate-800 text-white text-[10px] p-2 rounded shadow-lg z-50 pointer-events-none">
                                                            <div className="font-bold border-b border-slate-700 pb-1 mb-1">Lunch Penalties</div>
                                                            {Object.entries(emp.lunchPenaltyBreakdown).map(([date, hrs]) => (
                                                                <div key={date} className="flex justify-between">
                                                                    <span>{format(new Date(date), 'MMM dd')}</span>
                                                                    <span>{hrs.toFixed(1)}h</span>
                                                                </div>
                                                            ))}
                                                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-800"></div>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="flex flex-col items-center gap-1">
                                                {emp.salary_type === 'Monthly' && (
                                                    <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${emp.chargeableLeaves > 0 ? 'bg-red-50 text-red-700 border-red-100' : 'bg-green-50 text-green-700 border-green-100'}`}>
                                                        {emp.chargeableLeaves > 0 ? `-${emp.chargeableLeaves} Days` : 'No Day LOP'}
                                                    </span>
                                                )}
                                                {emp.shortfallDeduction > 0 && (
                                                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100">
                                                        -₹{Math.round(emp.shortfallDeduction)} (Late/Early)
                                                    </span>
                                                )}
                                                {emp.lunchPenaltyDeduction > 0 && (
                                                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-100">
                                                        -₹{Math.round(emp.lunchPenaltyDeduction)} (Lunch)
                                                    </span>
                                                )}
                                                {emp.incentiveAmount > 0 && (
                                                    <div className="group relative">
                                                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-100 flex items-center gap-1 cursor-help">
                                                            +₹{emp.incentiveAmount} (Punctuality Increments)
                                                            <Info size={10} />
                                                        </span>
                                                        {/* Incentive Tooltip */}
                                                        <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block w-40 bg-slate-800 text-white text-[10px] p-2 rounded shadow-lg z-50 pointer-events-none">
                                                            <div className="font-bold border-b border-slate-700 pb-1 mb-1">Daily Punctuality Credits</div>
                                                            {Object.entries(emp.incentiveBreakdown).map(([date, amount]) => (
                                                                <div key={date} className="flex justify-between">
                                                                    <span>{format(new Date(date), 'MMM dd')}</span>
                                                                    <span>₹{amount}</span>
                                                                </div>
                                                            ))}
                                                            <div className="text-[9px] text-slate-400 mt-1 border-t border-slate-700 pt-1">₹10 per on-time punch</div>
                                                            <div className="absolute top-full left-1/2 -translate-x-1/2 border-8 border-transparent border-t-slate-800"></div>
                                                        </div>
                                                    </div>
                                                )}
                                                {emp.salary_type === 'Monthly' && (
                                                    <span className="text-[10px] text-slate-400">
                                                        (Allowed: {emp.allowedLeaves})
                                                    </span>
                                                )}
                                                {emp.salary_type === 'Daily' && !emp.shortfallDeduction && !emp.incentiveAmount && (
                                                    <span className="text-xs text-slate-400">-</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="group relative inline-block">
                                                <div className="font-bold text-slate-800 text-lg cursor-help">
                                                    ₹{emp.finalSalary.toLocaleString()}
                                                </div>
                                                {/* Calculation Detail Tooltip */}
                                                <div className="absolute top-0 right-full mr-3 hidden group-hover:block w-48 bg-slate-900 text-white text-[11px] p-3 rounded-lg shadow-xl z-50 pointer-events-none">
                                                    <div className="font-bold border-b border-slate-700 pb-2 mb-2 text-sky-400">Calculation Breakdown</div>
                                                    <div className="space-y-1.5">
                                                        <div className="flex justify-between">
                                                            <span>Base Salary</span>
                                                            <span>₹{emp.baseSalary.toLocaleString()}</span>
                                                        </div>
                                                        {emp.chargeableLeaves > 0 && (
                                                            <div className="flex justify-between text-red-400">
                                                                <span>LOP ({emp.chargeableLeaves} days)</span>
                                                                <span>-₹{Math.round(emp.chargeableLeaves * (emp.baseSalary / emp.totalDaysInMonth)).toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {emp.shortfallDeduction > 0 && (
                                                            <div className="flex justify-between text-red-400">
                                                                <span>Late/Early Penalty</span>
                                                                <span>-₹{Math.round(emp.shortfallDeduction).toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {emp.lunchPenaltyDeduction > 0 && (
                                                            <div className="flex justify-between text-red-400">
                                                                <span>Lunch Penalty</span>
                                                                <span>-₹{Math.round(emp.lunchPenaltyDeduction).toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        {emp.incentiveAmount > 0 && (
                                                            <div className="flex justify-between text-green-400 font-bold">
                                                                <span>Punctuality Increments</span>
                                                                <span>+₹{emp.incentiveAmount.toLocaleString()}</span>
                                                            </div>
                                                        )}
                                                        <div className="pt-2 mt-2 border-t border-slate-700 flex justify-between font-bold text-white text-xs">
                                                            <span>Net Salary</span>
                                                            <span>₹{emp.finalSalary.toLocaleString()}</span>
                                                        </div>
                                                    </div>
                                                    <div className="absolute top-4 left-full border-8 border-transparent border-l-slate-900"></div>
                                                </div>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                        {/* Totals Row */}
                        {!loading && employees.length > 0 && (
                            <tfoot className="bg-slate-50 font-bold text-slate-800">
                                <tr>
                                    <td className="p-4" colSpan="3">Total Payroll Cost</td>
                                    <td className="p-4 text-right text-sky-700 text-lg">
                                        ₹{employees.reduce((sum, emp) => sum + emp.finalSalary, 0).toLocaleString()}
                                    </td>
                                    <td className="print:hidden"></td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>
            </div>

            <div className="hidden print:block mt-8 text-center text-slate-500 text-sm">
                <p>Generated on {format(new Date(), 'PPP')} • AttendancePro System</p>
            </div>
        </div>
    );
};

export default Payroll;
