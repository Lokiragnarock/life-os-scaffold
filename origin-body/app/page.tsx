'use client';

import ObsidianApp from '@/components/body/obsidian/ObsidianApp';
import { useStore } from '@/lib/store';

export default function Home() {
  const { currentView, setView } = useStore();

  return (
    <main className="w-screen h-screen overflow-hidden">
      {currentView === 'BODY' ? (
        <ObsidianApp />
      ) : (
        <div className="bg-obsidian-grid font-obsidian w-full h-full flex items-center justify-center">
          <button
            onClick={() => setView('BODY')}
            className="border border-[#111111] bg-[#FAFAFA] px-6 py-3 text-xs font-bold tracking-widest uppercase hover:bg-[#111111] hover:text-[#FAFAFA] transition-colors"
          >
            [ OPEN BODY ]
          </button>
        </div>
      )}
    </main>
  );
}
