'use client';

import React, { useState, useEffect } from 'react';
import { useStore } from '@/lib/store';

interface ObsidianLayoutProps {
    children: React.ReactNode;
}

const ObsidianLayout: React.FC<ObsidianLayoutProps> = ({ children }) => {
    const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

    const setView = useStore((state) => state.setView);

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            setMousePos({ x: e.clientX, y: e.clientY });
        };
        window.addEventListener('mousemove', handleMouseMove);
        return () => window.removeEventListener('mousemove', handleMouseMove);
    }, []);

    return (
        <div className="relative w-full h-full min-h-screen bg-obsidian-grid text-[#111111] font-obsidian overflow-y-auto overflow-x-hidden selection:bg-[#0000FF] selection:text-white">
            {/* Noise Overlay */}
            <div className="noise-overlay" />

            {/* Navigation: Home Button */}
            <button
                onClick={() => setView('HUB')}
                className="fixed top-8 left-8 z-[60] bg-[#FAFAFA] border border-[#111111] px-4 py-2 text-xs font-bold tracking-widest hover:bg-[#111111] hover:text-[#FAFAFA] transition-colors uppercase"
            >
                [ ← RETURN_HOME ]
            </button>

            {/* Custom Cursor */}
            <div
                className="fixed pointer-events-none z-[100] text-[#0000FF] font-bold text-lg hidden md:block"
                style={{
                    left: mousePos.x,
                    top: mousePos.y,
                    transform: 'translate(10px, 10px)',
                    transition: 'transform 0.1s ease-out'
                }}
            >
                █
                <span className="absolute -right-2 -bottom-2 text-[8px] opacity-50">+</span>
            </div>

            {/* Content Content - Z-Index above background but below cursor */}
            <div className="relative z-10 w-full h-full">
                {children}
            </div>
        </div>
    );
};

export default ObsidianLayout;
