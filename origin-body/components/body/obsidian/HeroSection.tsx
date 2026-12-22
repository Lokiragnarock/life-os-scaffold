'use client';

import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';

const TypewriterText = ({ text, delay = 0, speed = 30 }: { text: string; delay?: number; speed?: number }) => {
    const [displayedText, setDisplayedText] = useState('');

    useEffect(() => {
        const startTimeout = setTimeout(() => {
            let i = 0;
            const timer = setInterval(() => {
                if (i < text.length) {
                    setDisplayedText((prev) => prev + text.charAt(i));
                    i++;
                } else {
                    clearInterval(timer);
                }
            }, speed);
            return () => clearInterval(timer);
        }, delay);
        return () => clearTimeout(startTimeout);
    }, [text, delay, speed]);

    return <span>{displayedText}</span>;
};

const HeroSection = () => {
    return (
        <div className="w-full h-full flex flex-col md:flex-row items-center justify-center p-12 lg:p-24 relative">

            {/* Metadata Corners */}
            {/* Left corner reserved for Navigation */}

            <div className="absolute top-8 right-8 text-xs font-bold tracking-widest text-gray-400">
                [ TIME: 2025 ]
            </div>
            <div className="absolute bottom-8 right-8 text-xs font-bold tracking-widest text-[#0000FF]">
                [ STATUS: ONLINE ]
            </div>

            {/* Left Content */}
            <div className="flex-1 flex flex-col gap-8 z-20">
                <div className="text-sm font-bold tracking-tighter text-gray-400">
                    ORIGIN
                </div>

                {/* Huge ASCII Title */}
                <div className="text-6xl md:text-8xl lg:text-9xl font-black tracking-tighter leading-[0.8] select-none">
                    <div className="flex flex-col">
                        <span>SYSTEM</span>
                        <span className="flex items-end">
                            _01
                            <span className="animate-cursor-blink ml-4 text-[#0000FF]">█</span>
                        </span>
                    </div>
                </div>

                {/* Manifesto */}
                <div className="max-w-xl text-lg md:text-xl leading-relaxed font-medium uppercase tracking-wide">
                    <p className="mb-4">
                        <TypewriterText text="GOING DOWN THE ELEVATOR, FLOOR 555." delay={500} />
                    </p>
                    <p className="text-gray-500">
                        <TypewriterText text="WELCOME TO THE ARCHIVE." delay={2500} />
                    </p>
                </div>
            </div>

            {/* Right Content - Portrait */}
            <div className="flex-1 flex items-center justify-center relative z-10">
                <motion.div
                    initial={{ opacity: 0, filter: "blur(10px)" }}
                    animate={{ opacity: 1, filter: "blur(0px)" }}
                    transition={{ duration: 2, delay: 1 }}
                    className="relative w-full max-w-[500px] aspect-square mix-blend-multiply"
                >
                    <img
                        src="/assets/obsidian_portrait.jpg"
                        alt="USER"
                        className="w-full h-full object-contain grayscale contrast-125"
                    />

                    {/* Measurement Lines Overlay */}
                    <div className="absolute inset-0 border border-dashed border-gray-300 rounded-full opacity-20 animate-spin-slow w-full h-full" style={{ animationDuration: '30s' }}></div>
                    <div className="absolute top-1/2 left-0 w-full h-[1px] bg-blue-500/20"></div>
                    <div className="absolute left-1/2 top-0 h-full w-[1px] bg-blue-500/20"></div>
                </motion.div>
            </div>
        </div>
    );
};

export default HeroSection;
