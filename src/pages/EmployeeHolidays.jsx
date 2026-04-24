import React, { useEffect, useState } from 'react';
import { collection, query, orderBy, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import HolidayCalendar from '../components/HolidayCalendar';
import { Calendar } from 'lucide-react';

const EmployeeHolidays = () => {
    const [holidays, setHolidays] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchHolidays();
    }, []);

    const fetchHolidays = async () => {
        setLoading(true);
        try {
            const snap = await getDocs(query(collection(db, 'holidays'), orderBy('date', 'asc')));
            setHolidays(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (error) {
            console.error('Error fetching holidays:', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-5xl mx-auto space-y-6">
            <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
                <Calendar className="text-sky-600" />
                Holiday Calendar
            </h1>

            <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                <div className="mb-4">
                    <p className="text-slate-500">View upcoming holidays and events.</p>
                </div>

                {loading ? (
                    <div className="text-center py-12 text-slate-400">Loading calendar...</div>
                ) : (
                    <HolidayCalendar
                        holidays={holidays}
                        isAdmin={false}
                    />
                )}
            </div>
        </div>
    );
};

export default EmployeeHolidays;
