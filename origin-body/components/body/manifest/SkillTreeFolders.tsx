'use client';

import React, { useState } from 'react';
import { X, Square, Minus, Folder, FileText, Check, Lock, Zap } from 'lucide-react';
import { BODY_SKILL_TREE } from '@/lib/data';
import { useQuestStore } from '@/lib/questStore';

// Exercise descriptions
const EXERCISE_DESCRIPTIONS: Record<string, { about: string; howTo: string }> = {
    'root': {
        about: 'The starting point. Your body is the vessel for everything.',
        howTo: 'Acknowledge your physical form as the foundation of all achievement.'
    },
    // STRUCTURE
    'struct_1': {
        about: 'Full body posture assessment. Identify asymmetries, forward head posture, hip tilts, and joint imbalances.',
        howTo: 'Take photos front/side/back. Check: ear over shoulder, shoulder over hip, hip over ankle. Note any deviations.'
    },
    'struct_2': {
        about: 'Reset the right side dominance pattern. Most people over-use their right side creating rotation and tilt.',
        howTo: '90/90 hip shift drill. Left side breathing. Right glute inhibition. 5-10 min daily.'
    },
    'struct_3': {
        about: 'Proper tongue posture (mewing). The tongue should suction to the roof of the mouth, creating facial structure.',
        howTo: 'Lips closed, teeth lightly touching, entire tongue suctioned to palate. Hold all day. Check during work.'
    },
    'struct_4': {
        about: 'Neck strengthening for posture correction. Eliminates forward head and builds a solid cervical foundation.',
        howTo: 'Neck curls, extensions, and isometric holds. Iron Neck device or manual resistance. 3x/week.'
    },
    // PUSH
    'push_1': {
        about: 'Build pushing endurance before intensity. Accumulate 50+ pushups per session using ladder sets.',
        howTo: 'Ladder: 1-2-3-4-5-4-3-2-1 = 25 reps. Rest as needed. Repeat. Goal: 50+ total reps with good form.'
    },
    'push_2': {
        about: 'Strengthen the scapular protraction (pushing your shoulders forward). Critical for planche.',
        howTo: 'Scapular pushups, plank protractions, serratus wall slides. 3x15. Focus on full protraction.'
    },
    'push_3': {
        about: 'The foundation of planche. Lean forward with locked arms, shifting weight over hands.',
        howTo: 'Hands on floor, lean forward until shoulders past wrists. Hold 30s. Progress angle over weeks.'
    },
    'push_4': {
        about: 'The ultimate push strength. A pushup at 90 degrees - basically a planche pushup.',
        howTo: 'Full body parallel to ground, lower and press. Requires years of progressions.'
    },
    // PULL
    'pull_1': {
        about: 'Build grip and shoulder stability. Decompress spine. Foundation for all hanging work.',
        howTo: 'Hang from bar with relaxed shoulders. Build to 60 seconds continuous. Do daily.'
    },
    'pull_2': {
        about: 'Eccentric (lowering) pullups. Build strength through the hardest part of the movement.',
        howTo: 'Jump to top of pullup, lower slowly (5 seconds) to dead hang. 5 reps x 3 sets.'
    },
    'pull_3': {
        about: 'Pull with power, not just strength. Speed pulls that generate momentum.',
        howTo: 'Pull explosively, trying to get chest to bar. Focus on speed and power generation.'
    },
    'pull_4': {
        about: 'The ultimate pull achievement. Transition from below the bar to above it in one motion.',
        howTo: 'Explosive pull + hip drive + transition + dip. Requires strength + technique.'
    },
    // ENGINE
    'eng_1': {
        about: 'Incline walking for cardiovascular base. Zone 2 cardio without joint stress.',
        howTo: '30 min walk at 15% incline, 3-3.5 mph. Heart rate 120-140. Daily or 5x/week.'
    },
    'eng_2': {
        about: 'Hip stability drill. Lock hips against wall to activate glutes and fix pelvic tilt.',
        howTo: 'Back against wall, feet 6 inches out. Press lower back flat. Hold 30s. 3 sets.'
    },
    'eng_3': {
        about: 'Unilateral leg strength. Fix imbalances between left and right leg.',
        howTo: 'Rear foot elevated on bench. Lower until thigh parallel. 10 reps each leg. 3 sets.'
    },
    'eng_4': {
        about: 'Sprint mechanics. Explosive speed and power through proper running form.',
        howTo: '10-second max effort sprints. Full recovery between. 6-8 reps. 2x/week.'
    }
};

