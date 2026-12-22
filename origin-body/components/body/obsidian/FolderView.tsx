'use client';

import React, { useState, useEffect } from 'react';
import { X, Square, Minus } from 'lucide-react';

interface FolderViewProps {
    category: string;
    onClose: () => void;
}

const FOLDER_DATA: Record<string, {
    files: string[];
    details: Record<string, {
        title: string;
        sets: string;
        reps: string;
        tempo: string;
        warning: string;
        diagramKey: string;
    }>
}> = {
    PUSH: {
        files: ['01_Bench_Press.exe', '02_Overhead_Press.txt', '03_Incline_Dumbbell.dat', '04_Dips.log'],
        details: {
            '01_Bench_Press.exe': {
                title: 'BENCH PRESS', sets: '4', reps: '8-12', tempo: '3-0-1-0', warning: 'Keep scapula retracted', diagramKey: 'BENCH'
            },
            '02_Overhead_Press.txt': {
                title: 'OVERHEAD PRESS', sets: '3', reps: '8-10', tempo: '2-0-1-0', warning: 'Core tight, glutes engaged', diagramKey: 'PRESS'
            },
            '03_Incline_Dumbbell.dat': {
                title: 'INCLINE DUMBBELL', sets: '3', reps: '10-12', tempo: '3-0-1-0', warning: 'Control the descent', diagramKey: 'INCLINE'
            },
            '04_Dips.log': {
                title: 'DIPS', sets: '3', reps: 'Failure', tempo: '2-0-1-0', warning: 'Don\'t flair elbows', diagramKey: 'DIPS'
            }
        }
    },
    PULL: {
        files: ['01_Deadlift.exe', '02_Pull_Up.sys', '03_Barbell_Row.dat', '04_Face_Pull.log'],
        details: {
            '01_Deadlift.exe': {
                title: 'DEADLIFT', sets: '3', reps: '5', tempo: 'X-X-X-X', warning: 'Neutral spine always', diagramKey: 'DEADLIFT'
            },
            '02_Pull_Up.sys': {
                title: 'PULL UP', sets: '4', reps: 'Failure', tempo: '2-0-1-1', warning: 'Full range of motion', diagramKey: 'PULLUP'
            },
            '03_Barbell_Row.dat': {
                title: 'BARBELL ROW', sets: '4', reps: '8-12', tempo: '2-0-1-0', warning: 'Torso parallel to ground', diagramKey: 'ROW'
            },
            '04_Face_Pull.log': {
                title: 'FACE PULL', sets: '3', reps: '15-20', tempo: '2-1-1-1', warning: 'Focus on rear delts', diagramKey: 'FACEPULL'
            }
        }
    },
    LEGS: {
        files: ['01_Squat.exe', '02_RDL.txt', '03_Lunge.dat', '04_Calf_Raise.log'],
        details: {
            '01_Squat.exe': {
                title: 'SQUAT', sets: '4', reps: '6-8', tempo: '3-0-1-0', warning: 'Knees track over toes', diagramKey: 'SQUAT'
            },
            '02_RDL.txt': {
                title: 'ROMANIAN DEADLIFT', sets: '3', reps: '8-12', tempo: '3-0-1-0', warning: 'Hinge at hips', diagramKey: 'RDL'
            },
            '03_Lunge.dat': {
                title: 'WALKING LUNGE', sets: '3', reps: '12', tempo: '2-0-1-0', warning: 'Upright torso', diagramKey: 'LUNGE'
            },
            '04_Calf_Raise.log': {
                title: 'CALF RAISE', sets: '4', reps: '15-20', tempo: '2-1-1-0', warning: 'Full stretch at bottom', diagramKey: 'CALF'
            }
        }
    }
};

const ASCII_DIAGRAMS: Record<string, string> = {
    BENCH: `
      .:=++=-.          .-=++=:.
    :+#%%%%%%#+:      :+#%%%%%%#+:
   -*%%%%%%%%%%*-====-*%%%%%%%%%%*-
   -*%%%%%%%%%%*-====-*%%%%%%%%%%*-
    :+#%%%%%%#+:      :+#%%%%%%#+:
      .:=++=-.          .-=++=:.

    ==============================
    ::::::::::::::::::::::::::::::
    `,
    PRESS: `
      |   |
     _O___O_
      \\O/
       |
      / \\
    `,
    INCLINE: `
      \\
       \\  O__|__O
        \\   /
         \\ /
          |
    `,
    DIPS: `
    |  |
   /|  |\\
    |  |
    |  |
    `,
    DEADLIFT: `
       O
      /|\\
     / | \\
    O--|--O
    `,
    PULLUP: `
   |_______|
     \\O/
      |
     / \\
    `,
    ROW: `
      __O__
     /  |  \\
    O-------O
       / \\
    `,
    FACEPULL: `
    <-- O-[ ]
       /|
      / \\
    `,
    SQUAT: `
      |---|
      /   \\
     /  |  \\
    |   |   |
    |   |   |
    `,
    RDL: `
      |---|
      /   \\
     |  |  |
      \\ /
      | |
    `,
    LUNGE: `
       O
      /|\\
     / | \\
      / \\
     /   \\
    `,
    CALF: `
       O
      /|\\
       |
      / \\
     _   _
    `
};

