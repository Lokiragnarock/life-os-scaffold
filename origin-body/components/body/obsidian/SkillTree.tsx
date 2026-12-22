'use client';

import React from 'react';
import { motion } from 'framer-motion';
import { BODY_SKILL_TREE } from '@/lib/data';
import { useQuestStore } from '@/lib/questStore';

const SkillTree = () => {
    const { nodeStatus, completeQuest } = useQuestStore();

    return (
        <div className="relative w-full h-[600px] bg-[#FAFAFA] rounded-xl overflow-hidden border-[2px] border-[#111111] shadow-[8px_8px_0px_#111111]">

            {/* HEADER for the Component */}
            <div className="absolute top-0 left-0 bg-[#111111] text-white text-[10px] font-mono px-2 py-1 z-20">
                SYSTEM: SORCERER_GRAPH_V1
            </div>

            {/* BACKGROUND GRID (Obsidian Style) */}
            <div className="absolute inset-0 opacity-20 bg-[radial-gradient(#000000_1px,transparent_1px)] [background-size:16px_16px]"></div>

            {/* SVG LAYER FOR CONNECTIONS */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
                {BODY_SKILL_TREE.map((node) => {
                    return node.parents.map((parentId) => {
                        const parent = BODY_SKILL_TREE.find((n) => n.id === parentId);
                        if (!parent) return null;

                        const nodeState = nodeStatus[node.id] || 'locked';
                        const parentState = nodeStatus[parentId] || 'locked';

                        const isUnlocked = nodeState !== 'locked' || parentState === 'completed';
                        const strokeColor = isUnlocked ? '#D4AF37' : '#E5E5E5';
                        const strokeWidth = isUnlocked ? 2 : 1;

                        return (
                            <line
                                key={`${parent.id}-${node.id}`}
                                x1={`${parent.x}%`}
                                y1={`${parent.y}%`}
                                x2={`${node.x}%`}
                                y2={`${node.y}%`}
                                stroke={strokeColor}
                                strokeWidth={strokeWidth}
                                strokeDasharray={isUnlocked ? '0' : '4 4'}
                            />
                        );
                    });
                })}
            </svg>

            {/* NODES LAYER */}
            {BODY_SKILL_TREE.map((node) => {
                const status = nodeStatus[node.id] || 'locked';
                const isActive = status === 'active';
                const isCompleted = status === 'completed';
                const isLocked = status === 'locked';

                return (
                    <motion.div
                        key={node.id}
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        onClick={() => {
                            if (isActive) {
                                completeQuest(node.id);
                            }
                        }}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 z-10 flex flex-col items-center group ${isActive ? 'cursor-pointer' : 'cursor-default'
                            }`}
                        style={{ left: `${node.x}%`, top: `${node.y}%` }}
                    >
                        {/* THE NODE DOT */}
                        <div
                            className={`
                                w-4 h-4 rounded-full border-2 transition-all duration-300
                                ${isCompleted ? 'bg-black border-black shadow-[0_0_10px_rgba(0,0,0,0.5)]' : ''}
                                ${isActive ? 'bg-[#D4AF37] border-[#D4AF37] animate-pulse shadow-[0_0_15px_#D4AF37]' : ''}
                                ${isLocked ? 'bg-gray-200 border-gray-300' : ''}
                            `}
                        />

                        {/* LABEL - Always visible for active/completed, hover for locked */}
                        <div className={`
                            mt-2 px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider
                            bg-white border border-gray-200 rounded shadow-sm
                            whitespace-nowrap z-20 absolute top-4
                            ${isActive ? 'opacity-100 text-[#D4AF37] border-[#D4AF37]' : ''}
                            ${isCompleted ? 'opacity-100 text-black border-black' : ''}
                            ${isLocked ? 'opacity-0 group-hover:opacity-100 text-gray-400' : ''}
                            transition-opacity
                        `}>
                            {/* Name always visible when label shows */}
                            {node.label}

                            {/* CLICK TO COMPLETE - only on hover for active */}
                            {isActive && (
                                <div className="text-[8px] text-black opacity-0 group-hover:opacity-100 transition-opacity">
                                    CLICK TO COMPLETE
                                </div>
                            )}

                            {/* Requirements for locked */}
                            {isLocked && (
                                <div className="text-[8px] text-gray-300">
                                    REQ: {node.parents.join(', ')}
                                </div>
                            )}

                            {/* Done indicator for completed */}
                            {isCompleted && (
                                <div className="text-[8px] text-green-600">✓ DONE</div>
                            )}
                        </div>
                    </motion.div>
                );
            })}
        </div>
    );
};

export default SkillTree;
