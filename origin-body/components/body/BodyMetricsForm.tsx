'use client';

import React, { useState } from 'react';
import { bodyData, RANK_STANDARDS } from '@/lib/data';
import { Save, ChevronDown, ChevronUp } from 'lucide-react';

const BodyMetricsForm = () => {
    const [isOpen, setIsOpen] = useState(false);
    const [stats, setStats] = useState({ ...bodyData.userStats });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setStats(prev => ({
            ...prev,
            [name]: parseFloat(value)
        }));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        // In a real app, this would update the backend or global context.
        // For now, we'll just log it or visual updated feedback could be added.
        console.log("Updated Stats:", stats);
        alert("Stats Updated! (Visual refresh pending state connection)");
    };

    return (
        <div className="w-full bg-white/50 backdrop-blur-sm rounded-3xl border border-gray-100 shadow-sm overflow-hidden">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full p-4 flex items-center justify-between hover:bg-white/60 transition-colors"
            >
                <span className="text-sm uppercase tracking-widest font-bold text-gray-600">
                    Update Biometrics
                </span>
                {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
            </button>

            {isOpen && (
                <form onSubmit={handleSubmit} className="p-6 pt-0 grid grid-cols-1 md:grid-cols-2 gap-4 animate-in slide-in-from-top-2 duration-200">

                    <div className="space-y-1">
                        <label className="text-xs text-gray-500 uppercase tracking-wide">Pull-ups (Strength)</label>
                        <input
                            type="number" name="pullups" value={stats.pullups} onChange={handleChange}
                            className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-[var(--chamber-body)] outline-none"
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs text-gray-500 uppercase tracking-wide">Dips (Power)</label>
                        <input
                            type="number" name="dips" value={stats.dips} onChange={handleChange}
                            className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-[var(--chamber-body)] outline-none"
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs text-gray-500 uppercase tracking-wide">5km Run (Mins)</label>
                        <input
                            type="number" step="0.1" name="runTime" value={stats.runTime} onChange={handleChange}
                            className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-[var(--chamber-body)] outline-none"
                        />
                    </div>

                    <div className="space-y-1">
                        <label className="text-xs text-gray-500 uppercase tracking-wide">L-Sit (Seconds)</label>
                        <input
                            type="number" name="lSit" value={stats.lSit} onChange={handleChange}
                            className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-[var(--chamber-body)] outline-none"
                        />
                    </div>

                    <div className="col-span-1 md:col-span-2 space-y-1">
                        <label className="text-xs text-gray-500 uppercase tracking-wide">Skill Level</label>
                        <select
                            name="skill" value={stats.skill} onChange={handleChange}
                            className="w-full bg-white border border-gray-200 rounded-xl p-3 text-sm focus:ring-2 focus:ring-[var(--chamber-body)] outline-none"
                        >
                            <option value={0}>None</option>
                            <option value={1}>Pushup Mastery</option>
                            <option value={2}>Knee Raises</option>
                            <option value={3}>Pistol Squat</option>
                            <option value={4}>Muscle Up</option>
                            <option value={5}>Back Lever</option>
                            <option value={6}>Front Lever</option>
                        </select>
                    </div>

                    <div className="col-span-1 md:col-span-2 pt-2">
                        <button
                            type="submit"
                            className="w-full bg-[var(--chamber-body)] text-white py-3 rounded-xl font-bold uppercase tracking-wider text-sm hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
                        >
                            <Save className="w-4 h-4" />
                            Calibrate Rank
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
};

export default BodyMetricsForm;