const FolderView: React.FC<FolderViewProps> = ({ category, onClose }) => {
    // Default to the first file in the category if available
    const [selectedFile, setSelectedFile] = useState<string>('');

    useEffect(() => {
        const catData = FOLDER_DATA[category];
        if (catData && catData.files.length > 0) {
            setSelectedFile(catData.files[0]);
        }
    }, [category]);

    const catData = FOLDER_DATA[category] || FOLDER_DATA['PUSH']; // Fallback
    const currentDetails = catData.details[selectedFile];

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-8 bg-[#FAFAFA]/90 backdrop-blur-sm">
            <div className="w-full max-w-4xl h-full max-h-[600px] border-[3px] border-[#111111] bg-[#FAFAFA] flex flex-col shadow-[16px_16px_0px_#111111]">

                {/* Window Header */}
                <div className="h-12 border-b-[3px] border-[#111111] flex items-center justify-between px-4 bg-[#FAFAFA]">
                    <div className="flex items-center gap-4">
                        <button onClick={onClose} className="hover:bg-[#111111] hover:text-white p-1 border border-[#111111] rounded-sm transition-colors">
                            <X className="w-4 h-4" />
                        </button>
                        <span className="font-bold text-lg tracking-widest">{category}_DIRECTORY</span>
                    </div>
                    <div className="flex gap-2">
                        <Minus className="w-4 h-4" />
                        <Square className="w-4 h-4" />
                        <X className="w-4 h-4 cursor-pointer" onClick={onClose} />
                    </div>
                </div>

                {/* Content Grid */}
                <div className="flex-1 flex overflow-hidden">

                    {/* Left Panel: File Index */}
                    <div className="w-[30%] border-r-[3px] border-[#111111] p-6 flex flex-col gap-2 overflow-y-auto">
                        <div className="text-sm font-bold mb-4 underline decoration-2 underline-offset-4">FILES:</div>
                        {catData.files.map((file) => (
                            <div
                                key={file}
                                onClick={() => setSelectedFile(file)}
                                className={`p-2 font-mono text-sm cursor-pointer transition-colors ${selectedFile === file
                                    ? 'bg-[#111111] text-white hover:bg-[#111111]'
                                    : 'hover:bg-gray-200 text-[#111111]'
                                    }`}
                            >
                                {selectedFile === file ? '> ' : '  '}{file}
                            </div>
                        ))}
                    </div>

                    {/* Right Panel: Viewer */}
                    <div className="flex-1 p-8 overflow-y-auto font-mono">
                        {currentDetails ? (
                            <>
                                <div className="border-b-2 border-[#111111] pb-4 mb-8">
                                    <h2 className="text-3xl font-bold uppercase mb-2">EXECUTION_MANUAL: {currentDetails.title}</h2>
                                    <div className="text-gray-500">==== 3 0 1 1 1 1</div>
                                </div>

                                <div className="grid grid-cols-2 gap-12">
                                    <div className="space-y-6 text-lg">
                                        <div><span className="font-bold">Sets:</span> {currentDetails.sets}</div>
                                        <div><span className="font-bold">Reps:</span> {currentDetails.reps}</div>
                                        <div><span className="font-bold">Tempo:</span> {currentDetails.tempo}</div>

                                        <div className="pt-8">
                                            <div className="font-bold border-b border-black mb-2">WARNING:</div>
                                            <div className="bg-[#FF3333] text-white inline-block px-2 font-bold">
                                                {currentDetails.warning}
                                            </div>
                                        </div>
                                    </div>

                                    {/* ASCII Diagram */}
                                    <div className="border border-dashed border-[#111111] p-8 flex items-center justify-center bg-gray-50">
                                        <pre className="font-mono text-xs leading-none">
                                            {ASCII_DIAGRAMS[currentDetails.diagramKey] || ASCII_DIAGRAMS['BENCH']}
                                        </pre>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <div className="flex items-center justify-center h-full text-gray-400 uppercase tracking-widest">
                                Select a file to view data
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default FolderView;