// Group skill tree nodes by branch
const getBranches = () => {
    const branches: Record<string, typeof BODY_SKILL_TREE> = {};

    BODY_SKILL_TREE.forEach(node => {
        const branch = node.branch || 'ROOT';
        if (!branches[branch]) {
            branches[branch] = [];
        }
        branches[branch].push(node);
    });

    return branches;
};

const SkillTreeFolders = () => {
    const branches = getBranches();
    const branchNames = Object.keys(branches);

    const [selectedBranch, setSelectedBranch] = useState<string>('STRUCTURE');
    const [selectedNode, setSelectedNode] = useState<string>('struct_1');

    const { nodeStatus, completeQuest } = useQuestStore();

    const currentNodes = branches[selectedBranch] || [];
    const currentNodeData = BODY_SKILL_TREE.find(n => n.id === selectedNode);
    const currentDescription = EXERCISE_DESCRIPTIONS[selectedNode];

    const getStatusIcon = (status: string) => {
        if (status === 'completed') return <Check className="w-3 h-3 text-green-600" />;
        if (status === 'active') return <Zap className="w-3 h-3 text-[#D4AF37]" />;
        return <Lock className="w-3 h-3 text-gray-400" />;
    };

    const getStatusLabel = (status: string) => {
        if (status === 'completed') return '[DONE]';
        if (status === 'active') return '[ACTIVE]';
        return '[LOCKED]';
    };

    const getBranchColor = (branch: string) => {
        switch (branch) {
            case 'STRUCTURE': return '#4A90D9';
            case 'PUSH': return '#E53935';
            case 'PULL': return '#7B1FA2';
            case 'ENGINE': return '#43A047';
            default: return '#D4AF37';
        }
    };

    return (
        <div className="w-full border-[3px] border-[#111111] bg-[#FAFAFA] flex flex-col shadow-[8px_8px_0px_#111111]">

            {/* Window Header */}
            <div className="h-10 border-b-[3px] border-[#111111] flex items-center justify-between px-4 bg-[#111111] text-white">
                <div className="flex items-center gap-2">
                    <Folder className="w-4 h-4" />
                    <span className="font-bold text-sm tracking-widest font-mono">FOLDER</span>
                </div>
                <div className="flex gap-2 text-gray-400">
                    <Minus className="w-4 h-4" />
                    <Square className="w-4 h-4" />
                    <X className="w-4 h-4" />
                </div>
            </div>

            {/* Content Grid */}
            <div className="flex h-[420px]">

                {/* Left Panel: Branches (Folders) */}
                <div className="w-[25%] border-r-[3px] border-[#111111] p-3 flex flex-col gap-1 overflow-y-auto bg-gray-50">
                    <div className="text-[9px] font-bold mb-2 text-gray-400 tracking-widest font-mono">BRANCHES</div>
                    {branchNames.map((branch) => {
                        const branchNodes = branches[branch];
                        const completed = branchNodes.filter(n => nodeStatus[n.id] === 'completed').length;

                        return (
                            <div
                                key={branch}
                                onClick={() => {
                                    setSelectedBranch(branch);
                                    const firstNode = branches[branch][0];
                                    if (firstNode) setSelectedNode(firstNode.id);
                                }}
                                className={`p-2 font-mono text-[10px] cursor-pointer transition-colors flex items-center gap-2 ${selectedBranch === branch
                                        ? 'bg-[#111111] text-white'
                                        : 'hover:bg-gray-200 text-[#111111]'
                                    }`}
                            >
                                <div
                                    className="w-2 h-2 rounded-full"
                                    style={{ backgroundColor: getBranchColor(branch) }}
                                />
                                <span className="flex-1">{branch}/</span>
                                <span className="text-[8px] opacity-60">{completed}/{branchNodes.length}</span>
                            </div>
                        );
                    })}
                </div>

                {/* Middle Panel: Nodes (Files) */}
                <div className="w-[30%] border-r-[3px] border-[#111111] p-3 overflow-y-auto">
                    <div className="text-[9px] font-bold mb-2 text-gray-400 tracking-widest font-mono">
                        /{selectedBranch}/
                    </div>

                    <div className="space-y-1">
                        {currentNodes.map((node, index) => {
                            const status = nodeStatus[node.id] || 'locked';

                            return (
                                <div
                                    key={node.id}
                                    onClick={() => setSelectedNode(node.id)}
                                    className={`p-2 cursor-pointer transition-all flex items-center gap-2 ${selectedNode === node.id
                                            ? 'bg-[#111111] text-white'
                                            : status === 'active'
                                                ? 'bg-[#D4AF37]/20 hover:bg-[#D4AF37]/30'
                                                : status === 'completed'
                                                    ? 'bg-green-50 hover:bg-green-100'
                                                    : 'text-gray-400 hover:bg-gray-100'
                                        }`}
                                >
                                    {getStatusIcon(status)}
                                    <span className="text-[10px] font-mono flex-1 truncate">
                                        {node.label}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Right Panel: Node Details with Description */}
                <div className="flex-1 p-4 overflow-y-auto font-mono bg-white">
                    {currentNodeData && (
                        <>
                            <div className="border-b-2 border-[#111111] pb-2 mb-3">
                                <h2 className="text-base font-bold uppercase">{currentNodeData.label}</h2>
                                <div className="flex items-center gap-2 mt-1">
                                    <div
                                        className="w-2 h-2 rounded-full"
                                        style={{ backgroundColor: getBranchColor(currentNodeData.branch || 'ROOT') }}
                                    />
                                    <span className="text-[10px] text-gray-400">{currentNodeData.branch || 'ROOT'}</span>
                                    <span className={`px-1.5 py-0.5 text-[9px] font-bold ${nodeStatus[currentNodeData.id] === 'completed'
                                            ? 'bg-green-500 text-white'
                                            : nodeStatus[currentNodeData.id] === 'active'
                                                ? 'bg-[#D4AF37] text-black'
                                                : 'bg-gray-200 text-gray-500'
                                        }`}>
                                        {getStatusLabel(nodeStatus[currentNodeData.id] || 'locked')}
                                    </span>
                                </div>
                            </div>

                            {/* About Section */}
                            {currentDescription && (
                                <div className="mb-4">
                                    <div className="text-[9px] font-bold text-gray-400 mb-1">ABOUT</div>
                                    <p className="text-[11px] leading-relaxed text-gray-700">
                                        {currentDescription.about}
                                    </p>
                                </div>
                            )}

                            {/* How To Section */}
                            {currentDescription && (
                                <div className="mb-4 p-2 bg-gray-50 border border-gray-200">
                                    <div className="text-[9px] font-bold text-gray-400 mb-1">HOW TO</div>
                                    <p className="text-[10px] leading-relaxed text-gray-600">
                                        {currentDescription.howTo}
                                    </p>
                                </div>
                            )}

                            {/* Stats */}
                            <div className="grid grid-cols-2 gap-2 text-[10px] mb-4">
                                <div className="p-2 bg-gray-50 border border-gray-200">
                                    <div className="text-[8px] text-gray-400">XP REWARD</div>
                                    <div className="font-bold text-[#D4AF37]">+{currentNodeData.xp}</div>
                                </div>
                                <div className="p-2 bg-gray-50 border border-gray-200">
                                    <div className="text-[8px] text-gray-400">REQUIRES</div>
                                    <div className="font-bold text-[10px]">
                                        {currentNodeData.parents.length > 0 ? currentNodeData.parents.join(' + ') : 'NONE'}
                                    </div>
                                </div>
                            </div>

                            {/* Complete Button (if active) */}
                            {nodeStatus[currentNodeData.id] === 'active' && (
                                <button
                                    onClick={() => completeQuest(currentNodeData.id)}
                                    className="w-full py-2 bg-[#D4AF37] text-black font-bold text-[10px] tracking-widest hover:bg-black hover:text-[#D4AF37] transition-colors"
                                >
                                    MARK COMPLETE
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default SkillTreeFolders;
