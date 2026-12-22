'use client';
import React, { useState } from 'react';
import { useQuestStore } from '@/lib/questStore';
import OperatorHUD from './OperatorHUD';
import HabitGrid from './HabitGrid';
import { AnimatePresence, motion } from 'framer-motion';
import { Plus, Check, Zap } from 'lucide-react';
import { BODY_SKILL_TREE } from '@/lib/data';

// Quest Ticket Component
const QuestTicket = ({ node, onComplete }: {
    node: typeof BODY_SKILL_TREE[0],
    onComplete: (id: string) => void
}) => {
    const [isCompleting, setIsCompleting] = useState(false);

    const handleComplete = () => {
        setIsCompleting(true);
        setTimeout(() => {
            onComplete(node.id);
        }, 500);
    };

    const getBranchColor = (branch?: string) => {
        switch (branch) {
            case 'STRUCTURE': return '#4A90D9';
            case 'PUSH': return '#E53935';
            case 'PULL': return '#7B1FA2';
            case 'ENGINE': return '#43A047';
            default: return '#D4AF37';
        }
    };

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -50, scale: 0.9 }}
            className={`flex items-center gap-3 p-3 bg-white border border-gray-200 mb-2 group hover:border-black transition-colors ${isCompleting ? 'animate-pulse bg-green-50' : ''
                }`}
        >
            {/* Checkbox */}
            <button
                onClick={handleComplete}
                className="w-5 h-5 border-2 border-gray-300 flex items-center justify-center hover:border-black hover:bg-black hover:text-white transition-all"
            >
                {isCompleting && <Check className="w-3 h-3" />}
            </button>

            {/* Branch Indicator */}
            <div
                className="w-2 h-8 rounded-full"
                style={{ backgroundColor: getBranchColor(node.branch) }}
            />

            {/* Content */}
            <div className="flex-1">
                <div className="text-xs font-bold font-mono uppercase">{node.label}</div>
                <div className="text-[9px] text-gray-400">{node.branch || 'ROOT'}</div>
            </div>

            {/* XP */}
            <div className="flex items-center gap-1 text-[10px] font-bold text-[#D4AF37]">
                <Zap className="w-3 h-3" />
                +{node.xp}
            </div>
        </motion.div>
    );
};

const LivingManifest = () => {
    const { nodeStatus, completeQuest, getActiveQuests } = useQuestStore();
    const activeQuests = getActiveQuests();

    return (
        <div className="w-full bg-[#FAFAFA] border border-[#E5E5E5] rounded-lg overflow-hidden">
            <OperatorHUD />

            {/* SPLIT SCREEN LAYOUT */}
            <div className="flex min-h-[350px]">

                {/* LEFT PANEL: ACTIVE QUESTS */}
                <div className="w-1/2 border-r border-gray-200 p-4 overflow-y-auto">
                    <div className="text-xs font-bold text-gray-400 mb-4 tracking-widest">
                        ACTIVE OBJECTIVES [{activeQuests.length}]
                    </div>

                    <AnimatePresence mode='popLayout'>
                        {activeQuests.length > 0 ? (
                            activeQuests.map(quest => (
                                <QuestTicket
                                    key={quest.id}
                                    node={quest}
                                    onComplete={completeQuest}
                                />
                            ))
                        ) : (
                            <div className="text-center py-6 text-gray-300 font-mono text-xs">
                                ALL OBJECTIVES COMPLETE.
                            </div>
                        )}
                    </AnimatePresence>
                </div>

                {/* RIGHT PANEL: HABIT MATRIX */}
                <div className="w-1/2 p-4 overflow-y-auto bg-white">
                    <div className="text-xs font-bold text-gray-400 mb-3 tracking-widest">
                        HABIT MATRIX
                    </div>
                    <HabitGrid />
                </div>
            </div>
        </div>
    );
};

export default LivingManifest;
