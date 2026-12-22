'use client';

import React from 'react';
import ObsidianLayout from './ObsidianLayout';
import HeroSection from './HeroSection';
import SkillTree from './SkillTree';
import GymFolders from './GymFolders';
import LivingManifest from '../manifest/LivingManifest';
import SkillTreeFolders from '../manifest/SkillTreeFolders';

const ObsidianApp = () => {
    return (
        <ObsidianLayout>
            <div className="min-h-screen flex flex-col max-w-5xl mx-auto w-full px-6">
                <HeroSection />

                <div className="pb-12">
                    <SkillTree />
                </div>

                {/* LIVING MANIFEST - QUEST BOARD */}
                <div className="pb-12">
                    <div className="mb-6">
                        <h2 className="text-sm font-bold tracking-[0.1em] uppercase text-gray-500 font-mono">
                            [ OPERATOR&apos;S MANIFEST ]
                        </h2>
                    </div>
                    <LivingManifest />
                </div>

                {/* GYM FOLDERS - SETS, REPS, TEMPO */}
                <div className="pb-12">
                    <h2 className="mb-6 text-sm font-bold tracking-[0.1em] uppercase text-gray-500 font-mono">
                        [ GYM FOLDERS ]
                    </h2>
                    <GymFolders />
                </div>

                {/* SKILL TREE FOLDERS - SEPARATE SECTION */}
                <div className="pb-24">
                    <SkillTreeFolders />
                </div>
            </div>
        </ObsidianLayout>
    );
};

export default ObsidianApp;
