
import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight, X, Clock, Flame, Plus, Calendar as CalendarIcon } from 'lucide-react';
import { JournalEntry, MoodOption } from '../types';

interface MoodCalendarProps {
  entries: JournalEntry[];
  onDateClick: (date: Date, hasEntries: boolean) => void;
  onAddEntry: (date: Date) => void;
  moodOptions: MoodOption[];
}

const MoodCalendar: React.FC<MoodCalendarProps> = ({ entries, onDateClick, onAddEntry, moodOptions }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDayInfo, setSelectedDayInfo] = useState<{ date: Date; entries: JournalEntry[] } | null>(null);

  const daysInMonth = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const days = new Date(year, month + 1, 0).getDate();
    const firstDay = new Date(year, month, 1).getDay();
    return { days, firstDay, year, month };
  }, [currentDate]);

  // Map entries to dates (YYYY-MM-DD)
  const entriesByDate = useMemo(() => {
    const map: Record<string, JournalEntry[]> = {};
    entries.forEach(entry => {
      const date = new Date(entry.createdAt);
      const key = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
      if (!map[key]) map[key] = [];
      map[key].push(entry);
    });
    return map;
  }, [entries]);

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
    setSelectedDayInfo(null);
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
    setSelectedDayInfo(null);
  };

  const handleDayClick = (date: Date, dayEntries: JournalEntry[]) => {
    if (dayEntries.length === 0) {
      // Directly trigger add entry for empty days
      onAddEntry(date);
    } else {
      // Open modal for days with entries
      setSelectedDayInfo({ date, entries: dayEntries });
      onDateClick(date, true);
    }
  };

  const getMoodDetails = (moodName: string | undefined) => {
    if (!moodName) return null;
    return moodOptions.find(m => m.label === moodName);
  };

  const renderDays = () => {
    const { days, firstDay, year, month } = daysInMonth;
    const calendarDays = [];

    // Empty slots for previous month
    for (let i = 0; i < firstDay; i++) {
      calendarDays.push(
        <div key={`empty-${i}`} className="h-20 sm:h-32 bg-slate-50/50 dark:bg-slate-900/50"></div>
      );
    }

    // Actual days
    for (let d = 1; d <= days; d++) {
      const dateKey = `${year}-${month}-${d}`;
      
      // Previous day key for streak calculation
      const prevDate = new Date(year, month, d - 1);
      const prevKey = `${prevDate.getFullYear()}-${prevDate.getMonth()}-${prevDate.getDate()}`;
      
      const dayEntries = entriesByDate[dateKey] || [];
      const prevEntries = entriesByDate[prevKey];
      
      const currentDayDate = new Date(year, month, d);
      const isSelected = selectedDayInfo?.date.toDateString() === currentDayDate.toDateString();
      const isToday = new Date().toDateString() === currentDayDate.toDateString();
      
      // Determine Dominant Mood logic (most frequent)
      let dominantMood: MoodOption | null = null;
      if (dayEntries.length > 0) {
        const moodCounts: Record<string, number> = {};
        dayEntries.forEach(e => {
          const m = e.analysis?.mood || 'Neutral';
          moodCounts[m] = (moodCounts[m] || 0) + 1;
        });
        const topMood = Object.keys(moodCounts).reduce((a, b) => moodCounts[a] > moodCounts[b] ? a : b);
        dominantMood = getMoodDetails(topMood) || null;
      }

      // Streak Logic
      const isStreak = dayEntries.length > 0 && prevEntries && prevEntries.length > 0;

      // Visual Styles
      const hasEntries = dayEntries.length > 0;
      const cellBg = dominantMood ? dominantMood.calendarColor : 'bg-white dark:bg-slate-800';
      const dateColor = dominantMood ? dominantMood.textColor : 'text-slate-500 dark:text-slate-400';
      
      calendarDays.push(
        <div 
          key={d} 
          onClick={() => handleDayClick(currentDayDate, dayEntries)}
          className={`
            relative h-20 sm:h-32 p-1 sm:p-2 flex flex-col justify-between transition-all duration-300 ease-out
            ${hasEntries ? 'cursor-pointer hover:z-10 hover:shadow-lg hover:-translate-y-1' : 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-700/50'}
            ${cellBg}
            ${isSelected ? 'ring-2 ring-inset ring-indigo-500 z-10' : ''}
          `}
        >
          {/* Header: Date & Streak */}
          <div className="flex justify-between items-start z-10">
            <span className={`
              flex items-center justify-center w-5 h-5 sm:w-8 sm:h-8 rounded-full text-[10px] sm:text-sm font-bold transition-colors
              ${isToday ? 'bg-indigo-600 text-white shadow-lg' : dateColor}
            `}>
              {d}
            </span>
            
            {isStreak && (
              <div className="bg-orange-100 dark:bg-orange-900/30 p-0.5 sm:p-1 rounded-full animate-pulse" title="Streak Active!">
                <Flame size={12} className="text-orange-500 fill-orange-500 w-3 h-3 sm:w-4 sm:h-4" />
              </div>
            )}
          </div>
          
          {/* Content: Big Emoji */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden">
            {hasEntries && dominantMood ? (
              <span className="text-2xl sm:text-5xl filter drop-shadow-sm transform transition-transform duration-300 group-hover:scale-110 select-none opacity-90">
                {dominantMood.emoji}
              </span>
            ) : null}
          </div>

          {/* Footer: Entry Count Badge */}
          <div className="flex justify-end z-10">
            {dayEntries.length > 1 && (
               <span className="bg-white/80 dark:bg-black/40 backdrop-blur-sm border border-black/5 dark:border-white/10 text-[8px] sm:text-[10px] font-extrabold px-1.5 py-0.5 rounded-full text-slate-700 dark:text-slate-200 shadow-sm">
                 +{dayEntries.length - 1}
               </span>
            )}
          </div>
        </div>
      );
    }

    return calendarDays;
  };

  return (
    <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-700 overflow-hidden flex flex-col transition-colors duration-300">
      {/* Header */}
      <div className="p-4 sm:p-6 flex items-center justify-between bg-white dark:bg-slate-800 z-20 border-b border-slate-100 dark:border-slate-700">
        <button onClick={handlePrevMonth} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full text-slate-600 dark:text-slate-300 transition-colors">
          <ChevronLeft size={20} className="sm:w-6 sm:h-6" />
        </button>
        <h2 className="text-lg sm:text-xl font-bold text-slate-800 dark:text-white tracking-tight">
          {currentDate.toLocaleString('default', { month: 'long', year: 'numeric' })}
        </h2>
        <button onClick={handleNextMonth} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full text-slate-600 dark:text-slate-300 transition-colors">
          <ChevronRight size={20} className="sm:w-6 sm:h-6" />
        </button>
      </div>

      {/* Days Header */}
      <div className="grid grid-cols-7 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
          <div key={day} className="py-2 sm:py-4 text-center text-[10px] sm:text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            {day.charAt(0)}
            <span className="hidden sm:inline">{day.slice(1)}</span>
          </div>
        ))}
      </div>

      {/* Calendar Grid - Using gap for grid lines */}
      <div className="grid grid-cols-7 gap-px bg-slate-200 dark:bg-slate-700 overflow-hidden">
        {renderDays()}
      </div>

      {/* Entry Detail Modal Overlay */}
      {selectedDayInfo && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200" onClick={() => setSelectedDayInfo(null)}>
           <div 
             className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full sm:max-w-md overflow-hidden flex flex-col max-h-[85%] animate-in zoom-in-95 duration-200" 
             onClick={(e) => e.stopPropagation()}
           >
             <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-700 flex justify-between items-center bg-slate-50/80 dark:bg-slate-900/80 backdrop-blur-md">
               <div>
                 <h3 className="font-bold text-lg text-slate-800 dark:text-white">
                    {selectedDayInfo.date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                 </h3>
                 <p className="text-sm text-slate-500 dark:text-slate-400">{selectedDayInfo.entries.length} entries</p>
               </div>
               <button onClick={() => setSelectedDayInfo(null)} className="text-slate-400 hover:text-slate-700 dark:hover:text-white p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors">
                 <X size={20} />
               </button>
             </div>
             
             <div className="overflow-y-auto p-4 space-y-3 custom-scrollbar">
               {selectedDayInfo.entries.map(entry => {
                  const mood = entry.analysis?.mood || 'Neutral';
                  const moodOption = getMoodDetails(mood);
                  const time = new Date(entry.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});
                  
                  return (
                    <div key={entry.id} className="group bg-white dark:bg-slate-700/30 border border-slate-100 dark:border-slate-700 rounded-xl p-3 sm:p-4 hover:border-indigo-300 dark:hover:border-indigo-500/50 transition-all shadow-sm hover:shadow-md">
                      <div className="flex items-start gap-3 sm:gap-4">
                        <div className="text-2xl sm:text-3xl flex-shrink-0 bg-slate-50 dark:bg-slate-800 w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center rounded-full shadow-inner">
                          {moodOption ? moodOption.emoji : '😐'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between items-start">
                             <h4 className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 truncate pr-2">
                               {entry.analysis?.title || "Untitled"}
                             </h4>
                             <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500 whitespace-nowrap flex items-center mt-1">
                               <Clock size={10} className="mr-1" /> {time}
                             </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1 mb-2">
                             {entry.analysis?.refinedContent || entry.rawContent}
                          </p>
                          <div className="flex items-center gap-2 flex-wrap">
                             <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${moodOption ? moodOption.textColor : 'text-slate-500'} bg-slate-100 dark:bg-slate-800/50`}>
                               {mood}
                             </span>
                             {entry.reaction && (
                               <span className="text-xs sm:text-sm bg-slate-50 dark:bg-slate-900 px-1.5 py-0.5 rounded-full shadow-sm border border-slate-100 dark:border-slate-700">
                                 {entry.reaction}
                               </span>
                             )}
                             {entry.isFavorite && <span className="text-xs text-yellow-500">★ Favorite</span>}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
               })}
             </div>

             {/* Add Entry Button Footer */}
             <div className="p-4 border-t border-slate-100 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-900/80 backdrop-blur-md">
                <button 
                  onClick={() => {
                    setSelectedDayInfo(null);
                    onAddEntry(selectedDayInfo.date);
                  }}
                  className="w-full flex items-center justify-center space-x-2 bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-xl font-semibold transition-colors shadow-md hover:shadow-lg"
                >
                   <Plus size={18} />
                   <span>New Entry for this Day</span>
                </button>
             </div>

           </div>
        </div>
      )}
    </div>
  );
};

export default MoodCalendar;
