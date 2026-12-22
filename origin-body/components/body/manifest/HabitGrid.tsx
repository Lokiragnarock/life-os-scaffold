'use client';
import React from 'react';
import { useDailyStore } from '@/lib/dailyStore';
import { DailyLog } from '@/lib/dailyData';

const HABITS = [
    { key: 'run', label: 'RUN' },
    { key: 'workout', label: 'WORKOUT' },
    { key: 'work', label: 'WORK' },
];

// Generate all days of the current month
const generateMonthDays = (): string[] => {
    const dates: string[] = [];
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();

    const daysInMonth = new Date(year, month + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(year, month, day);
        dates.push(date.toISOString().split('T')[0]);
    }

    return dates;
};

const getMonthName = (): string => {
    const months = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
        'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
    return months[new Date().getMonth()];
};

const HabitGrid = () => {
    const logs = useDailyStore(state => state.logs);
    const dateRange = generateMonthDays();
    const todayStr = new Date().toISOString().split('T')[0];

    const isFilled = (log: DailyLog | undefined, key: string) => {
        if (!log || !log.metrics[key]) return false;
        return !!log.metrics[key].value;
    };

    return (
        <div className="w-full font-mono text-[10px]">
            {/* Column Headers (Days 1-31) */}
            <div className="flex items-center gap-[2px] mb-2">
                <div className="w-14 shrink-0"></div>
                {dateRange.map(date => {
                    // Extract day directly from string to avoid timezone issues
                    const day = parseInt(date.split('-')[2], 10);
                    const isToday = date === todayStr;
                    return (
                        <div
                            key={date}
                            className={`w-4 h-4 flex items-center justify-center text-[8px] ${isToday ? 'text-black font-bold bg-gray-300' : 'text-gray-400'
                                }`}
                        >
                            {day}
                        </div>
                    );
                })}
            </div>

            {/* Habit Rows */}
            {HABITS.map(habit => (
                <div key={habit.key} className="flex items-center gap-[2px] mb-[2px]">
                    <div className="w-14 shrink-0 text-[9px] text-gray-500 truncate">
                        {habit.label}
                    </div>

                    {dateRange.map(date => {
                        const log = logs[date];
                        const filled = isFilled(log, habit.key);
                        const isToday = date === todayStr;

                        return (
                            <div
                                key={date}
                                className={`w-4 h-4 border transition-colors ${filled
                                    ? 'bg-black border-black'
                                    : isToday
                                        ? 'bg-gray-200 border-gray-400'
                                        : 'bg-white border-gray-200'
                                    }`}
                            />
                        );
                    })}
                </div>
            ))}

            {/* Month Label */}
            <div className="text-[10px] text-gray-400 mt-3 text-center tracking-widest">
                {getMonthName()} {new Date().getFullYear()}
            </div>
        </div>
    );
};

export default HabitGrid;
