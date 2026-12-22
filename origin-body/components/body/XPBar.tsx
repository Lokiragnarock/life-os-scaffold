// components/chambers/body/XPBar.tsx
import React from 'react';
import { motion } from 'framer-motion';

interface XPBarProps {
    current: number;
    max: number;
    level: number;
}

const XPBar = ({ current, max, level }: XPBarProps) => {
    const percentage = Math.min((current / max) * 100, 100);

    return (
        <div className="w-full font-mono bg-[#FAFAFA] p-4 border border-[#111111] shadow-lg rounded-xl">
            <div className="flex justify-between text-xs font-bold mb-2 tracking-widest uppercase text-[#111111]">
                <span>LEVEL {level}</span>
                <span>{current} / {max} XP</span>
            </div>
            <div className="w-full h-4 bg-gray-200 rounded-sm overflow-hidden border border-[#111111] relative">
                {/* The Fill */}
                <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${percentage}%` }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                    className="h-full bg-gradient-to-r from-[#996515] to-[#D4AF37]"
                />
                {/* Shine Effect */}
                <div className="absolute top-0 left-0 w-full h-full bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.5),transparent)] animate-pulse opacity-30"></div>
            </div>
            <div className="text-[10px] text-right mt-2 text-gray-500 font-bold">NEXT UNLOCK: DRAGON SQUAT PROTOCOL</div>
        </div>
    );
};

export default XPBar;
