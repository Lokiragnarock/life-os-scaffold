'use client';

import React from 'react';

interface TimelineRulerProps {
    scrollPercent?: number;
}

const TimelineRuler = ({ scrollPercent = 25 }: TimelineRulerProps) => {
    const marks = [10, 20, 30, 40, 50, 60, 70, 80, 90];

    // Find which mark is closest to scroll position
    const closestMark = marks.reduce((prev, curr) =>
        Math.abs(curr - scrollPercent) < Math.abs(prev - scrollPercent) ? curr : prev
    );

    return (
        <div className="flex flex-col items-center py-8 font-mono text-xs text-[var(--manifest-draft)] select-none w-12">
            {marks.map((mark) => (
                <React.Fragment key={mark}>
                    <div className="flex items-center gap-1">
                        <span>|</span>
                        <span className="text-[10px] opacity-60">-- {mark}%</span>
                    </div>
                    {mark === closestMark && (
                        <div className="flex items-center gap-1 text-[var(--manifest-ink)] font-bold my-2">
                            <span>|</span>
                            <span className="text-[8px] bg-[var(--manifest-ink)] text-[var(--manifest-canvas)] px-1">
                                ◆ SCROLL
                            </span>
                        </div>
                    )}
                    <div className="h-4 border-l border-[var(--manifest-draft)]" />
                </React.Fragment>
            ))}
            <div className="flex items-center gap-1">
                <span>|</span>
                <span className="text-[10px] opacity-60">-- 100%</span>
            </div>
        </div>
    );
};

export default TimelineRuler;
