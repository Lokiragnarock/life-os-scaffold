export interface DailyMetric {
    id: string;
    label: string;
    type: 'BINARY' | 'NUMBER' | 'RATING';
    value: number | boolean;
    target?: number;
}

export interface DailyLog {
    date: string;
    momentumLog: string;
    metrics: {
        [key: string]: DailyMetric;
    };
    sleepHours: number;
    energyLevel: number;
}

// Updated metrics: RUN, WORKOUT, WORK (removed MUSIC)
export const DEFAULT_METRICS: { [key: string]: DailyMetric } = {
    run: { id: 'run', label: 'RUN', type: 'BINARY', value: false },
    workout: { id: 'workout', label: 'WORKOUT', type: 'BINARY', value: false },
    work: { id: 'work', label: 'WORK', type: 'BINARY', value: false },
};

/** Past days, keyed by date. Empty by default; the store saves new days to localStorage. */
export const INITIAL_LOGS: { [date: string]: DailyLog } = {};

/**
 * STRUCTURAL INTEGRITY INDEX
 * 
 * Analyzes the balance between ENGINE output (cardio/runs) and STRUCTURE 
 * reinforcement (strength work + recovery). Detects "Glass Cannon" state: 
 * when software (will/cardio) exceeds hardware (joints/connective tissue).
 * 
 * @param logs - The daily log entries to analyze
 * @param windowDays - Rolling window to analyze (default: 7 days)
 * @returns Structural integrity analysis with status and recommendations
 */
export function calculateStructuralIntegrity(
    logs: { [date: string]: DailyLog },
    windowDays: number = 7
): {
    integrityScore: number;         // 0-100, higher means better balance
    engineLoad: number;             // Total cardio sessions in window
    structureReinforcement: number; // Strength + recovery sessions
    status: 'OPTIMAL' | 'BALANCED' | 'GLASS_CANNON' | 'DORMANT';
    recommendation: string;
} {
    const sortedDates = Object.keys(logs).sort().slice(-windowDays);

    let engineLoad = 0;
    let structureReinforcement = 0;
    let restDays = 0;

    sortedDates.forEach(date => {
        const log = logs[date];
        if (log.metrics.run?.value) engineLoad++;
        if (log.metrics.workout?.value) structureReinforcement++;
        if (!log.metrics.run?.value && !log.metrics.workout?.value) restDays++;
    });

    // Include rest as partial structure reinforcement (recovery = adaptation)
    const totalStructure = structureReinforcement + (restDays * 0.5);

    // Calculate engine-to-structure ratio: ideal is ≤1.0
    const ratio = totalStructure > 0 ? engineLoad / totalStructure : (engineLoad > 0 ? Infinity : 0);

    // Integrity score calculation - penalize when engine exceeds structure
    let integrityScore: number;
    if (ratio === 0 && engineLoad === 0) integrityScore = 50;      // DORMANT
    else if (ratio > 2.0) integrityScore = 25;                     // GLASS_CANNON (critical)
    else if (ratio > 1.5) integrityScore = 50;                     // GLASS_CANNON (warning)
    else if (ratio > 1.0) integrityScore = 70;                     // BALANCED (lean)
    else integrityScore = 90;                                      // OPTIMAL

    // Determine status and recommendation
    let status: 'OPTIMAL' | 'BALANCED' | 'GLASS_CANNON' | 'DORMANT';
    let recommendation: string;

    if (integrityScore >= 85) {
        status = 'OPTIMAL';
        recommendation = 'Chassis reinforced. Clear to push engine output.';
    } else if (integrityScore >= 60) {
        status = 'BALANCED';
        recommendation = 'Maintain protocol. Monitor joint feedback signals.';
    } else if (engineLoad > totalStructure) {
        status = 'GLASS_CANNON';
        recommendation = '⚠️ ENGINE EXCEEDS CHASSIS. Pivot to structural repairs.';
    } else {
        status = 'DORMANT';
        recommendation = 'Engine cold. Time to run diagnostics and ignite.';
    }

    return {
        integrityScore,
        engineLoad,
        structureReinforcement,
        status,
        recommendation
    };
}
