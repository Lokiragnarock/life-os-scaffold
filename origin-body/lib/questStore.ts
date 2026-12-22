import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { BODY_SKILL_TREE } from './data';
import {
    GradeTitle,
    getActualLevel,
    getPotentialLevel,
    isXPCapped,
    getPendingExam,
    getGradeForLevel,
    getDisplayNameForLevel,
    getLevelProgress,
    XP_SOURCES,
    PROMOTION_EXAMS,
    PromotionExam
} from './trinityEngine';

// --- GATED EXPONENTIAL SYSTEM STATE ---

interface QuestState {
    // Skill Tree Status
    nodeStatus: { [id: string]: 'locked' | 'active' | 'completed' };

    // XP System (fills potential)
    totalXP: number;

    // Level System (gated by exams)
    potentialLevel: number;     // What XP qualifies you for
    actualLevel: number;        // What you've earned via exams
    currentGrade: GradeTitle;
    gradeDisplayName: string;

    // Exam System (the hard gates)
    examsPassed: { [level: number]: boolean };
    xpCapped: boolean;
    pendingExam: PromotionExam | null;

    // Actions
    completeQuest: (id: string) => void;
    passExam: (level: number) => void;
    logPersonalRecord: (prName: string) => void;
    getActiveQuests: () => typeof BODY_SKILL_TREE;
    getCompletedQuests: () => typeof BODY_SKILL_TREE;
    resetProgress: () => void;
}

// Initialize status from static data
const getInitialStatus = () => {
    return BODY_SKILL_TREE.reduce((acc, node) => ({
        ...acc,
        [node.id]: node.status as 'locked' | 'active' | 'completed'
    }), {} as { [id: string]: 'locked' | 'active' | 'completed' });
};

// Initial exam state
const getInitialExamsPassed = (): { [level: number]: boolean } => ({
    1: true,  // Civilian - no exam
});

export const useQuestStore = create<QuestState>()(
    persist(
        (set, get) => ({
            // --- INITIAL STATE (Recalculated) ---
            nodeStatus: getInitialStatus(),
            totalXP: 0,
            potentialLevel: 1,
            actualLevel: 1,
            currentGrade: 'CIVILIAN',
            gradeDisplayName: 'Civilian',
            examsPassed: getInitialExamsPassed(),
            xpCapped: false,
            pendingExam: null,

            // --- QUEST COMPLETION (Skill Tree) ---
            completeQuest: (id: string) => {
                const { nodeStatus, totalXP, examsPassed } = get();

                const targetNode = BODY_SKILL_TREE.find(n => n.id === id);
                if (!targetNode) return;
                if (nodeStatus[id] === 'completed') return;

                // XP from skill unlock is buffed in new system
                const xpGain = XP_SOURCES.SKILL_UNLOCK;
                const newXP = totalXP + xpGain;

                // Recalculate levels
                const newPotential = getPotentialLevel(newXP);
                const newActual = getActualLevel(newXP, examsPassed);
                const newXPCapped = isXPCapped(newXP, examsPassed);
                const newPendingExam = getPendingExam(newXP, examsPassed);

                // Cascade unlock children
                const nextStatus = { ...nodeStatus };
                nextStatus[id] = 'completed';

                const children = BODY_SKILL_TREE.filter(n => n.parents.includes(id));
                children.forEach(child => {
                    const allParentsDone = child.parents.every(p => nextStatus[p] === 'completed');
                    if (allParentsDone && nextStatus[child.id] === 'locked') {
                        nextStatus[child.id] = 'active';
                        console.log(`[SYSTEM] Unlocked: ${child.label}`);
                    }
                });

                set({
                    nodeStatus: nextStatus,
                    totalXP: newXP,
                    potentialLevel: newPotential,
                    actualLevel: newActual,
                    currentGrade: getGradeForLevel(newActual),
                    gradeDisplayName: getDisplayNameForLevel(newActual),
                    xpCapped: newXPCapped,
                    pendingExam: newPendingExam,
                });

                console.log(`[SYSTEM] Completed: ${targetNode.label} (+${xpGain} XP)`);
                if (newXPCapped) {
                    console.log(`[BARRIER] XP CAPPED. Exam required for Level ${newActual + 1}`);
                }
            },

            // --- PROMOTION EXAM PASS ---
            passExam: (level: number) => {
                const { totalXP, examsPassed } = get();

                // Verify XP requirement is met
                const exam = PROMOTION_EXAMS.find(e => e.level === level);
                if (!exam) return;
                if (totalXP < exam.xpRequired) {
                    console.log(`[EXAM FAILED] Not enough XP. Need ${exam.xpRequired}, have ${totalXP}`);
                    return;
                }

                // Pass the exam
                const newExamsPassed = { ...examsPassed, [level]: true };
                const bonusXP = XP_SOURCES.EXAM_PASSED;
                const newXP = totalXP + bonusXP;

                // Recalculate
                const newActual = getActualLevel(newXP, newExamsPassed);
                const newXPCapped = isXPCapped(newXP, newExamsPassed);
                const newPendingExam = getPendingExam(newXP, newExamsPassed);

                set({
                    examsPassed: newExamsPassed,
                    totalXP: newXP,
                    actualLevel: newActual,
                    currentGrade: getGradeForLevel(newActual),
                    gradeDisplayName: getDisplayNameForLevel(newActual),
                    xpCapped: newXPCapped,
                    pendingExam: newPendingExam,
                });

                console.log(`[PROMOTION] EXAM PASSED! Now ${getDisplayNameForLevel(newActual)} (+${bonusXP} XP bonus)`);
            },

            // --- PERSONAL RECORD LOG (Big XP) ---
            logPersonalRecord: (prName: string) => {
                const { totalXP, examsPassed } = get();

                const xpGain = XP_SOURCES.PERSONAL_RECORD;
                const newXP = totalXP + xpGain;

                const newPotential = getPotentialLevel(newXP);
                const newXPCapped = isXPCapped(newXP, examsPassed);
                const newPendingExam = getPendingExam(newXP, examsPassed);

                set({
                    totalXP: newXP,
                    potentialLevel: newPotential,
                    xpCapped: newXPCapped,
                    pendingExam: newPendingExam,
                });

                console.log(`[PR] ${prName}! (+${xpGain} XP)`);
            },

            // --- QUERIES ---
            getActiveQuests: () => {
                const { nodeStatus } = get();
                return BODY_SKILL_TREE.filter(node => nodeStatus[node.id] === 'active');
            },

            getCompletedQuests: () => {
                const { nodeStatus } = get();
                return BODY_SKILL_TREE.filter(node => nodeStatus[node.id] === 'completed');
            },

            // --- RESET ---
            resetProgress: () => {
                set({
                    nodeStatus: getInitialStatus(),
                    totalXP: 0,
                    potentialLevel: 1,
                    actualLevel: 1,
                    currentGrade: 'CIVILIAN',
                    gradeDisplayName: 'Civilian',
                    examsPassed: { 1: true },
                    xpCapped: false,
                    pendingExam: null,
                });
            }
        }),
        { name: 'origin-gated-exponential-v2' }
    )
);
