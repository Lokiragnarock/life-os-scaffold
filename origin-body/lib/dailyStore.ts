import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DailyLog, DEFAULT_METRICS, INITIAL_LOGS } from './dailyData';
import { useQuestStore } from './questStore';

interface DailyState {
    logs: { [date: string]: DailyLog };
    today: DailyLog;

    setMomentum: (text: string) => void;
    updateMetric: (id: string, value: number | boolean) => void;
    setSleep: (hours: number) => void;
    setEnergy: (level: number) => void;
    commitDay: () => void;
}

const getTodayDate = () => new Date().toISOString().split('T')[0];

export const useDailyStore = create<DailyState>()(
    persist(
        (set, get) => ({
            logs: INITIAL_LOGS,
            today: {
                date: getTodayDate(),
                momentumLog: '',
                metrics: JSON.parse(JSON.stringify(DEFAULT_METRICS)),
                sleepHours: 0,
                energyLevel: 5,
            },

            setMomentum: (text) =>
                set((state) => ({ today: { ...state.today, momentumLog: text } })),

            updateMetric: (id, value) =>
                set((state) => ({
                    today: {
                        ...state.today,
                        metrics: {
                            ...state.today.metrics,
                            [id]: { ...state.today.metrics[id], value }
                        }
                    }
                })),

            setSleep: (h) => set((state) => ({ today: { ...state.today, sleepHours: h } })),

            setEnergy: (l) => set((state) => ({ today: { ...state.today, energyLevel: l } })),

            commitDay: () => {
                const { today, logs } = get();
                const questSystem = useQuestStore.getState();
                const completedQuests: string[] = [];

                // 1. Save the Log
                set({ logs: { ...logs, [today.date]: today } });

                // -----------------------------------------------------
                // AUTO-COMPLETE LOGIC
                // -----------------------------------------------------

                // A. ENGINE: Check for Running/Walking Quests
                if (Number(today.metrics['hill_climb']?.value ?? 0) >= 2) {
                    if (questSystem.nodeStatus['eng_1'] === 'active') {
                        questSystem.completeQuest('eng_1');
                        completedQuests.push('Hill Walker');
                    }
                }

                // B. STRUCTURE: Check for Bio-Scan/Reset
                // Assuming you have a binary metric 'structure_work'
                if (today.metrics['structure_work']?.value === true) {
                    if (questSystem.nodeStatus['struct_1'] === 'active') {
                        questSystem.completeQuest('struct_1');
                        completedQuests.push('Bio-Scan');
                    }
                    if (questSystem.nodeStatus['struct_2'] === 'active') {
                        questSystem.completeQuest('struct_2');
                        completedQuests.push('Right Side Reset');
                    }
                }

                // C. FORCE: Check for Pushups
                // Assuming a metric 'push_volume' > 15
                if (Number(today.metrics['push_volume']?.value ?? 0) >= 15) {
                    if (questSystem.nodeStatus['push_1'] === 'active') {
                        questSystem.completeQuest('push_1');
                        completedQuests.push('Volume Accumulation');
                    }
                }

                // -----------------------------------------------------

                // 3. Notify
                if (completedQuests.length > 0) {
                    alert(`DAY COMMITTED. QUESTS COMPLETED: ${completedQuests.join(', ')}`);
                } else {
                    alert("DAY COMMITTED. DATA SECURED.");
                }
            }
        }),
        { name: 'origin-daily-logs' }
    )
);
