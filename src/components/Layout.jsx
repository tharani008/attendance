import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import NotificationBell from './NotificationBell';
import { useAuth } from '../lib/auth';
import { Menu, X } from 'lucide-react';

const Layout = () => {
    const { role } = useAuth();
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const isAdmin = role === 'admin' || role === 'branch_admin' || role === 'manager' || role === 'superadmin' || role === 'sales_team';

    const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

    return (
        <div className="flex min-h-screen bg-gradient-to-br from-sky-600/40 via-sky-700/30 to-sky-900/40 relative">
            {/* Mobile Sidebar Toggle */}
            <div className="lg:hidden fixed top-4 left-4 z-[60]">
                <button
                    onClick={toggleSidebar}
                    className="p-2 bg-white rounded-xl shadow-lg border border-sky-100 text-sky-600 hover:bg-sky-50 transition-colors"
                >
                    {isSidebarOpen ? <X size={24} /> : <Menu size={24} />}
                </button>
            </div>

            {/* Sidebar */}
            <Sidebar role={role} isOpen={isSidebarOpen} setIsOpen={setIsSidebarOpen} />

            {/* Main Content Area */}
            <div className="flex-1 flex flex-col transition-all duration-300 lg:ml-72">
                {/* Top Header Bar with Notification Bell */}
                {isAdmin && (
                    <div className="flex justify-end items-center px-4 md:px-8 pt-4 pb-0">
                        <NotificationBell />
                    </div>
                )}
                <main className="flex-1 p-4 md:p-8 pt-4 overflow-x-hidden">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default Layout;
