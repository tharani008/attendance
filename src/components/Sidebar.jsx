import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Users, LogOut, ClipboardList, Calendar, BarChart, BarChart2, DollarSign, Clock, Monitor, MapPin, TrendingUp, Menu, X, Code, Settings, Hammer, Compass, BookOpen, FileText } from 'lucide-react';
import { cn } from '../lib/utils';
import { useAuth } from '../lib/auth';

const Sidebar = ({ role = 'admin', isOpen, setIsOpen }) => {
    const { logout, user, department } = useAuth();
    const isAdminView = role === 'superadmin' || role === 'admin' || role === 'manager' || role === 'branch_admin' || role === 'sales_team';
    const isSalesMarketing = ['Sales and Marketing', 'Sales & Marketing', 'Sales', 'Marketing', 'Sales and Executive Manager', 'Sales & Executive Manager', 'Sales and Executive', 'Sales & Executive', 'Sales and Marketing Manager', 'Sales & Marketing Manager'].includes(department);
    const isIT = ['IT', 'IT Department', 'Information Technology'].includes(department);
    const isMechanical = ['Mechanical', 'Mechanical Department'].includes(department) || ['elavarasan.lasak@gmail.com', 'karthi.lasak@gmail.com'].includes(user?.email?.toLowerCase());
    const isCivil = ['Civil', 'Civil Department'].includes(department);

    const links = role === 'sales_team' ? [
        { path: '/admin/sales', icon: TrendingUp, label: 'Sales & Marketing' }
    ] : (isAdminView ? [
        { path: '/admin/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { path: '/admin/employees', icon: Users, label: 'Employees' },
        ...(role === 'admin' || role === 'superadmin' ? [{ path: '/admin/candidates', icon: Users, label: 'Candidates' }] : []),
        ...(role === 'admin' || role === 'superadmin' ? [{ path: '/admin/documents', icon: FileText, label: 'Staff Documents' }] : []),
        ...(role === 'branch_admin' || role === 'manager' ? [{ path: '/employee/documents', icon: FileText, label: 'My Documents' }] : []),
        { path: '/admin/attendance', icon: ClipboardList, label: 'Attendance' },
        { path: '/admin/leaves', icon: Calendar, label: 'Leaves' },
        { path: '/admin/permissions', icon: Clock, label: 'Permissions' },
        { path: '/admin/holidays', icon: Calendar, label: 'Holidays' },
        { path: '/admin/payroll', icon: DollarSign, label: 'Payroll' },
        { path: '/admin/reports', icon: BarChart, label: 'Reports' },
        ...(role === 'admin' || role === 'superadmin' || ((role === 'manager' || role === 'branch_admin') && isSalesMarketing) ? [{ path: '/admin/sales', icon: TrendingUp, label: 'Sales & Marketing' }] : []),
        ...(role === 'admin' || role === 'superadmin' ? [{ path: '/admin/operations', icon: BarChart2, label: 'Productivity Tracker' }] : []),
        
        // Individual Report for Admins
        ...(role === 'admin' || role === 'superadmin' || ((isIT || isMechanical || isCivil) && !isSalesMarketing) ? [{ path: '/employee/it-report', icon: BookOpen, label: 'My Daily Progress' }] : []),

        { path: '/admin/branches', icon: MapPin, label: 'Branches' },
        { path: '/admin/devices', icon: Monitor, label: 'Devices' },
    ] : [
        { path: '/employee/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
        { path: '/employee/attendance', icon: ClipboardList, label: 'My Attendance' },
        { path: '/employee/leaves', icon: Calendar, label: 'My Leaves' },
        { path: '/employee/permissions', icon: Clock, label: 'My Permissions' },
        { path: '/employee/holidays', icon: Calendar, label: 'Holidays' },
        { path: '/employee/documents', icon: FileText, label: 'My Documents' },
        ...(isSalesMarketing ? [{ path: '/employee/sales-report', icon: TrendingUp, label: 'Sales Report' }] : []),
        
        // Productivity Tracker (Consolidated)
        { path: '/employee/it-report', icon: BookOpen, label: 'Daily Progress Report' },
        
        ...(!isSalesMarketing && !isIT && !isMechanical && !isCivil ? [{ path: '/employee/dashboard', icon: ClipboardList, label: 'Daily Reports' }] : []),
    ]);

    const closeSidebarOnMobile = () => {
        if (window.innerWidth < 1024) {
            setIsOpen(false);
        }
    };

    return (
        <>
            {/* Backdrop for mobile */}
            <div
                className={cn(
                    "fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[45] lg:hidden transition-opacity duration-300",
                    isOpen ? "opacity-100" : "opacity-0 pointer-events-none"
                )}
                onClick={() => setIsOpen(false)}
            />

            <div className={cn(
                "flex font-sans flex-col h-screen w-72 bg-white text-slate-800 fixed left-0 top-0 shadow-xl z-50 border-r border-sky-100 transition-transform duration-300 lg:translate-x-0",
                isOpen ? "translate-x-0" : "-translate-x-full"
            )}>
                {/* Logo Section */}
                <div className="p-8 border-b border-sky-50 flex items-center space-x-3">
                    <img src="/logo.png" alt="Logo" className="h-10 w-10 object-contain rounded-xl" />
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-sky-900">Lasak Tracker</h1>
                        <p className="text-xs text-sky-500 font-bold tracking-[0.2em] uppercase">
                            {isAdminView ? (role === 'admin' ? 'Admin Portal' : role === 'branch_admin' ? 'Branch Portal' : role === 'sales_team' ? 'Sales Team Portal' : 'Manager Portal') : 'Employee Portal'}
                        </p>
                    </div>
                </div>

                {/* Navigation Links */}
                <nav className="flex-1 p-4 space-y-2 overflow-y-auto mt-4">
                    {user?.email && (
                        <div className="px-4 mb-6 py-2 bg-sky-50/50 rounded-xl border border-sky-100/50">
                            <p className="text-[10px] font-bold text-sky-600 uppercase tracking-widest mb-1 opacity-70">Logged in as</p>
                            <p className="text-xs font-semibold text-slate-600 truncate" title={user.email}>{user.email}</p>
                        </div>
                    )}
                    <p className="px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Menu</p>
                    {links.map((link) => {
                        const Icon = link.icon;
                        return (
                            <NavLink
                                key={link.path}
                                to={link.path}
                                onClick={closeSidebarOnMobile}
                                className={({ isActive }) =>
                                    cn(
                                        "flex items-center space-x-3 px-4 py-3.5 rounded-xl transition-all duration-200 group relative overflow-hidden",
                                        isActive
                                            ? "bg-sky-50 text-sky-700 shadow-sm translate-x-1 font-semibold"
                                            : "text-slate-500 hover:bg-sky-50/50 hover:text-sky-600 hover:translate-x-1"
                                    )
                                }
                            >
                                {({ isActive }) => (
                                    <>
                                        <Icon size={20} className={cn(
                                            "transition-colors",
                                            isActive ? "text-sky-600" : "text-slate-400 group-hover:text-sky-500"
                                        )} />
                                        <span className="tracking-wide">{link.label}</span>
                                        {isActive && (
                                            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-sky-500 rounded-l-full" />
                                        )}
                                    </>
                                )}
                            </NavLink>
                        );
                    })}
                </nav>

                {/* User/Logout Section */}
                <div className="p-6 border-t border-sky-50 bg-sky-50/30">
                    <button
                        onClick={() => {
                            closeSidebarOnMobile();
                            logout();
                        }}
                        className="flex items-center space-x-3 text-slate-500 hover:text-red-500 hover:bg-white transition-all w-full px-4 py-3 rounded-xl group shadow-sm hover:shadow-md border border-transparent hover:border-red-100"
                    >
                        <div className="p-2 bg-white rounded-lg group-hover:bg-red-50 text-slate-400 group-hover:text-red-500 transition-colors shadow-sm">
                            <LogOut size={18} />
                        </div>
                        <span className="font-medium group-hover:translate-x-1 transition-transform">Sign Out</span>
                    </button>
                </div>
            </div>
        </>
    );
};

export default Sidebar;
