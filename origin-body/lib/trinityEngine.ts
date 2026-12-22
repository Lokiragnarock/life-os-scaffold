/**
 * TRINITY ENGINE v2.0 - GATED EXPONENTIAL SYSTEM
 * 
 * THE NEW LAW: XP fills potential. Exams unlock levels.
 * 
 * Two merged systems:
 * 1. XP System - Fills the "Potential Bar" (exponential curve)
 * 2. Promotion Exams - Hard gates that must be passed to level up
 * 
 * Result: Impossible to reach high levels without elite physical feats.
 */

// --- TYPES ---

export type GradeTitle =
    | 'CIVILIAN'
    | 'GRADE_4'
    | 'GRADE_3'
    | 'GRADE_2'
    | 'SEMI_GRADE_1'
    | 'GRADE_1'
    | 'SPECIAL_GRADE';

export interface PromotionExam {
    level: number;
    title: GradeTitle;
    displayName: string;
    xpRequired: number;
    requirements: string[];
    description: string;
}

export interface UserStats {
    pushups: number;
    pullups: number;
    dips: number;
    runDistance: number;     // km without stopping
    run5kTime: number;       // minutes
    lSitHold: number;        // seconds
    touchToes: boolean;      // flexibility gate
    muscleUp: boolean;       // skill gate
    planche: boolean;        // ultimate gate
    monthlyRevenue: number;  // economic gate ($)
}

export interface UserProgress {
    totalXP: number;
    currentLevel: number;
    currentGrade: GradeTitle;
    examsPassed: { [level: number]: boolean };
    xpCapped: boolean;           // Hit barrier, needs exam
    pendingExam: PromotionExam | null;
    bestStats: UserStats;
    streak: number;
    lastWorkoutDate: string | null;
    personalRecords: string[];   // List of PR achievements
}

// --- THE NEW LAW: LEVEL THRESHOLDS (Exponential) ---
// Formula: Next_Level_XP = Previous_Level_XP * 1.5 + Base_Cost

export const LEVEL_THRESHOLDS: { level: number; xp: number; title: GradeTitle; displayName: string }[] = [
    { level: 1, xp: 0, title: 'CIVILIAN', displayName: 'Civilian' },
    { level: 2, xp: 500, title: 'GRADE_4', displayName: 'Grade 4' },
    { level: 3, xp: 1500, title: 'GRADE_3', displayName: 'Grade 3' },
    { level: 4, xp: 3500, title: 'GRADE_2', displayName: 'Grade 2' },
    { level: 5, xp: 7500, title: 'SEMI_GRADE_1', displayName: 'Semi-Grade 1' },
    { level: 6, xp: 15000, title: 'GRADE_1', displayName: 'Grade 1' },
    { level: 7, xp: 50000, title: 'SPECIAL_GRADE', displayName: 'Special Grade' },
];

// --- PROMOTION EXAMS (The Hard Gates) ---

export const PROMOTION_EXAMS: PromotionExam[] = [
    {
        level: 1,
        title: 'CIVILIAN',
        displayName: 'Civilian',
        xpRequired: 0,
        requirements: [],
        description: 'Starting point. No exam required.'
    },
    {
        level: 2,
        title: 'GRADE_4',
        displayName: 'Grade 4 Promotion',
        xpRequired: 500,
        requirements: ['10 Perfect Pushups', '2km Run (No Stopping)'],
        description: 'Prove basic conditioning.'
    },
    {
        level: 3,
        title: 'GRADE_3',
        displayName: 'Grade 3 Promotion',
        xpRequired: 1500,
        requirements: ['5 Strict Pullups', 'Touch Toes (Hamstring Flexibility)'],
        description: 'Prove pulling strength and structure.'
    },
    {
        level: 4,
        title: 'GRADE_2',
        displayName: 'Grade 2 Promotion',
        xpRequired: 3500,
        requirements: ['30 Pushups', '5k Run (< 30 min)'],
        description: 'Prove endurance capacity.'
    },
    {
        level: 5,
        title: 'SEMI_GRADE_1',
        displayName: 'Semi-Grade 1 Promotion',
        xpRequired: 7500,
        requirements: ['12 Dips', '10 Pullups', 'L-Sit Hold (10s)'],
        description: 'Prove compound strength.'
    },
    {
        level: 6,
        title: 'GRADE_1',
        displayName: 'Grade 1 Promotion',
        xpRequired: 15000,
        requirements: ['Muscle Up (1 Rep)', '5k Run (< 22 min)'],
        description: 'Prove explosive power and elite cardio.'
    },
    {
        level: 7,
        title: 'SPECIAL_GRADE',
        displayName: 'Special Grade Ascension',
        xpRequired: 50000,
        requirements: ['Planche Hold', 'OR Sub-18 min 5k', 'OR $10k/mo Revenue'],
        description: 'Transcend. Physical OR Economic mastery.'
    },
];

