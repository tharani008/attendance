import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';

const Login = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [isSignUp, setIsSignUp] = useState(false);
    const [error, setError] = useState(null);
    const [message, setMessage] = useState(null);
    const [loading, setLoading] = useState(false);
    const [isReset, setIsReset] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const navigate = useNavigate();
    const { login, signup, resetPassword, user, role, logout } = useAuth();

    // Auto-redirect if logged in
    React.useEffect(() => {
        if (user && role) {
            if (role === 'admin' || role === 'manager') {
                navigate('/admin/dashboard');
            } else {
                navigate('/employee/dashboard');
            }
        }
    }, [user, role, navigate]);

    const handleAuth = async (e) => {
        e.preventDefault();
        setError(null);
        setMessage(null);
        setLoading(true);

        try {
            if (isReset) {
                if (!email) {
                    throw new Error("Please enter your email to reset the password.");
                }
                await resetPassword(email);
                setMessage('Check your email for the password reset link!');
                setIsReset(false);
            } else if (isSignUp) {
                // To avoid "Missing or insufficient permissions" when querying firestore unauthenticated,
                // we first authenticate the user by signing them up.
                await signup(email, password);
                
                // Now they are authenticated, we can check if they are in the employees collection.
                const q = query(collection(db, 'employees'), where('email', '==', email.toLowerCase()));
                const snapshot = await getDocs(q);

                if (snapshot.empty) {
                    await logout();
                    throw new Error("Your email is not registered in our system. Please contact your administrator to be added as an employee first.");
                }

                setMessage('Account created successfully! You are now Signed In.');
                setIsSignUp(false);
            } else {
                await login(email, password);
                // useEffect will handle redirect once role is loaded
            }
        } catch (err) {
            console.error('Auth Error:', err);
            let errorMsg = err.message || 'An unknown error occurred';

            // Firebase-specific error codes
            if (err.code === 'auth/user-not-found') {
                errorMsg = isReset ? 'If this email is registered, a password reset link has been sent.' : 'Invalid email or password. Please try again.';
            } else if (err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
                errorMsg = 'Invalid email or password. Please try again.';
            } else if (err.code === 'auth/email-already-in-use') {
                errorMsg = 'This email is already registered. Please sign in instead.';
            } else if (err.code === 'auth/too-many-requests') {
                errorMsg = 'Too many failed attempts. Please try again later.';
            } else if (err.code === 'auth/network-request-failed') {
                errorMsg = '⚠️ Connection Error: Failed to reach Firebase. Please check your internet connection.';
            }

            // For security, do not reveal if email exists during reset
            if (isReset && err.code === 'auth/user-not-found') {
                setMessage('If this email is registered, a password reset link has been sent.');
                setError(null);
                setIsReset(false);
            } else {
                setError(errorMsg);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-[#F0F9FF] p-4 font-sans">
            <div className="w-full max-w-[380px] bg-white rounded-[2.5rem] p-8 shadow-2xl shadow-sky-100/50 relative overflow-hidden flex flex-col items-center text-center">

                {/* Illustration Area */}
                <div className="relative w-48 h-48 mb-8 mt-4 flex items-center justify-center">
                    <div className="absolute inset-0 bg-sky-50 rounded-full scale-90"></div>
                    <div className="absolute inset-0 border border-dashed border-sky-200 rounded-full animate-spin-slow" style={{ animationDuration: '20s' }}></div>

                    {/* Logo Composition */}
                    <div className="relative z-10">
                        <div className="bg-white p-6 rounded-[2rem] shadow-xl border border-sky-50 transform hover:scale-105 transition-transform duration-500">
                            <img src="/logo.png" alt="VS Logo" className="w-24 h-24 object-contain animate-float" />
                        </div>
                    </div>
                </div>

                {/* Text Content */}
                <h1 className="text-2xl font-bold text-slate-800 mb-2 tracking-tight">
                    {isReset ? 'Reset Password' : 'Admin Portal'}
                </h1>
                <p className="text-slate-400 text-xs leading-relaxed mb-6 max-w-[280px] uppercase tracking-widest font-semibold">
                    {isReset ? 'Enter your email to receive a reset link' : 'Management & Payroll System'}
                </p>

                {/* Form */}
                <form onSubmit={handleAuth} className="w-full space-y-4">
                    {error && (
                        <div className="bg-red-50 text-red-500 text-xs p-3 rounded-xl mb-4 text-left">
                            {error}
                        </div>
                    )}

                    {message && (
                        <div className="bg-sky-50 text-sky-600 text-xs p-3 rounded-xl mb-4 text-left">
                            {message}
                        </div>
                    )}

                    <div className="relative group text-left">
                        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-sky-500/50 group-focus-within:text-sky-500 transition-colors">
                            <Mail size={18} />
                        </div>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Email"
                            className="w-full bg-slate-50 border-none rounded-2xl py-4 pl-12 pr-4 text-sm font-medium text-slate-700 placeholder:text-slate-400 focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all outline-none"
                            required
                        />
                    </div>

                    {!isReset && (
                        <div className="relative group text-left">
                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-sky-500/50 group-focus-within:text-sky-500 transition-colors">
                                <Lock size={18} />
                            </div>
                            <input
                                type={showPassword ? "text" : "password"}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Password"
                                className="w-full bg-slate-50 border-none rounded-2xl py-4 pl-12 pr-12 text-sm font-medium text-slate-700 placeholder:text-slate-400 focus:ring-2 focus:ring-sky-500/20 focus:bg-white transition-all outline-none"
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-sky-500 transition-colors"
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    )}

                    {!isReset && !isSignUp && (
                        <div className="flex justify-end pr-2">
                            <button
                                type="button"
                                onClick={() => { setIsReset(true); setError(null); setMessage(null); }}
                                className="text-[10px] font-bold text-slate-400 hover:text-sky-600 uppercase tracking-widest transition-colors"
                            >
                                Forgot Password?
                            </button>
                        </div>
                    )}

                    <div className="pt-4 pb-2 flex justify-center">
                        <button
                            type="submit"
                            disabled={loading}
                            className="h-16 w-16 bg-[#0EA5E9] hover:bg-sky-500 rounded-full flex items-center justify-center text-white shadow-lg shadow-sky-200 transition-all transform hover:scale-110 active:scale-95 disabled:opacity-50 disabled:scale-100"
                        >
                            {loading ? (
                                <div className="w-6 h-6 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            ) : (
                                <ArrowRight size={28} />
                            )}
                        </button>
                    </div>
                </form>

                {/* Toggles */}
                <div className="flex flex-col space-y-3 mt-6">
                    {isReset ? (
                        <button
                            onClick={() => { setIsReset(false); setError(null); setMessage(null); }}
                            className="text-xs font-semibold text-slate-400 hover:text-sky-600 transition-colors uppercase tracking-wider"
                        >
                            Back to Login
                        </button>
                    ) : (
                        <button
                            onClick={() => { setIsSignUp(!isSignUp); setError(null); setMessage(null); }}
                            className="text-xs font-semibold text-slate-400 hover:text-sky-600 transition-colors uppercase tracking-wider"
                        >
                            {isSignUp ? "Already have an account? Sign In" : "Don't have an account? Sign Up"}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Login;
