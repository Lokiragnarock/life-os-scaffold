'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { bodyData } from '@/lib/data';
import { Flame, X, Maximize2 } from 'lucide-react';

interface BodyCalendarProps {
    isExpanded: boolean;
    onToggle: (val: boolean) => void;
}

const BodyCalendar: React.FC<BodyCalendarProps> = ({ isExpanded, onToggle }) => {
    const [mounted, setMounted] = useState(false);
    const [history, setHistory] = useState(bodyData.workLog.history);
    const [streak, setStreak] = useState(0);
    const [selectedDay, setSelectedDay] = useState<number | null>(null);

    useEffect(() => {
        setMounted(true);
    }, []);

    useEffect(() => {
        let tempStreak = 0;
        history.forEach(d => {
            if (d.type) tempStreak++;
        });
        setStreak(tempStreak);
    }, [history]);

    const handleSelect = (dayIndex: number, type: string | null) => {
        const newHistory = [...history];
        // @ts-ignore
        newHistory[dayIndex] = { ...newHistory[dayIndex], type };
        setHistory(newHistory);
        setSelectedDay(null);
    };

    const getMetallicStyle = (type: string | null) => {
        switch (type) {
            case 'UPPER':
                return 'bg-gradient-to-br from-slate-100 via-slate-300 to-slate-400 shadow-slate-300 text-slate-700 border-slate-200';
            case 'LOWER':
                return 'bg-gradient-to-br from-blue-300 via-blue-500 to-blue-700 shadow-blue-300 text-white border-blue-300';
            case 'SPRINTS':
                return 'bg-gradient-to-br from-yellow-200 via-yellow-400 to-yellow-600 shadow-yellow-200 text-yellow-900 border-yellow-200';
            default:
                return 'bg-white/40 hover:bg-white/60 border-gray-100 text-gray-300';
        }
    };

    const renderContent = (isModal: boolean) => (
        <div className="w-full h-full flex flex-col relative bg-transparent">
            <div className="flex justify-between items-center mb-4 shrink-0 pr-10">
                <div>
                    <span className="text-xs text-gray-400 tracking-widest uppercase block mb-1">Consistency Streak</span>
                    <div className="flex items-center gap-2">
                        <Flame className={`w-5 h-5 ${streak > 0 ? 'text-orange-500 fill-orange-500' : 'text-gray-300'}`} />
                        <span className="text-2xl font-black text-[var(--foreground)]">
                            {streak} <span className="text-sm font-normal text-gray-400">Days</span>
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-full border border-gray-100 shadow-sm">
                    <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">December</span>
                </div>
            </div>

            <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                <div className="grid grid-cols-7 gap-1 mb-1 px-1 shrink-0">
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                        <div key={i} className="text-[10px] text-gray-400 text-center font-bold">{d}</div>
                    ))}
                </div>
                <div className="overflow-y-auto pr-1 pb-2 flex-1 scrollbar-thin scrollbar-thumb-gray-200">
                    <div className={`grid grid-cols-7 gap-1 ${isModal ? 'auto-rows-fr' : 'auto-rows-min'}`}>
                        {history.map((day, i) => (
                            <div key={i} className="relative aspect-square">
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedDay(selectedDay === i ? null : i);
                                    }}
                                    className={`
                                        w-full h-full rounded-md flex items-center justify-center font-bold text-[10px] transition-all duration-200
                                        border shadow-sm
                                        ${getMetallicStyle(day.type)}
                                        ${selectedDay === i ? 'ring-2 ring-[var(--chamber-body)] scale-105 z-10' : 'hover:scale-105 active:scale-95'}
                                    `}
                                >
                                    {day.day}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );

    return (
        <>
            {/* MINI VIEW - NO FRAMER MOTION, JUST A PLAIN DIV */}
            <div className="relative w-full h-full">
                <div
                    className="w-full h-full bg-white/50 backdrop-blur-sm rounded-2xl border border-gray-100 shadow-sm p-4 flex flex-col hover:border-[var(--gold-primary)]/30 transition-colors cursor-pointer overflow-hidden"
                    onClick={() => {
                        console.log("CARD CLICKED");
                        onToggle(true);
                    }}
                >
                    {renderContent(false)}
                </div>

                {/* EXPAND BUTTON - COMPLETELY OUTSIDE AND ON TOP */}
                <button
                    onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onToggle(true);
                    }}
                    className="absolute top-3 right-3 z-[9999] p-2 bg-white rounded-full text-gray-500 hover:text-[var(--gold-primary)] border border-gray-200 shadow-lg transition-all hover:scale-110 active:scale-95"
                    style={{ pointerEvents: 'auto' }}
                >
                    <Maximize2 className="w-4 h-4" />
                </button>
            </div>

            {/* EXPANDED MODAL - PORTAL TO BODY */}
            {mounted && createPortal(
                <AnimatePresence>
                    {isExpanded && (
                        <motion.div
                            key="modal-backdrop"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="fixed inset-0 z-[99999] bg-black/40 backdrop-blur-md flex items-center justify-center p-8"
                            onClick={() => onToggle(false)}
                        >
                            <motion.div
                                key="modal-content"
                                initial={{ scale: 0.9, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                exit={{ scale: 0.9, opacity: 0 }}
                                className="w-full h-full max-w-5xl bg-white rounded-3xl shadow-2xl relative overflow-hidden border border-gray-200 p-8 flex flex-col"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        onToggle(false);
                                    }}
                                    className="absolute top-6 right-6 z-50 p-2 bg-white rounded-full shadow-lg hover:bg-gray-50 border border-gray-100 transition-all active:scale-95"
                                >
                                    <X className="w-6 h-6 text-gray-500" />
                                </button>
                                <div className="w-full h-full relative">
                                    {renderContent(true)}
                                </div>
                            </motion.div>
                        </motion.div>
                    )}
                </AnimatePresence>,
                document.body
            )}
        </>
    );
};

export default BodyCalendar;
