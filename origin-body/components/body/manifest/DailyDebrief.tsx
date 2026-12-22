'use client';
import React from 'react';
import { useDailyStore } from '@/lib/dailyStore';
import { motion } from 'framer-motion';
import { Save, Battery, Moon } from 'lucide-react';

const DailyDebrief = () => {
    const { today, setMomentum, updateMetric, setSleep, setEnergy, commitDay } = useDailyStore();
    const metrics = Object.values(today.metrics);

    return (
        <div className="w-full bg-white p-4 font-mono text-xs">

            {/* HEADER */}
            <div className="flex justify-between items-center mb-4 pb-3 border-b border-gray-200">
                <div className="font-bold tracking-widest text-gray-400">END OF DAY REPORT // {today.date}</div>
                <button
                    onClick={commitDay}
                    className="flex items-center gap-2 bg-black text-white px-4 py-2 hover:bg-[#D4AF37] transition-colors"
                >
                    <Save className="w-3 h-3" />
                    <span>COMMIT LOG</span>
                </button>
            </div>

            <div className="grid grid-cols-2 gap-6">

                {/* LEFT PAGE: MOMENTUM & BIO */}
                <div className="space-y-4">
                    <div>
                        <label className="block font-bold mb-1">MOMENTUM LOG (The Win)</label>
                        <textarea
                            value={today.momentumLog}
                            onChange={(e) => setMomentum(e.target.value)}
                            placeholder="What moved the needle today?"
                            className="w-full h-24 border border-gray-300 p-2 focus:border-black outline-none resize-none bg-gray-50"
                            maxLength={140}
                        />
                        <div className="text-right text-[9px] text-gray-400">{today.momentumLog.length}/140</div>
                    </div>

                    <div className="flex gap-4">
                        <div className="flex-1">
                            <label className="flex items-center gap-2 font-bold mb-1"><Moon className="w-3 h-3" /> SLEEP (HRS)</label>
                            <input
                                type="number"
                                value={today.sleepHours}
                                onChange={(e) => setSleep(Number(e.target.value))}
                                className="w-full border border-gray-300 p-2 focus:border-black outline-none"
                            />
                        </div>
                        <div className="flex-1">
                            <label className="flex items-center gap-2 font-bold mb-1"><Battery className="w-3 h-3" /> ENERGY (1-10)</label>
                            <input
                                type="number"
                                min={1} max={10}
                                value={today.energyLevel}
                                onChange={(e) => setEnergy(Number(e.target.value))}
                                className="w-full border border-gray-300 p-2 focus:border-black outline-none"
                            />
                        </div>
                    </div>
                </div>

                {/* RIGHT PAGE: METRIC MATRIX */}
                <div className="space-y-2 border-l border-dashed border-gray-300 pl-6">
                    <label className="block font-bold mb-2">CORE METRICS</label>

                    {metrics.map((m) => (
                        <div key={m.id} className="flex items-center justify-between group py-1">
                            <span className="text-gray-600 group-hover:text-black transition-colors">{m.label}</span>

                            {m.type === 'BINARY' ? (
                                <button
                                    onClick={() => updateMetric(m.id, !m.value)}
                                    className={`w-8 h-8 flex items-center justify-center border transition-all font-bold ${m.value ? 'bg-black border-black text-white' : 'bg-white border-gray-300 hover:border-black'
                                        }`}
                                >
                                    {m.value ? 'Y' : 'N'}
                                </button>
                            ) : (
                                <div className="flex items-center gap-2">
                                    <input
                                        type="number"
                                        step={0.5}
                                        value={m.value as number}
                                        onChange={(e) => updateMetric(m.id, Number(e.target.value))}
                                        className="w-14 border border-gray-300 p-1 text-center focus:border-black outline-none"
                                    />
                                    {m.target && <span className="text-[9px] text-gray-400">/ {m.target}</span>}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default DailyDebrief;
