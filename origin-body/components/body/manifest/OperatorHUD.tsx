'use client';
import React from 'react';
import { useQuestStore } from '@/lib/questStore';
import { getLevelProgress, getXPForNextLevel } from '@/lib/trinityEngine';
import { motion } from 'framer-motion';

const OperatorHUD = () => {
    const { totalXP, actualLevel, gradeDisplayName } = useQuestStore();

    const percent = getLevelProgress(totalXP, actualLevel);
    const nextXP = getXPForNextLevel(actualLevel);

    return (
        <div className="w-full bg-white border-b border-gray-200 p-4 font-mono flex flex-col gap-2">
            <div className="flex justify-between items-end">
                <div>
                    <div className="text-[10px] text-gray-400 tracking-widest">CURRENT OPERATOR</div>
                    <div className="text-xl font-bold text-[#996515]">{gradeDisplayName}</div>
                </div>
                <div className="text-right">
                    <div className="text-2xl font-bold text-black leading-none">{actualLevel}</div>
                    <div className="text-[10px] text-gray-400">LEVEL</div>
                </div>
            </div>

            {/* XP BAR - Gold Gradient */}
            <div className="relative w-full h-4 bg-gray-100 border border-gray-200 rounded-sm overflow-hidden">
                <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percent}%` }}
                    transition={{ duration: 1, ease: 'circOut' }}
                    className="h-full bg-gradient-to-r from-[#996515] via-[#D4AF37] to-[#F3E5AB] relative"
                >
                    {/* Shine effect */}
                    <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.4),transparent)] animate-pulse" />
                </motion.div>

                {/* Text Overlay */}
                <div className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-gray-600 z-10">
                    {Math.floor(totalXP)}{Number.isFinite(nextXP) ? ` / ${nextXP}` : ''} XP
                </div>
            </div>
        </div>
    );
};

export default OperatorHUD;
