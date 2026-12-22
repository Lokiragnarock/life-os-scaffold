'use client';

import React, { useState } from 'react';
import { Folder } from 'lucide-react';
import FolderView from './FolderView';

const SPLITS = ['PUSH', 'PULL', 'LEGS'];

const GymFolders = () => {
    const [open, setOpen] = useState<string | null>(null);

    return (
        <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                {SPLITS.map((split) => (
                    <button
                        key={split}
                        type="button"
                        onClick={() => setOpen(split)}
                        className="flex items-center gap-3 p-6 border-[3px] border-[#111111] bg-[#FAFAFA] font-mono font-bold tracking-widest shadow-[6px_6px_0px_#111111] hover:bg-[#111111] hover:text-white transition-colors"
                    >
                        <Folder className="w-5 h-5" />
                        {split}/
                    </button>
                ))}
            </div>
            {open && <FolderView key={open} category={open} onClose={() => setOpen(null)} />}
        </>
    );
};

export default GymFolders;
