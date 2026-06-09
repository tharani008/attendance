import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

const ProtectedRoute = ({ children, allowedRoles }) => {
    const { user, role, loading } = useAuth();

    if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;

    if (!user) return <Navigate to="/login" replace />;

    if (role === 'sales_team') {
        const path = window.location.pathname;
        if (path !== '/admin/sales' && path !== '/admin/sales/') {
            return <Navigate to="/admin/sales" replace />;
        }
    }

    if (allowedRoles && !allowedRoles.includes(role)) {
        // If user is admin/manager/branch_admin, they are allowed to see employee routes too
        const isAdmin = role === 'superadmin' || role === 'admin' || role === 'branch_admin' || role === 'manager';
        if (isAdmin && allowedRoles.includes('employee')) {
            return children;
        }

        if (role === 'sales_team') return <Navigate to="/admin/sales" replace />;
        if (role === 'superadmin' || role === 'admin' || role === 'branch_admin' || role === 'manager') return <Navigate to="/admin/dashboard" replace />;
        if (role === 'employee') return <Navigate to="/employee/dashboard" replace />;
        return <Navigate to="/login" replace />;
    }

    return children;
};

export default ProtectedRoute;
