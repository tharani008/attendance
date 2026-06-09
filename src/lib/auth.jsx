import React, { createContext, useContext, useEffect, useState } from 'react';
import {
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signOut,
    sendPasswordResetEmail,
} from 'firebase/auth';
import { doc, getDoc, setDoc, query, collection, where, getDocs } from 'firebase/firestore';
import { auth, db } from './firebase';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null);
    const [role, setRole] = useState(null);
    const [branchId, setBranchId] = useState(null);
    const [department, setDepartment] = useState(null);
    const [loading, setLoading] = useState(true);
    const [initialized, setInitialized] = useState(false);

    useEffect(() => {
        const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
            setUser(firebaseUser ?? null);

            if (firebaseUser) {
                setLoading(true);
                fetchUserRole(firebaseUser.uid, firebaseUser.email);
            } else {
                setRole(null);
                setBranchId(null);
                setDepartment(null);
                setLoading(false);
                setInitialized(true);
            }
        });

        return () => unsubscribe();
    }, []);

    const fetchUserRole = async (userId, email) => {
        try {
            // Check for Superadmin/Admin by email first
            const normalizedEmail = email?.toLowerCase().trim();
            if (normalizedEmail === 'md@lasak.in') {
                setRole('superadmin');
                setBranchId(null);
                setDepartment(null);
                console.log(`[AUTH] Superadmin detected: ${email}`);
                if (userId) await syncAdminData(userId);
                return;
            }

            if (['elavarasan.lasak@gmail.com', 'karthi.lasak@gmail.com'].includes(normalizedEmail)) {
                setRole('admin');
                console.log(`[AUTH] Admin detected via email: ${email}`);
                if (userId) await syncAdminData(userId);
                return;
            }

            // Helper to fetch branch/dept for hardcoded admins
            async function syncAdminData(uid) {
                const docRef = doc(db, 'employees', uid);
                const docSnap = await getDoc(docRef);
                if (docSnap.exists()) {
                    const empData = docSnap.data();
                    setBranchId(empData.branch_id || null);
                    setDepartment(empData.department || null);
                }
            }

            if (userId) {
                const docRef = doc(db, 'employees', userId);
                const docSnap = await getDoc(docRef);

                if (!docSnap.exists()) {
                    // Fallback: Link record via backend API to bypass Firestore client permission rules
                    if (email) {
                        try {
                            const apiBase = import.meta.env.VITE_API_URL || 'http://localhost:8081';
                            const finalBase = window.location.hostname === 'attendance.lasak.in' ? '' : apiBase;
                            
                            const linkRes = await fetch(`${finalBase}/api/link-uid`, {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ email: email.toLowerCase().trim(), uid: userId })
                            });
                            
                            if (linkRes.ok) {
                                const linkData = await linkRes.json();
                                console.log('[AUTH] Successfully linked UID via backend:', linkData);
                                
                                // Re-fetch the document now that it has been linked
                                const newDocSnap = await getDoc(docRef);
                                if (newDocSnap.exists()) {
                                    const empData = newDocSnap.data();
                                    setRole(empData.role || 'employee');
                                    setBranchId(empData.branch_id || null);
                                    setDepartment(empData.department || null);
                                    return;
                                }
                            }
                        } catch (linkErr) {
                            console.error('[AUTH] Failed to link UID via backend:', linkErr);
                        }
                    }
                    setRole('employee');
                    setBranchId(null);
                    setDepartment(null);
                } else {
                    const empData = docSnap.data();
                    setRole(empData.role || 'employee');
                    setBranchId(empData.branch_id || null);
                    setDepartment(empData.department || null);
                }
            } else {
                setRole(null);
                setBranchId(null);
                setDepartment(null);
            }
        } catch (error) {
            console.error('Error fetching user role:', error);
            setRole('employee');
            setBranchId(null);
            setDepartment(null);
        } finally {
            setLoading(false);
            setInitialized(true);
        }
    };

    const login = async (email, password) => {
        const result = await signInWithEmailAndPassword(auth, email, password);
        return result;
    };

    const signup = async (email, password) => {
        const result = await createUserWithEmailAndPassword(auth, email, password);
        return result;
    };

    const logout = async () => {
        await signOut(auth);
        setRole(null);
        setUser(null);
    };

    const resetPassword = async (email) => {
        await sendPasswordResetEmail(auth, email);
    };

    return (
        <AuthContext.Provider value={{ user, role, branchId, department, login, signup, logout, resetPassword, loading, initialized }}>
            {!initialized && loading ? (
                <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
                    <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                    <p className="text-slate-500 text-sm font-medium">Initializing...</p>
                </div>
            ) : (

                children
            )}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    return useContext(AuthContext);
};
