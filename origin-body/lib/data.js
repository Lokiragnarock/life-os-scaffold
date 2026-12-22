

export const RANK_STANDARDS = {
    IRON: { label: "IRON", badge: "The Sleeper", pullups: 0, dips: 0, runTime: 35.0, lSit: 0, skill: 0 }, // Unranked
    BRONZE: { label: "BRONZE", badge: "The Recruit", pullups: 3, dips: 8, runTime: 32.0, lSit: 5, skill: 1 }, // Pushup Form
    SILVER: { label: "SILVER", badge: "The Soldier", pullups: 8, dips: 15, runTime: 28.0, lSit: 10, skill: 2 }, // Knee Raises
    GOLD: { label: "GOLD", badge: "The Athlete", pullups: 12, dips: 20, runTime: 25.0, lSit: 20, skill: 3 }, // Pistol Squat
    PLATINUM: { label: "PLATINUM", badge: "The Operator", pullups: 18, dips: 30, runTime: 22.5, lSit: 30, skill: 4 }, // Muscle Up
    DIAMOND: { label: "DIAMOND", badge: "The Elite", pullups: 25, dips: 45, runTime: 20.0, lSit: 60, skill: 5 }, // Back Lever
    OMNI: { label: "OMNI", badge: "The Apex", pullups: 25, dips: 50, runTime: 18.5, lSit: 60, skill: 6 } // Front Lever (Simulated max)
};

// Skill Mapping: 0=None, 1=Pushup Mastery, 2=Knee Raises, 3=Pistol Squat, 4=Muscle Up, 5=Back Lever, 6=Front Lever
const SKILL_MAP = ["None", "Pushup Mastery", "Knee Raises", "Pistol Squat", "Muscle Up", "Back Lever", "Front Lever"];

// Starting stats. Run time is minutes for 5 km (lower is better).
const userStats = { pullups: 0, dips: 0, runTime: 40, lSit: 0, skill: 0 };

// Strict Mode Calculation
const calculateRank = (stats) => {
    const tiers = ['OMNI', 'DIAMOND', 'PLATINUM', 'GOLD', 'SILVER', 'BRONZE', 'IRON'];

    // Find the highest tier where ALL stats are met
    for (const tier of tiers) {
        const std = RANK_STANDARDS[tier];
        const runMet = stats.runTime <= std.runTime; // Lower is better
        const othersMet = stats.pullups >= std.pullups &&
            stats.dips >= std.dips &&
            stats.lSit >= std.lSit &&
            stats.skill >= std.skill;

        if (runMet && othersMet) return tier;
    }
    return 'IRON';
};

const getNextRank = (currentRank) => {
    const order = ['IRON', 'BRONZE', 'SILVER', 'GOLD', 'PLATINUM', 'DIAMOND', 'OMNI'];
    const idx = order.indexOf(currentRank);
    return idx < order.length - 1 ? order[idx + 1] : 'OMNI';
};

const identifyBottleneck = (stats, currentRank, nextRank) => {
    if (currentRank === 'OMNI') return null;
    const req = RANK_STANDARDS[nextRank];
    let bottlenecks = [];

    if (stats.runTime > req.runTime) bottlenecks.push("Endurance (Run)");
    if (stats.pullups < req.pullups) bottlenecks.push("Strength (Pullups)");
    if (stats.dips < req.dips) bottlenecks.push("Power (Dips)");
    if (stats.lSit < req.lSit) bottlenecks.push("Core (L-Sit)");
    if (stats.skill < req.skill) bottlenecks.push("Skill");

    return bottlenecks.length > 0 ? bottlenecks[0] : null; // Return primary bottleneck
};

const currentRank = calculateRank(userStats);
const nextRank = getNextRank(currentRank);
const bottleneck = identifyBottleneck(userStats, currentRank, nextRank);

// --- SKILL TREE ---
// Logic: STRUCTURE before FORCE. Fix the chassis before adding horsepower.

