'use client';
import React, { useState } from 'react';
import { useQuestStore } from '@/lib/questStore';
import { motion } from 'framer-motion';
import { Square, CheckSquare } from 'lucide-react';

// Define the shape based on your data.js
interface SkillNode {
    id: string;
    label: string;
    branch: string;
    xp: number;
    status: string;
}

// Map Branches to Colors
const BRANCH_COLORS: Record<string, string> = {
    'STRUCTURE': '#D0021B', // Red
    'PUSH': '#D4AF37',      // Gold
    'PULL': '#4A90E2',      // Blue
    'ENGINE': '#D0021B',    // Red
    'ROOT': '#000000',      // Black
};

export const QuestTicket = ({ node }: { node: SkillNode }) => {
    const completeQuest = useQuestStore(state => state.completeQuest);
    const [isClaiming, setIsClaiming] = useState(false);

    const handleClaim = () => {
        setIsClaiming(true);
        setTimeout(() => {
            completeQuest(node.id);
        }, 1200);
    };

    // Fallback color if branch is undefined
    const accentColor = BRANCH_COLORS[node.branch] || '#333';

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 20 }}
            animate={isClaiming ? { x: [0, -5, 5, -5, 5, 0], opacity: 0.5 } : { opacity: 1, y: 0 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="group relative w-full mb-3 select-none"
        >
            {/* Background & Border */}
            <div className="relative bg-white border border-gray-200 p-4 flex items-center justify-between overflow-hidden hover:border-black transition-colors shadow-sm">

                {/* Left Color Strip */}
                <div
                    className="absolute left-0 top-0 bottom-0 w-1"
                    style={{ backgroundColor: accentColor }}
                />

                {/* Content */}
                <div className="flex items-center gap-4 pl-3 z-10 w-full">
                    <button
                        onClick={handleClaim}
                        disabled={isClaiming}
                        className="text-gray-300 hover:text-black transition-colors"
                    >
                        {isClaiming ? <CheckSquare className="w-5 h-5 text-green-500" /> : <Square className="w-5 h-5" />}
                    </button>

                    <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                            <span
                                className="text-[9px] font-bold text-white px-1 py-[1px]"
                                style={{ backgroundColor: accentColor }}
                            >
                                {node.branch}
                            </span>
                            <span className="text-[9px] text-gray-400 font-mono">
                                ID: {node.id}
                            </span>
                        </div>
                        <div className={`font-bold font-mono text-sm ${isClaiming ? 'line-through text-gray-300' : 'text-black'}`}>
                            {node.label}
                        </div>
                    </div>

                    <div className="text-right">
                        <div className="text-xs font-bold font-mono border border-black px-2 py-1">
                            +{node.xp} XP
                        </div>
                    </div>
                </div>

                {/* COMPLETED STAMP ANIMATION */}
                {isClaiming && (
                    <motion.div
                        initial={{ opacity: 0, scale: 2, rotate: -15 }}
                        animate={{ opacity: 1, scale: 1, rotate: -15 }}
                        className="absolute inset-0 flex items-center justify-center pointer-events-none z-50"
                    >
                        <div className="border-4 border-green-600 text-green-600 font-black text-2xl px-4 py-2 opacity-80 mix-blend-multiply tracking-widest">
                            COMPLETED
                        </div>
                    </motion.div>
                )}
            </div>
        </motion.div>
    );
};

export default QuestTicket;
