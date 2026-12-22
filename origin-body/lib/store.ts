import { create } from 'zustand';

type ViewState = 'HUB' | 'BODY';

interface StoreState {
    currentView: ViewState;
    setView: (view: ViewState) => void;
}

export const useStore = create<StoreState>((set) => ({
    currentView: 'BODY',
    setView: (view) => set({ currentView: view }),
}));
