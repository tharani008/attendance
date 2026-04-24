import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, addDoc, updateDoc, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { format, parseISO } from 'date-fns';
import { Calendar, Trash2, Plus, Upload, FileUp } from 'lucide-react';
import ICAL from 'ical.js';
import Holidays from 'date-holidays';
import HolidayCalendar from '../components/HolidayCalendar';

const HolidayManagement = () => {
    const [holidays, setHolidays] = useState([]);
    const [loading, setLoading] = useState(true);
    const [newHoliday, setNewHoliday] = useState({ date: '', name: '', isRecurring: true });
    const [isImporting, setIsImporting] = useState(false);
    const [viewMode, setViewMode] = useState('calendar');
    const [currentCalendarDate, setCurrentCalendarDate] = useState(new Date());

    useEffect(() => { fetchHolidays(); }, []);

    const getManualTNHolidays = (year) => {
        if (year === 2026) return [
            { date: '2026-01-15', name: 'Pongal', isRecurring: false }, 
            { date: '2026-01-16', name: 'Thiruvalluvar Day', isRecurring: false },
            { date: '2026-01-17', name: 'Uzhavar Thirunal', isRecurring: false }, 
            { date: '2026-03-21', name: 'Ramzan (Id-ul-Fitr)', isRecurring: false },
            { date: '2026-04-03', name: 'Good Friday', isRecurring: false },
            { date: '2026-04-14', name: 'Tamil New Year / Dr. Ambedkar Birthday', isRecurring: false }, 
            { date: '2026-05-27', name: 'Bakrid (Id-ul-Adha)', isRecurring: false },
            { date: '2026-07-26', name: 'Muharram', isRecurring: false },
            { date: '2026-09-05', name: 'Krishna Jayanthi', isRecurring: false },
            { date: '2026-09-14', name: 'Vinayagar Chaturthi', isRecurring: false }, 
            { date: '2026-09-30', name: 'Milad-un-Nabi', isRecurring: false },
            { date: '2026-10-20', name: 'Ayudha Puja', isRecurring: false }, 
            { date: '2026-10-21', name: 'Vijaya Dashami', isRecurring: false }, 
            { date: '2026-11-08', name: 'Deepavali', isRecurring: false },
            { date: '2026-12-25', name: 'Christmas', isRecurring: true }
        ];
        if (year === 2027) return [
            { date: '2027-01-15', name: 'Pongal', isRecurring: false }, 
            { date: '2027-01-16', name: 'Thiruvalluvar Day', isRecurring: false },
            { date: '2027-01-17', name: 'Uzhavar Thirunal', isRecurring: false }, 
            { date: '2027-03-10', name: 'Ramzan (Id-ul-Fitr)', isRecurring: false },
            { date: '2027-03-26', name: 'Good Friday', isRecurring: false },
            { date: '2027-04-14', name: 'Tamil New Year / Dr. Ambedkar Birthday', isRecurring: false }, 
            { date: '2027-05-17', name: 'Bakrid (Id-ul-Adha)', isRecurring: false },
            { date: '2027-07-16', name: 'Muharram', isRecurring: false },
            { date: '2027-08-24', name: 'Krishna Jayanthi', isRecurring: false },
            { date: '2027-09-04', name: 'Vinayagar Chaturthi', isRecurring: false }, 
            { date: '2027-09-19', name: 'Milad-un-Nabi', isRecurring: false },
            { date: '2027-10-09', name: 'Ayudha Puja', isRecurring: false }, 
            { date: '2027-10-10', name: 'Vijaya Dashami', isRecurring: false }, 
            { date: '2027-10-29', name: 'Deepavali', isRecurring: false }
        ];
        return [];
    };

    const fetchHolidays = async () => {
        setLoading(true);
        try {
            const snap = await getDocs(query(collection(db, 'holidays'), orderBy('date', 'asc')));
            const fetchedHolidays = snap.docs.map(d => ({ id: d.id, ...d.data() }));
            setHolidays(fetchedHolidays);

            const currentYear = new Date().getFullYear();
            const hasCurrentYearHolidays = fetchedHolidays.some(h => h.date.startsWith(String(currentYear)));
            if (!hasCurrentYearHolidays && fetchedHolidays.length === 0) {
                await generateHolidaysForYear(currentYear);
            }
        } catch (error) {
            console.error('Error fetching holidays:', error);
        } finally {
            setLoading(false);
        }
    };

    const generateHolidaysForYear = async (year) => {
        try {
            const hd = new Holidays('IN', 'TN');
            const holidaysList = hd.getHolidays(year);
            if (!holidaysList || holidaysList.length === 0) return;

            const publicHolidays = holidaysList.filter(h => h.type === 'public');
            let formatted = publicHolidays.map(h => ({ date: format(new Date(h.start), 'yyyy-MM-dd'), name: h.name }));
            formatted = [...formatted, ...getManualTNHolidays(year)];

            // Deduplicate by date+name
            const seen = new Set();
            const unique = formatted.filter(h => {
                const key = `${h.date}_${h.name}`;
                if (seen.has(key)) return false;
                seen.add(key);
                return true;
            });

            await Promise.all(unique.map(h => addDoc(collection(db, 'holidays'), h)));
            await fetchHolidays();
        } catch (err) {
            console.error("Auto-generation failed:", err);
        }
    };

    const handleAddHoliday = async (e) => {
        e && e.preventDefault();
        try {
            const docRef = await addDoc(collection(db, 'holidays'), newHoliday);
            setHolidays([...holidays, { id: docRef.id, ...newHoliday }].sort((a, b) => new Date(a.date) - new Date(b.date)));
            setNewHoliday({ date: '', name: '', isRecurring: true });
            alert('Holiday added!');
        } catch (error) {
            alert('Error adding holiday: ' + error.message);
        }
    };

    const handleDateClick = (date) => {
        setNewHoliday({ ...newHoliday, date: format(date, 'yyyy-MM-dd') });
    };

    const handleFileUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        setIsImporting(true);
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const jcalData = ICAL.parse(event.target.result);
                const comp = new ICAL.Component(jcalData);
                const vevents = comp.getAllSubcomponents('vevent');
                const newHolidays = vevents.map(vevent => {
                    const ev = new ICAL.Event(vevent);
                    return ev.summary && ev.startDate ? { date: format(ev.startDate.toJSDate(), 'yyyy-MM-dd'), name: ev.summary } : null;
                }).filter(Boolean);

                if (newHolidays.length === 0) { alert('No events found.'); return; }
                await Promise.all(newHolidays.map(h => addDoc(collection(db, 'holidays'), h)));
                alert(`Successfully imported ${newHolidays.length} holidays!`);
                fetchHolidays();
            } catch (error) {
                alert('Error importing file: ' + error.message);
            } finally {
                setIsImporting(false);
                e.target.value = '';
            }
        };
        reader.readAsText(file);
    };

    const handleDeleteHoliday = async (id) => {
        if (!window.confirm('Are you sure?')) return;
        try {
            await deleteDoc(doc(db, 'holidays', id));
            setHolidays(holidays.filter(h => h.id !== id));
        } catch (error) {
            console.error('Error deleting holiday:', error);
        }
    };

    const handleDeleteAll = async () => {
        if (!window.confirm('Are you sure you want to DELETE ALL holidays? This cannot be undone.')) return;
        setLoading(true);
        try {
            const snap = await getDocs(collection(db, 'holidays'));
            await Promise.all(snap.docs.map(d => deleteDoc(doc(db, 'holidays', d.id))));
            setHolidays([]);
            alert('All holidays have been deleted.');
        } catch (error) {
            alert('Error deleting holidays: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    const handleLoadDefaults = async () => {
        const yearInput = window.prompt('Enter the year to load holidays for:', new Date().getFullYear());
        if (!yearInput) return;
        const year = parseInt(yearInput);
        if (isNaN(year) || year < 2000 || year > 2100) { alert('Please enter a valid year.'); return; }
        setLoading(true);
        try {
            const hd = new Holidays('IN', 'TN');
            const holidaysList = hd.getHolidays(year);
            const publicHolidays = holidaysList.filter(h => h.type === 'public');
            if (publicHolidays.length === 0) { alert(`No public holidays found for ${year}.`); return; }
            let formatted = publicHolidays.map(h => ({ date: format(new Date(h.start), 'yyyy-MM-dd'), name: h.name }));
            const manualExtras = getManualTNHolidays(year);
            if (manualExtras.length > 0) formatted = [...formatted, ...manualExtras];
            await Promise.all(formatted.map(h => addDoc(collection(db, 'holidays'), h)));
            alert(`Successfully added ${formatted.length} Tamil Nadu holidays for ${year}!`);
            setViewMode('calendar');
            setCurrentCalendarDate(new Date(year, 0, 1));
            fetchHolidays();
        } catch (error) {
            alert('Error adding default holidays: ' + error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-2">
                    <Calendar className="text-sky-600" /> Holiday Management
                </h1>
                <div className="flex gap-2">
                    <div className="bg-slate-100 p-1 rounded-lg flex">
                        <button onClick={() => setViewMode('calendar')} className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === 'calendar' ? 'bg-white shadow text-sky-600' : 'text-slate-500 hover:text-slate-700'}`}>Calendar</button>
                        <button onClick={() => setViewMode('list')} className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${viewMode === 'list' ? 'bg-white shadow text-sky-600' : 'text-slate-500 hover:text-slate-700'}`}>List</button>
                    </div>
                    <button onClick={handleLoadDefaults} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-sky-600 transition-colors shadow-sm"><FileUp size={18} /><span className="font-medium hidden md:inline">Load Defaults</span></button>
                    <button onClick={handleDeleteAll} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-red-200 text-red-600 hover:bg-red-50 transition-colors shadow-sm"><Trash2 size={18} /><span className="font-medium hidden md:inline">Delete All</span></button>
                    <div className="relative">
                        <input type="file" accept=".ics" id="ical-upload" className="hidden" onChange={handleFileUpload} disabled={isImporting} />
                        <label htmlFor="ical-upload" className={`flex items-center gap-2 px-4 py-2 rounded-lg cursor-pointer transition-colors shadow-sm h-full ${isImporting ? 'bg-slate-100 text-slate-400 cursor-not-allowed' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-sky-600'}`}>
                            {isImporting ? <span>Importing...</span> : <><Upload size={18} /><span className="font-medium hidden md:inline">Import .ics</span></>}
                        </label>
                    </div>
                </div>
            </div>

            <div className="grid md:grid-cols-12 gap-6">
                <div className="md:col-span-4 space-y-6">
                    <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 sticky top-4">
                        <h2 className="text-lg font-semibold text-slate-700 mb-4 flex items-center gap-2"><Plus size={18} className="text-sky-600" /> Add Holiday</h2>
                        <form onSubmit={handleAddHoliday} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-600 mb-1">Holiday Name</label>
                                <input type="text" required value={newHoliday.name} onChange={(e) => setNewHoliday({ ...newHoliday, name: e.target.value })} placeholder="e.g. Diwali" className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-600 mb-1">Date</label>
                                <input type="date" required value={newHoliday.date} onChange={(e) => setNewHoliday({ ...newHoliday, date: e.target.value })} className="w-full px-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500" />
                                <p className="text-xs text-slate-400 mt-1">Click on calendar to auto-fill</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <input 
                                    type="checkbox" 
                                    id="isRecurring"
                                    checked={newHoliday.isRecurring} 
                                    onChange={(e) => setNewHoliday({ ...newHoliday, isRecurring: e.target.checked })}
                                    className="w-4 h-4 text-sky-600 border-slate-300 rounded focus:ring-sky-500"
                                />
                                <label htmlFor="isRecurring" className="text-sm font-medium text-slate-700">Repeats every year</label>
                            </div>
                            <button type="submit" className="w-full flex items-center justify-center gap-2 bg-sky-600 hover:bg-sky-700 text-white py-2 rounded-lg transition-colors font-medium shadow-sm">
                                <Plus size={18} /> Add Holiday
                            </button>
                        </form>
                    </div>
                </div>
                <div className="md:col-span-8">
                    {viewMode === 'calendar' ? (
                        <HolidayCalendar holidays={holidays} onDateClick={handleDateClick} isAdmin={true} initialDate={currentCalendarDate} />
                    ) : (
                        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
                            <div className="p-4 border-b border-slate-50 bg-slate-50/50 flex justify-between items-center">
                                <h2 className="font-semibold text-slate-700">All Holidays</h2>
                                <span className="text-xs text-slate-400">Total: {holidays.length}</span>
                            </div>
                            <div className="overflow-y-auto max-h-[600px]">
                                {loading ? <p className="p-8 text-center text-slate-400">Loading...</p> : holidays.length === 0 ? <p className="p-8 text-center text-slate-400">No holidays added yet.</p> : (
                                    <table className="w-full text-left">
                                        <thead className="bg-slate-50 text-xs uppercase text-slate-400 sticky top-0">
                                            <tr><th className="px-6 py-3">Date</th><th className="px-6 py-3">Holiday</th><th className="px-6 py-3 text-right">Action</th></tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {holidays.map((holiday) => (
                                                <tr key={holiday.id} className="hover:bg-slate-50/50">
                                                    <td className="px-6 py-4 text-slate-600 font-mono text-sm">
                                                        {format(parseISO(holiday.date), 'MMM dd, yyyy')}
                                                        {holiday.isRecurring && <span className="ml-2 text-[10px] bg-sky-50 text-sky-600 px-1.5 py-0.5 rounded-full border border-sky-100 uppercase font-bold tracking-tighter">Annual</span>}
                                                    </td>
                                                    <td className="px-6 py-4 font-medium text-slate-800">{holiday.name}</td>
                                                    <td className="px-6 py-4 text-right">
                                                        <button onClick={() => handleDeleteHoliday(holiday.id)} className="text-red-400 hover:text-red-600 p-2 rounded-lg hover:bg-red-50 transition-colors"><Trash2 size={16} /></button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default HolidayManagement;
