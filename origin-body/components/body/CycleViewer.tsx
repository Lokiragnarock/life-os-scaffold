
'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { bodyData } from '@/lib/data';

const CycleViewer = () => {
    const { super: superCycle, micro: microCycle } = bodyData.cycle;

    // Circumference for circles
    const radius = 60;
    const circumference = 2 * Math.PI * radius;

    return (
        <div className="w-full h-full bg-white/50 backdrop-blur-sm rounded-3xl border border-gray-100 shadow-sm p-6 flex flex-col items-center justify-center relative">
            <div className="absolute top-4 right-6 text-xs text-gray-400 tracking-widest uppercase">
                Cycle Sync
            </div>

            <div className="relative w-48 h-48 flex items-center justify-center">
                {/* Super Cycle (Outer) */}
                <svg className="absolute inset-0 w-full h-full -rotate-90">
                    <circle cx="96" cy="96" r={radius + 15} stroke="#e5e7eb" strokeWidth="8" fill="none" />
                    <motion.circle
                        cx="96" cy="96" r={radius + 15}
                        stroke="var(--gold-dark)"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={2 * Math.PI * (radius + 15)}
                        initial={{ strokeDashoffset: 2 * Math.PI * (radius + 15) }}
                        animate={{ strokeDashoffset: (2 * Math.PI * (radius + 15)) - ((2 * Math.PI * (radius + 15)) * superCycle) / 100 }}
                        strokeLinecap="round"
                        transition={{ duration: 1.5, ease: "easeOut" }}
                    />
                </svg>

                {/* Micro Cycle (Inner) */}
                <svg className="absolute inset-0 w-full h-full -rotate-90">
                    <circle cx="96" cy="96" r={radius} stroke="#e5e7eb" strokeWidth="8" fill="none" />
                    <motion.circle
                        cx="96" cy="96" r={radius}
                        stroke="var(--chamber-body)"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={circumference}
                        initial={{ strokeDashoffset: circumference }}
                        animate={{ strokeDashoffset: circumference - (circumference * microCycle) / 100 }}
                        strokeLinecap="round"
                        transition={{ duration: 1.5, delay: 0.5, ease: "easeOut" }}
                    />
                </svg>

                <div className="flex flex-col items-center">
                    <span className="text-2xl font-bold text-[var(--foreground)]">{microCycle}%</span>
                    <span className="text-[10px] uppercase tracking-wider text-gray-400">Micro Load</span>
                </div>
            </div>

            <div className="flex gap-4 mt-6">
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-[var(--gold-dark)]" />
                    <span className="text-xs text-gray-500">Super: {superCycle}%</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-[var(--chamber-body)]" />
                    <span className="text-xs text-gray-500">Micro: {microCycle}%</span>
                </div>
            </div>
        </div>
    );
};

export default CycleViewer;
