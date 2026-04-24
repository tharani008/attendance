import React, { useEffect, useState, useRef } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useNavigate } from 'react-router-dom';
import { Bell } from 'lucide-react';

const NotificationBell = () => {
    const [notifications, setNotifications] = useState([]);
    const [open, setOpen] = useState(false);
    const dropdownRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        // Listen for pending leave_requests in real time
        const leaveUnsub = onSnapshot(
            query(collection(db, 'leave_requests'), where('status', '==', 'pending')),
            (snap) => {
                const leaveNotifs = snap.docs.map(d => ({
                    id: d.id, type: 'leave', ...d.data()
                }));
                setNotifications(prev => {
                    const permNotifs = prev.filter(n => n.type === 'permission');
                    return [...leaveNotifs, ...permNotifs].sort(
                        (a, b) => new Date(b.created_at) - new Date(a.created_at)
                    );
                });
            },
            (err) => console.error('Leave listener error:', err)
        );

        // Listen for pending permission_requests in real time
        const permUnsub = onSnapshot(
            query(collection(db, 'permission_requests'), where('status', '==', 'pending')),
            (snap) => {
                const permNotifs = snap.docs.map(d => ({
                    id: d.id, type: 'permission', ...d.data()
                }));
                setNotifications(prev => {
                    const leaveNotifs = prev.filter(n => n.type === 'leave');
                    return [...leaveNotifs, ...permNotifs].sort(
                        (a, b) => new Date(b.created_at) - new Date(a.created_at)
                    );
                });
            },
            (err) => console.error('Permission listener error:', err)
        );

        return () => { leaveUnsub(); permUnsub(); };
    }, []);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (e) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
                setOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleNotificationClick = (notif) => {
        setOpen(false);
        navigate(notif.type === 'leave' ? '/admin/leaves' : '/admin/permissions');
    };

    const count = notifications.length;

    return (
        <div ref={dropdownRef} className="relative">
            <button
                onClick={() => setOpen(!open)}
                className="relative p-2 rounded-full hover:bg-white/20 transition-colors text-white"
                title="Notifications"
            >
                <Bell size={22} />
                {count > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center border-2 border-white shadow animate-pulse">
                        {count > 9 ? '9+' : count}
                    </span>
                )}
            </button>

            {open && (
                <div className="absolute right-0 top-12 w-80 bg-white rounded-2xl shadow-2xl border border-slate-100 z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-100 flex justify-between items-center bg-sky-50">
                        <h3 className="font-bold text-sky-900 text-sm">Pending Requests</h3>
                        <span className="text-xs text-sky-600 font-medium">{count} pending</span>
                    </div>

                    {count === 0 ? (
                        <div className="p-6 text-center text-slate-400 text-sm">
                            <Bell size={32} className="mx-auto mb-2 opacity-30" />
                            No pending requests
                        </div>
                    ) : (
                        <div className="max-h-80 overflow-y-auto divide-y divide-slate-50">
                            {notifications.map((notif) => (
                                <button
                                    key={`${notif.type}-${notif.id}`}
                                    onClick={() => handleNotificationClick(notif)}
                                    className="w-full text-left px-4 py-3 hover:bg-sky-50/70 transition-colors"
                                >
                                    <div className="flex items-start gap-3">
                                        <span className={`mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border ${
                                            notif.type === 'leave'
                                                ? 'bg-amber-50 text-amber-700 border-amber-100'
                                                : 'bg-purple-50 text-purple-700 border-purple-100'
                                        }`}>
                                            {notif.type === 'leave' ? 'Leave' : 'Permission'}
                                        </span>
                                        <div className="flex-1 min-w-0">
                                            <p className="text-sm font-medium text-slate-800 truncate">
                                                {notif.type === 'leave'
                                                    ? `${notif.leave_type || 'Leave'} request`
                                                    : `Permission on ${notif.date || ''}`}
                                            </p>
                                            <p className="text-xs text-slate-400 truncate mt-0.5">{notif.reason}</p>
                                            <p className="text-[10px] text-slate-300 mt-0.5">
                                                {notif.created_at ? new Date(notif.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' }) : ''}
                                            </p>
                                        </div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="px-4 py-2 border-t border-slate-100 bg-slate-50">
                        <button
                            onClick={() => { setOpen(false); navigate('/admin/leaves'); }}
                            className="text-xs text-sky-600 hover:text-sky-800 font-medium mr-4"
                        >
                            View Leaves →
                        </button>
                        <button
                            onClick={() => { setOpen(false); navigate('/admin/permissions'); }}
                            className="text-xs text-sky-600 hover:text-sky-800 font-medium"
                        >
                            View Permissions →
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};

export default NotificationBell;