export const BODY_SKILL_TREE = [
    // --- THE ROOT (ORIGIN) ---
    {
        id: 'root',
        label: 'THE VESSEL',
        branch: 'ROOT',
        x: 50,
        y: 50,
        status: 'mastered',
        xp: 0,
        parents: []
    },

    // ---------------------------------------------------------
    // BRANCH 1: STRUCTURE (The Aesthetic & Alignment)
    // Priority: HIGHEST - Cannot build skyscraper on swamp
    // ---------------------------------------------------------
    {
        id: 'struct_1',
        label: 'Bio-Scan',
        branch: 'STRUCTURE',
        x: 50,
        y: 35,
        status: 'active',
        xp: 50,
        parents: ['root']
    },
    {
        id: 'struct_2',
        label: 'Right Side Reset',
        branch: 'STRUCTURE',
        x: 40,
        y: 25,
        status: 'locked',
        xp: 150,
        parents: ['struct_1']
    },
    {
        id: 'struct_3',
        label: 'The King Hold', // Mewing/Suction
        branch: 'STRUCTURE',
        x: 60,
        y: 25,
        status: 'locked',
        xp: 200,
        parents: ['struct_1']
    },
    {
        id: 'struct_armor',
        label: 'Joint Armor', // Reverse Walking / VMO Strengthening (Knees Over Toes)
        branch: 'STRUCTURE',
        x: 50,
        y: 20,
        status: 'locked',
        xp: 50,
        parents: ['struct_1']
    },
    {
        id: 'struct_4',
        label: 'Iron Neck',
        branch: 'STRUCTURE',
        x: 50,
        y: 10,
        status: 'locked',
        xp: 500,
        parents: ['struct_2', 'struct_3', 'struct_armor']
    },

    // ---------------------------------------------------------
    // BRANCH 2: FORCE (Push Strength)
    // ---------------------------------------------------------
    {
        id: 'push_1',
        label: 'Volume Accumulation', // The "Ladder" 15+ Reps
        branch: 'PUSH',
        x: 25,
        y: 40,
        status: 'active',
        xp: 100,
        parents: ['root']
    },
    {
        id: 'push_2',
        label: 'Scapular Armor', // Protraction Strength
        branch: 'PUSH',
        x: 15,
        y: 30,
        status: 'locked',
        xp: 250,
        parents: ['push_1', 'struct_2'] // Requires Right Side Reset
    },
    {
        id: 'push_3',
        label: 'Planche Lean',
        branch: 'PUSH',
        x: 10,
        y: 15,
        status: 'locked',
        xp: 500,
        parents: ['push_2']
    },
    {
        id: 'push_4',
        label: '90° Pushup', // Gojo Status
        branch: 'PUSH',
        x: 20,
        y: 5,
        status: 'locked',
        xp: 1000,
        parents: ['push_3', 'struct_4'] // Requires Iron Neck
    },

    // ---------------------------------------------------------
    // BRANCH 3: GRAVITY (Pull Strength)
    // ---------------------------------------------------------
    {
        id: 'pull_1',
        label: 'Dead Hang (1m)',
        branch: 'PULL',
        x: 75,
        y: 40,
        status: 'active',
        xp: 100,
        parents: ['root']
    },
    {
        id: 'pull_2',
        label: 'Negatives',
        branch: 'PULL',
        x: 85,
        y: 30,
        status: 'locked',
        xp: 250,
        parents: ['pull_1']
    },
    {
        id: 'pull_3',
        label: 'Explosive Pull',
        branch: 'PULL',
        x: 90,
        y: 15,
        status: 'locked',
        xp: 500,
        parents: ['pull_2']
    },
    {
        id: 'pull_4',
        label: 'Muscle Up',
        branch: 'PULL',
        x: 80,
        y: 5,
        status: 'locked',
        xp: 1000,
        parents: ['pull_3']
    },

    // ---------------------------------------------------------
    // BRANCH 4: ENGINE (Legs & Heart)
    // ---------------------------------------------------------
    {
        id: 'eng_1',
        label: 'Hill Walker',
        branch: 'ENGINE',
        x: 50,
        y: 70,
        status: 'active',
        xp: 100,
        parents: ['root']
    },
    {
        id: 'eng_2',
        label: 'Wall Lock (Hip)',
        branch: 'ENGINE',
        x: 35,
        y: 80,
        status: 'locked',
        xp: 150,
        parents: ['eng_1']
    },
    {
        id: 'eng_3',
        label: '3km Endurance',
        branch: 'ENGINE',
        x: 65,
        y: 80,
        status: 'locked',
        xp: 200,
        parents: ['eng_1']
    },
    {
        id: 'eng_4',
        label: 'Flash Step', // Sprinting
        branch: 'ENGINE',
        x: 50,
        y: 95,
        status: 'locked',
        xp: 1000,
        parents: ['eng_2', 'eng_3']
    }
];


export const bodyData = {
    userStats,
    rank: {
        current: currentRank,
        label: RANK_STANDARDS[currentRank].badge,
        next: nextRank,
        bottleneck: bottleneck,
        score: 0,
        history: [
        ]
    },
    // Normalized Data for Radar Chart (0-100 scale relative to Omni max)
    radarData: [
        { subject: 'Strength', User: (userStats.pullups / 30) * 100, Next: (RANK_STANDARDS[nextRank].pullups / 30) * 100, fullMark: 100 },
        { subject: 'Power', User: (userStats.dips / 60) * 100, Next: (RANK_STANDARDS[nextRank].dips / 60) * 100, fullMark: 100 },
        // Endurance: Invert logic, 40min = 0, 15min = 100.
        {
            subject: 'Endurance',
            User: Math.max(0, (40 - userStats.runTime) / (40 - 15) * 100),
            Next: Math.max(0, (40 - RANK_STANDARDS[nextRank].runTime) / (40 - 15) * 100),
            fullMark: 100
        },
        { subject: 'Core', User: (userStats.lSit / 60) * 100, Next: (RANK_STANDARDS[nextRank].lSit / 60) * 100, fullMark: 100 },
        { subject: 'Skill', User: (userStats.skill / 6) * 100, Next: (RANK_STANDARDS[nextRank].skill / 6) * 100, fullMark: 100 },
    ],
    cycle: {
        super: 0,
        micro: 0,
    },
    workLog: {
        superDays: 0,
        normalDays: 0,
        totalSessions: 0,
        targetSessions: 30, // For the month
        // Initialize empty for current month (e.g., 30 days)
        history: Array.from({ length: 30 }, (_, i) => ({
            day: i + 1,
            type: null
        }))
    },
    // Trinity Engine: XP and Level Tracking
    userProgress: {
        totalXP: 0,
        currentLevel: 1,
        streak: 0,
        lastWorkoutDate: null,
        pendingPromotion: null,  // Set to rank name when promotion available
    },
};