// --- XP SOURCES (Rebalanced: Nerf Grind, Buff Glory) ---

export const XP_SOURCES = {
    // Daily Grind (Nerfed - consistency is the minimum)
    DAILY_RUN_PER_KM: 8,          // Was ~33 per km
    DAILY_WORKOUT: 15,            // Was ~100
    DAILY_WORK_SESSION: 10,       // Was ~100/hour

    // Skill Unlocks (Buffed - evolution is rewarded)
    SKILL_UNLOCK: 250,            // Was 50
    QUEST_COMPLETE: 100,          // Was 50-100

    // Personal Records (Massively Buffed - the ONLY way to climb fast)
    PERSONAL_RECORD: 1000,        // Was 150
    FIRST_TIME_DISTANCE: 500,     // First time hitting a distance milestone
    FIRST_TIME_SKILL: 750,        // First time unlocking a skill

    // Exam Bonuses
    EXAM_PASSED: 500,             // Bonus for passing promotion exam

    // Streak (Capped low - consistency keeps you alive, doesn't level you)
    STREAK_BONUS_PER_DAY: 5,      // Max 25 at 5 days
    MAX_STREAK_DAYS: 5,
} as const;

// --- CORE FUNCTIONS ---

/**
 * Get level based on XP (ignoring exam gates)
 * This tells you your "potential" level
 */
export const getPotentialLevel = (totalXP: number): number => {
    for (let i = LEVEL_THRESHOLDS.length - 1; i >= 0; i--) {
        if (totalXP >= LEVEL_THRESHOLDS[i].xp) {
            return LEVEL_THRESHOLDS[i].level;
        }
    }
    return 1;
};

/**
 * Get actual level based on XP AND passed exams
 * This is the TRUE level - gated by exams
 */
export const getActualLevel = (totalXP: number, examsPassed: { [level: number]: boolean }): number => {
    const potentialLevel = getPotentialLevel(totalXP);

    // Find highest exam passed (or 1 if none)
    let highestExamPassed = 1;
    for (let level = 1; level <= potentialLevel; level++) {
        // Level 1 (Civilian) doesn't need exam
        if (level === 1 || examsPassed[level]) {
            highestExamPassed = level;
        } else {
            break; // Can't skip exams
        }
    }

    return highestExamPassed;
};

/**
 * Check if user has hit the XP cap (needs exam to proceed)
 */
export const isXPCapped = (totalXP: number, examsPassed: { [level: number]: boolean }): boolean => {
    const potential = getPotentialLevel(totalXP);
    const actual = getActualLevel(totalXP, examsPassed);
    return potential > actual;
};

/**
 * Get the pending exam (if XP capped)
 */
export const getPendingExam = (totalXP: number, examsPassed: { [level: number]: boolean }): PromotionExam | null => {
    const actual = getActualLevel(totalXP, examsPassed);
    const potential = getPotentialLevel(totalXP);

    if (potential > actual) {
        const nextLevel = actual + 1;
        return PROMOTION_EXAMS.find(e => e.level === nextLevel) || null;
    }
    return null;
};

/**
 * Get grade title for a level
 */
export const getGradeForLevel = (level: number): GradeTitle => {
    const threshold = LEVEL_THRESHOLDS.find(t => t.level === level);
    return threshold?.title || 'CIVILIAN';
};

/**
 * Get display name for a level
 */
export const getDisplayNameForLevel = (level: number): string => {
    const threshold = LEVEL_THRESHOLDS.find(t => t.level === level);
    return threshold?.displayName || 'Civilian';
};

/**
 * Calculate progress to next level (0-100%)
 */
export const getLevelProgress = (totalXP: number, currentLevel: number): number => {
    const currentThreshold = LEVEL_THRESHOLDS.find(t => t.level === currentLevel);
    const nextThreshold = LEVEL_THRESHOLDS.find(t => t.level === currentLevel + 1);

    if (!currentThreshold) return 0;
    if (!nextThreshold) return 100; // Max level

    const currentXP = currentThreshold.xp;
    const nextXP = nextThreshold.xp;
    const progress = ((totalXP - currentXP) / (nextXP - currentXP)) * 100;

    return Math.min(Math.max(progress, 0), 100);
};

/**
 * Get XP needed for next level
 */
