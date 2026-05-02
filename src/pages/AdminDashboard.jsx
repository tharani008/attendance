import React, { useEffect, useState } from 'react';
import { Users, CheckCircle, XCircle, Clock, TrendingUp } from 'lucide-react';
import { collection, query, where, getDocs, getCountFromServer } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../lib/auth';

const AdminDashboard = () => {
    const { role, branchId } = useAuth();
    const [stats, setStats] = useState([
        { title: 'Total Employees', value: '-', icon: Users, color: 'text-sky-600', bg: 'bg-sky-50', trend: 'Updating...' },
        { title: 'Present Today', value: '-', icon: CheckCircle, color: 'text-sky-600', bg: 'bg-sky-50', trend: 'Updating...' },
        { title: 'Absent Today', value: '-', icon: XCircle, color: 'text-red-500', bg: 'bg-red-50', trend: 'Updating...' },
        { title: 'Late Arrivals', value: '-', icon: Clock, color: 'text-amber-500', bg: 'bg-amber-50', trend: 'Updating...' },
    ]);

    useEffect(() => {
        fetchStats();
    }, [role, branchId]);

    const fetchStats = async () => {
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const todayISO = today.toISOString();

            // 1. Total Employees count
            let empQuery = collection(db, 'employees');
            let empConstraints = [];
            if (role === 'branch_admin' && branchId) {
                empConstraints.push(where('branch_id', '==', branchId));
            }
            const empCountSnap = await getCountFromServer(
                empConstraints.length > 0
                    ? query(empQuery, ...empConstraints)
                    : empQuery
            );
            const totalEmployees = empCountSnap.data().count;

            // 2. Attendance Logs for Today
            let logsConstraints = [where('timestamp', '>=', todayISO)];
            if (role === 'branch_admin' && branchId) {
                logsConstraints.push(where('branch_id', '==', branchId));
            }
            const logsSnap = await getDocs(query(collection(db, 'attendance_logs'), ...logsConstraints));
            const logs = logsSnap.docs.map(d => d.data());

            // Process Logs
            const presentUserIds = new Set();
            let lateCount = 0;

            logs.forEach(log => {
                if (log && log.punch_type === 'check_in') {
                    presentUserIds.add(log.device_user_id);
                    const checkInTime = new Date(log.timestamp);
                    if (checkInTime instanceof Date && !isNaN(checkInTime) && checkInTime.getHours() >= 10) {
                        lateCount++;
                    }
                }
            });

            const presentCount = presentUserIds.size;
            const total = Math.max(0, totalEmployees || 0);
            const absentCount = Math.max(0, total - presentCount);
            const attendanceRate = total > 0 ? Math.round((presentCount / total) * 100) : 0;

            setStats([
                { title: 'Total Employees', value: total, icon: Users, color: 'text-sky-600', bg: 'bg-sky-50', trend: 'Registered' },
                { title: 'Present Today', value: presentCount, icon: CheckCircle, color: 'text-sky-600', bg: 'bg-sky-50', trend: `${attendanceRate}% Rate` },
                { title: 'Absent Today', value: absentCount, icon: XCircle, color: 'text-red-500', bg: 'bg-red-50', trend: 'Not Checked In' },
                { title: 'Late Arrivals', value: lateCount, icon: Clock, color: 'text-amber-500', bg: 'bg-amber-50', trend: 'After 10:00 AM' },
            ]);

        } catch (error) {
            console.error('Error fetching dashboard stats:', error);
            setStats(prev => prev.map(s => ({ ...s, trend: 'Error loading' })));
        }
    };

    return (
        <div className="space-y-6 md:space-y-8">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:justify-between md:items-end gap-4">
                <div>
                    <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight">Dashboard Overview</h1>
                    <p className="text-slate-500 mt-1 md:mt-2 text-sm md:base">Welcome back, {role === 'superadmin' ? 'Superadmin' : role === 'branch_admin' ? 'Branch Admin' : 'Admin'}. Here's what's happening today.</p>
                </div>
                <div className="flex items-center">
                    <span className="text-xs md:text-sm text-sky-700 font-medium bg-sky-50 px-3 md:px-4 py-1.5 md:py-2 rounded-full shadow-sm border border-sky-100 flex items-center">
                        <span className="w-2 h-2 bg-sky-500 rounded-full mr-2 animate-pulse"></span>
                        {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                    </span>
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {(stats || []).map((stat, index) => {
                    const Icon = stat.icon;
                    return (
                        <div key={index} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 hover:shadow-lg transition-all duration-300 group hover:-translate-y-1">
                            <div className="flex justify-between items-start">
                                <div className={`p-3 rounded-xl ${stat.bg} group-hover:scale-110 transition-transform duration-200`}>
                                    {Icon && <Icon className={stat.color} size={24} />}
                                </div>
                                <span className="inline-flex items-center text-xs font-semibold text-sky-700 bg-sky-50 px-2 py-1 rounded-full">
                                    <TrendingUp size={12} className="mr-1" />
                                    {stat.trend}
                                </span>
                            </div>
                            <div className="mt-4">
                                <h3 className="text-slate-500 text-sm font-medium">{stat.title}</h3>
                                <p className="text-3xl font-bold text-slate-800 mt-1 tracking-tight">{stat.value}</p>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default AdminDashboard;
