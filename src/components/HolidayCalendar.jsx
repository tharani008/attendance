import React, { useState, useEffect } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, getDay, addMonths, subMonths } from 'date-fns';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Plus } from 'lucide-react';

const HolidayCalendar = ({ holidays, onDateClick, isAdmin, initialDate }) => {
    const [currentDate, setCurrentDate] = useState(initialDate || new Date());

    useEffect(() => {
        if (initialDate) {
            setCurrentDate(initialDate);
        }
    }, [initialDate]);


    const nextMonth = () => setCurrentDate(addMonths(currentDate, 1));
    const prevMonth = () => setCurrentDate(subMonths(currentDate, 1));

    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    const days = eachDayOfInterval({ start: monthStart, end: monthEnd });
    const startDay = getDay(monthStart); // 0 = Sunday

    const getDayContent = (day) => {
        const dateStr = format(day, 'yyyy-MM-dd');
        const monthDay = dateStr.substring(5); // "MM-DD"
        
        const dayHolidays = holidays.filter(h => 
            h.date === dateStr || 
            (h.isRecurring && h.date.substring(5) === monthDay)
        );
        const isToday = isSameDay(day, new Date());

        return {
            holidays: dayHolidays,
            isToday
        };
    };

    return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
            {/* Calendar Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
                <h2 className="text-lg font-bold text-slate-700 flex items-center gap-2">
                    <CalendarIcon className="text-sky-500" size={20} />
                    {format(currentDate, 'MMMM yyyy')}
                </h2>
                <div className="flex gap-2">
                    <button onClick={prevMonth} className="p-2 hover:bg-slate-50 rounded-full text-slate-500 transition-colors">
                        <ChevronLeft size={20} />
                    </button>
                    <button onClick={() => setCurrentDate(new Date())} className="text-sm font-medium text-sky-600 hover:text-sky-700 px-3 py-2 hover:bg-sky-50 rounded-lg transition-colors">
                        Today
                    </button>
                    <button onClick={nextMonth} className="p-2 hover:bg-slate-50 rounded-full text-slate-500 transition-colors">
                        <ChevronRight size={20} />
                    </button>
                </div>
            </div>

            {/* Days Header */}
            <div className="grid grid-cols-7 bg-slate-50/50 border-b border-slate-100">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
                    <div key={day} className="py-3 text-center text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        {day}
                    </div>
                ))}
            </div>

            {/* Calendar Grid */}
            <div className="grid grid-cols-7 auto-rows-[100px] divide-x divide-y divide-slate-100 bg-slate-50/20">
                {/* Empty slots */}
                {Array.from({ length: startDay }).map((_, i) => (
                    <div key={`empty-${i}`} className="bg-slate-50/30" />
                ))}

                {days.map(day => {
                    const { holidays: dayHolidays, isToday } = getDayContent(day);
                    const isWeekend = getDay(day) === 0; // Sunday

                    return (
                        <div
                            key={day.toString()}
                            onClick={() => isAdmin && onDateClick && onDateClick(day)}
                            className={`
                                relative p-2 group transition-colors
                                ${isAdmin ? 'cursor-pointer hover:bg-sky-50/30' : ''}
                                ${isToday ? 'bg-blue-50/30' : ''}
                                ${isWeekend ? 'bg-slate-50/50' : ''}
                            `}
                        >
                            <div className="flex justify-between items-start">
                                <span className={`
                                    text-xs font-semibold w-6 h-6 flex items-center justify-center rounded-full
                                    ${isToday ? 'bg-blue-600 text-white shadow-sm' : isWeekend ? 'text-red-400' : 'text-slate-400'}
                                `}>
                                    {format(day, 'd')}
                                </span>

                                {isAdmin && (
                                    <button className="opacity-0 group-hover:opacity-100 text-sky-500 hover:text-sky-700 transition-opacity">
                                        <Plus size={14} />
                                    </button>
                                )}
                            </div>

                            <div className="mt-1 flex flex-col gap-1 overflow-y-auto max-h-[60px] custom-scrollbar">
                                {dayHolidays.map(h => (
                                    <div
                                        key={h.id}
                                        className="text-[10px] font-medium px-1.5 py-0.5 rounded border bg-red-50 text-red-700 border-red-100 truncate shadow-sm"
                                        title={h.name}
                                    >
                                        {h.name}
                                    </div>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default HolidayCalendar;