export const getXPForNextLevel = (currentLevel: number): number => {
    const nextThreshold = LEVEL_THRESHOLDS.find(t => t.level === currentLevel + 1);
    return nextThreshold?.xp || Infinity;
};

/**
 * Calculate XP for a grind session (nerfed)
 */
export const calculateGrindXP = (distanceKm: number, workoutDone: boolean, workDone: boolean, streak: number): number => {
    let xp = 0;

    xp += distanceKm * XP_SOURCES.DAILY_RUN_PER_KM;
    if (workoutDone) xp += XP_SOURCES.DAILY_WORKOUT;
    if (workDone) xp += XP_SOURCES.DAILY_WORK_SESSION;

    // Streak bonus (capped)
    const streakDays = Math.min(streak, XP_SOURCES.MAX_STREAK_DAYS);
    xp += streakDays * XP_SOURCES.STREAK_BONUS_PER_DAY;

    return Math.floor(xp);
};

/**
 * Calculate XP for a PR (buffed - this is the path to leveling)
 */
export const calculatePRXP = (isFirstTime: boolean, isSkillUnlock: boolean): number => {
    let xp = XP_SOURCES.PERSONAL_RECORD;

    if (isFirstTime) xp += XP_SOURCES.FIRST_TIME_DISTANCE;
    if (isSkillUnlock) xp += XP_SOURCES.FIRST_TIME_SKILL;

    return xp;
};

// --- STREAK LOGIC ---

export const calculateStreak = (
    lastDate: string | null,
    today: string,
    currentStreak: number
): number => {
    if (!lastDate) return 1;

    const last = new Date(lastDate);
    const now = new Date(today);
    const diffDays = Math.floor((now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return currentStreak; // Same day
    if (diffDays === 1) return currentStreak + 1; // Consecutive
    return 1; // Streak broken
};

// --- DEFAULT USER PROGRESS ---

export const DEFAULT_USER_PROGRESS: UserProgress = {
    totalXP: 0,
    currentLevel: 1,
    currentGrade: 'CIVILIAN',
    examsPassed: { 1: true }, // Civilian has no exam
    xpCapped: false,
    pendingExam: null,
    bestStats: {
        pushups: 0,
        pullups: 0,
        dips: 0,
        runDistance: 0,
        run5kTime: 99,
        lSitHold: 0,
        touchToes: false,
        muscleUp: false,
        planche: false,
        monthlyRevenue: 0,
    },
    streak: 0,
    lastWorkoutDate: null,
    personalRecords: [],
};

// --- GRADE DISPLAY HELPERS ---

export const GRADE_COLORS: Record<GradeTitle, string> = {
    CIVILIAN: 'text-gray-500',
    GRADE_4: 'text-amber-600',
    GRADE_3: 'text-amber-500',
    GRADE_2: 'text-blue-500',
    SEMI_GRADE_1: 'text-purple-500',
    GRADE_1: 'text-red-500',
    SPECIAL_GRADE: 'text-cyan-400',
};

export const GRADE_BG_COLORS: Record<GradeTitle, string> = {
    CIVILIAN: 'bg-gray-500/10',
    GRADE_4: 'bg-amber-600/10',
    GRADE_3: 'bg-amber-500/10',
    GRADE_2: 'bg-blue-500/10',
    SEMI_GRADE_1: 'bg-purple-500/10',
    GRADE_1: 'bg-red-500/10',
    SPECIAL_GRADE: 'bg-cyan-400/10',
};

export const GRADE_GLOW: Record<GradeTitle, string> = {
    CIVILIAN: '',
    GRADE_4: '',
    GRADE_3: '',
    GRADE_2: 'shadow-blue-500/20',
    SEMI_GRADE_1: 'shadow-purple-500/30',
    GRADE_1: 'shadow-red-500/40',
    SPECIAL_GRADE: 'shadow-cyan-400/50 animate-pulse',
};

// --- LEGACY COMPATIBILITY (Deprecated, will remove) ---
export type RankTier = 'IRON' | 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND';
export const RANK_COLORS: Record<RankTier, string> = {
    IRON: 'text-gray-500',
    BRONZE: 'text-amber-700',
    SILVER: 'text-slate-400',
    GOLD: 'text-yellow-500',
    DIAMOND: 'text-cyan-400'
};
export const RANK_BG_COLORS: Record<RankTier, string> = {
    IRON: 'bg-gray-500/10',
    BRONZE: 'bg-amber-700/10',
    SILVER: 'bg-slate-400/10',
    GOLD: 'bg-yellow-500/10',
    DIAMOND: 'bg-cyan-400/10'
};
