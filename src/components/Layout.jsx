import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import NotificationBell from './NotificationBell';
import { useAuth } from '../lib/auth';

const Layout = () => {
    const { role } = useAuth();
    const isAdmin = role === 'admin' || role === 'branch_admin' || role === 'manager';

    return (
        <div className="flex min-h-screen bg-gradient-to-br from-sky-600/40 via-sky-700/30 to-sky-900/40">
            {/* Sidebar */}
            <Sidebar role={role} />

            {/* Main Content Area */}
            <div className="flex-1 ml-72 flex flex-col">
                {/* Top Header Bar with Notification Bell */}
                {isAdmin && (
                    <div className="flex justify-end items-center px-8 pt-4 pb-0">
                        <NotificationBell />
                    </div>
                )}
                <main className="flex-1 p-8 pt-4">
                    <Outlet />
                </main>
            </div>
        </div>
    );
};

export default Layout;
