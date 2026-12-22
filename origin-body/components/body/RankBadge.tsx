'use client';

import React from 'react';
import { bodyData } from '@/lib/data';
import { getLevelProgress, getPotentialLevel, getXPForNextLevel, LEVEL_THRESHOLDS } from '@/lib/trinityEngine';
import { Award, Zap, TrendingUp } from 'lucide-react';

const RankBadge = () => {
    const { userProgress, rank } = bodyData;

    // Calculate level info from XP
    const level = getPotentialLevel(userProgress.totalXP);
    const progress = getLevelProgress(userProgress.totalXP, level);
    const xpForNext = getXPForNextLevel(level);
    const currentLevelXP = LEVEL_THRESHOLDS.find(t => t.level === level)?.xp ?? 0;
    const xpIntoLevel = userProgress.totalXP - currentLevelXP;
    const xpNeeded = xpForNext - currentLevelXP;

    return (
        <div className="w-full h-full bg-[var(--foreground)] text-[var(--background)] rounded-3xl p-5 flex flex-col relative shadow-lg overflow-hidden">

            {/* Header */}
            <div className="flex justify-between items-start mb-3">
                <div className="text-[10px] text-gray-500 tracking-widest uppercase">
                    Calisthenics Rank
                </div>
                <div className="flex items-center gap-1 text-[10px] text-orange-400">
                    <Zap className="w-3 h-3" />
                    <span className="font-bold">{userProgress.streak} Day Streak</span>
                </div>
            </div>

            {/* Rank Badge & Level */}
            <div className="flex items-center gap-4 mb-4">
                {/* Badge Icon */}
                <div className="relative shrink-0">
                    <Award className="w-16 h-16 text-[var(--gold-primary)]" />
                    <div className="absolute inset-0 flex items-center justify-center pt-1">
                        <span className="text-sm font-black text-[var(--foreground)]">
                            {rank.current.charAt(0)}
                        </span>
                    </div>
                </div>

                {/* Rank & Level Info */}
                <div className="flex-1">
                    <h3 className="text-xl font-light tracking-[0.15em] uppercase text-[var(--gold-primary)]">
                        {rank.current}
                    </h3>
                    <p className="text-gray-500 text-[10px] tracking-wide uppercase">
                        {rank.label}
                    </p>
                    <div className="flex items-center gap-2 mt-2">
                        <div className="px-2 py-0.5 bg-[var(--gold-primary)]/20 rounded text-[10px] font-bold text-[var(--gold-primary)]">
                            LVL {level}
                        </div>
                        <span className="text-[10px] text-gray-500">
                            {userProgress.totalXP.toLocaleString()} XP
                        </span>
                    </div>
                </div>
            </div>

            {/* XP Progress Bar */}
            <div className="mt-auto">
                <div className="flex justify-between text-[9px] text-gray-500 mb-1">
                    <span className="flex items-center gap-1">
                        <TrendingUp className="w-3 h-3" />
                        Level {level} → {level + 1}
                    </span>
                    <span>{Number.isFinite(xpNeeded) ? `${xpIntoLevel} / ${xpNeeded} XP` : 'Max level'}</span>
                </div>
                <div className="w-full bg-gray-800 h-2 rounded-full overflow-hidden">
                    <div
                        className="h-full bg-gradient-to-r from-[var(--gold-primary)] to-yellow-300 transition-all duration-500"
                        style={{ width: `${progress}%` }}
                    />
                </div>
            </div>

            {/* Next Rank Hint */}
            <div className="flex justify-between w-full mt-3 text-[9px] text-gray-600 uppercase">
                <span>Current Tier</span>
                <span className="text-[var(--gold-primary)]">Next: {rank.next}</span>
            </div>
        </div>
    );
};

export default RankBadge;
