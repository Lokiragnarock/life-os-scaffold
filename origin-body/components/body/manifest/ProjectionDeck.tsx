'use client';

import React, { useState, useEffect } from 'react';

interface ProjectionDeckProps {
    hoveredQuestId: string | null;
    questTargetNode: string | null;
}

// Typewriter effect component
const TypewriterText = ({ text, speed = 30 }: { text: string; speed?: number }) => {
    const [displayedText, setDisplayedText] = useState('');
    const [currentIndex, setCurrentIndex] = useState(0);

    useEffect(() => {
        setDisplayedText('');
        setCurrentIndex(0);
    }, [text]);

    useEffect(() => {
        if (currentIndex < text.length) {
            const timer = setTimeout(() => {
                setDisplayedText((prev) => prev + text.charAt(currentIndex));
                setCurrentIndex((prev) => prev + 1);
            }, speed);
            return () => clearTimeout(timer);
        }
    }, [text, currentIndex, speed]);

    return <span>{displayedText}<span className="animate-cursor-blink">█</span></span>;
};

const ASCII_NODES: Record<string, string> = {
    default: `
      ( STR )
         |
    [+]--O--[+]
         |
      ( END )
    `,
    STR: `
       ╔═══╗
       ║STR║
       ╚═╦═╝
    ╔════╩════╗
    ║ POWER   ║
    ║  CORE   ║
    ╚═════════╝
    `,
    END: `
       ╔═══╗
       ║END║
       ╚═╦═╝
    ╔════╬════╗
    ║ STAMINA ║
    ║  ENGINE ║
    ╚═════════╝
    `,
    PUSH: `
    ┌─────────┐
    │  PUSH   │
    │ ▓▓▓▓▓░░ │
    └────┬────┘
         │
    [ ACTIVE ]
    `,
    PULL: `
    ┌─────────┐
    │  PULL   │
    │ ▓▓▓░░░░ │
    └────┬────┘
         │
    [ ACTIVE ]
    `,
    LEGS: `
    ┌─────────┐
    │  LEGS   │
    │ ▓▓░░░░░ │
    └────┬────┘
         │
    [ LOCKED ]
    `,
};

const QUEST_DESCRIPTIONS: Record<string, string> = {
    'quest_1': 'INCREASING PECTORAL STABILITY... ACTIVATING PUSH PROTOCOL...',
    'quest_2': 'ENHANCING VERTICAL PULL STRENGTH... TARGETING LATS...',
    'quest_3': 'LOADING ENCRYPTED PROTOCOL... ACCESS DENIED...',
    'quest_4': 'CARDIO VASCULAR OPTIMIZATION... HEART RATE ZONE 3...',
};

const ProjectionDeck = ({ hoveredQuestId, questTargetNode }: ProjectionDeckProps) => {
    const activeNode = questTargetNode || 'default';
    const description = hoveredQuestId
        ? QUEST_DESCRIPTIONS[hoveredQuestId] || '> ANALYZING TARGET NODE...'
        : '> WAITING_FOR_INPUT...';

    return (
        <aside className="flex flex-col h-full font-mono">
            {/* Wireframe Viewer */}
            <div className="flex-1 flex items-center justify-center p-8 relative">
                {/* Connection Line Indicator */}
                {hoveredQuestId && (
                    <div className="absolute left-0 top-1/2 w-8 h-px bg-[var(--manifest-ink)]">
                        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-2 bg-[var(--manifest-ink)] rotate-45" />
                    </div>
                )}

                <pre className="text-sm text-[var(--manifest-ink)] whitespace-pre select-none transition-all duration-300">
                    {ASCII_NODES[activeNode] || ASCII_NODES.default}
                </pre>
            </div>

            {/* Terminal Output */}
            <div className="border-t border-dashed border-[var(--manifest-draft)] p-6 bg-[var(--manifest-canvas)]">
                <p className="text-xs text-[var(--manifest-ink)] opacity-80 h-12">
                    {hoveredQuestId ? (
                        <TypewriterText text={description} speed={20} />
                    ) : (
                        <span className="manifest-cursor">&gt; WAITING_FOR_INPUT...</span>
                    )}
                </p>
            </div>
        </aside>
    );
};

export default ProjectionDeck;
