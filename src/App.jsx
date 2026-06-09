import React, { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './lib/auth';
import ErrorBoundary from './components/ErrorBoundary';

// Lazy load all pages for better performance
const Login = lazy(() => import('./pages/Login'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const EmployeeDashboard = lazy(() => import('./pages/EmployeeDashboard'));
const Employees = lazy(() => import('./pages/Employees'));
const Attendance = lazy(() => import('./pages/Attendance'));
const Leaves = lazy(() => import('./pages/Leaves'));
const Permissions = lazy(() => import('./pages/Permissions'));
const Reports = lazy(() => import('./pages/Reports'));
const Payroll = lazy(() => import('./pages/Payroll'));
const HolidayManagement = lazy(() => import('./pages/HolidayManagement'));
const EmployeeHolidays = lazy(() => import('./pages/EmployeeHolidays'));
const Devices = lazy(() => import('./pages/Devices'));
const Branches = lazy(() => import('./pages/Branches'));
const BranchDetail = lazy(() => import('./pages/BranchDetail'));
const DeviceDetail = lazy(() => import('./pages/DeviceDetail'));
const SalesReport = lazy(() => import('./pages/SalesReport'));
const SalesAdminDashboard = lazy(() => import('./pages/SalesAdminDashboard'));
const UnifiedProductivityReport = lazy(() => import('./pages/UnifiedProductivityReport'));
const ITReport = lazy(() => import('./pages/ITReport'));
const MechanicalReport = lazy(() => import('./pages/MechanicalReport'));
const CivilReport = lazy(() => import('./pages/CivilReport'));
const OperationsAdminDashboard = lazy(() => import('./pages/OperationsAdminDashboard'));
const StaffDocuments = lazy(() => import('./pages/StaffDocuments'));
const CandidatePortal = lazy(() => import('./pages/CandidatePortal'));
const AdminCandidates = lazy(() => import('./pages/AdminCandidates'));

// Loading fallback component
const PageLoader = () => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
    <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mb-4"></div>
    <div className="text-slate-500 font-medium animate-pulse text-sm">Loading...</div>
  </div>
);

const AuthRedirector = () => {
  const { user, role, loading } = useAuth();

  React.useEffect(() => {
    if (user && !loading) {
      console.log('--- SECURITY DIAGNOSTICS ---');
      console.log('User UID:', user.uid || 'null');
      console.log('User Email:', user.email || 'null');
      console.log('App Role:', role || 'null');
      
      // Test read to see if security rules allow this UID to read its own profile
      import('firebase/firestore').then(({ getDoc, doc }) => {
        import('./lib/firebase').then(({ db }) => {
          getDoc(doc(db, 'employees', user.uid))
            .then(d => {
              if (d.exists()) {
                console.log('SUCCESS: Employee document found for this UID!');
                console.log('Doc Status:', d.data().status || 'active');
              } else {
                console.error('ERROR: No document found matching UID:', user.uid);
              }
            })
            .catch(err => {
              console.error('FIREBASE PERMISSION ERROR:', err.code, err.message);
            });
        });
      });
    }
  }, [user, loading, role]);

  if (loading) return <div className="min-h-screen flex items-center justify-center">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (role === 'sales_team') return <Navigate to="/admin/sales" replace />;
  if (role === 'superadmin' || role === 'admin' || role === 'branch_admin' || role === 'manager') return <Navigate to="/admin/dashboard" replace />;
  return <Navigate to="/employee/dashboard" replace />;
};

function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <Router>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/apply" element={<CandidatePortal />} />

              {/* Admin Routes */}
              <Route path="/admin" element={
                <ProtectedRoute allowedRoles={['superadmin', 'admin', 'manager', 'branch_admin', 'sales_team']}>
                  <Layout />
                </ProtectedRoute>
              }>
                <Route path="dashboard" element={<AdminDashboard />} />
                <Route path="employees" element={<Employees />} />
                <Route path="employees/:id/dashboard" element={<EmployeeDashboard />} />
                <Route path="attendance" element={<Attendance />} />
                <Route path="leaves" element={<Leaves />} />
                <Route path="permissions" element={<Permissions />} />
                <Route path="holidays" element={<HolidayManagement />} />
                <Route path="devices" element={<Devices />} />
                <Route path="devices/:id" element={<DeviceDetail />} />
                <Route path="branches" element={<Branches />} />
                <Route path="branches/:id" element={<BranchDetail />} />
                <Route path="reports" element={<Reports />} />
                <Route path="sales" element={<SalesAdminDashboard />} />
                <Route path="operations" element={<OperationsAdminDashboard />} />
                <Route path="documents" element={<StaffDocuments />} />
                <Route path="candidates" element={<AdminCandidates />} />

                <Route path="payroll" element={<Payroll />} />
                <Route index element={<Navigate to="dashboard" replace />} />
              </Route>

              {/* Employee Routes */}
              <Route path="/employee" element={
                <ProtectedRoute allowedRoles={['employee', 'superadmin', 'admin', 'manager', 'branch_admin']}>
                  <Layout />
                </ProtectedRoute>
              }>
                <Route path="dashboard" element={<EmployeeDashboard />} />
                <Route path="attendance" element={<Attendance />} />
                <Route path="leaves" element={<Leaves />} />
                <Route path="permissions" element={<Permissions />} />
                <Route path="holidays" element={<EmployeeHolidays />} />
                <Route path="documents" element={<StaffDocuments />} />
                <Route path="sales-report" element={<SalesReport />} />
                <Route path="it-report" element={<UnifiedProductivityReport />} />
                <Route path="mechanical-report" element={<UnifiedProductivityReport />} />
                <Route path="civil-report" element={<UnifiedProductivityReport />} />
                <Route index element={<Navigate to="dashboard" replace />} />
              </Route>

              {/* Default route based on authentication status and role */}
              <Route path="/" element={
                <AuthRedirector />
              } />
            </Routes>
          </Suspense>
        </Router>

      </AuthProvider>
    </ErrorBoundary>
  );
}

export default App;
