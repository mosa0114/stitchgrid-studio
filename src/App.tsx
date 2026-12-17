import React, { useEffect, useRef } from 'react';
import { useStudioStore } from './store/useStudioStore';
import { TopBar } from './components/TopBar';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ColorYarnPanel } from './components/ColorYarnPanel';
import { PixelStudio } from './components/PixelStudio';
import { GrannyStudio } from './components/GrannyStudio';
import { CrochetChartStudio } from './components/CrochetChartStudio';
import { LiveTrackerStudio } from './components/LiveTrackerStudio';
import { NewProjectModal } from './components/NewProjectModal';
import { DatabaseProjectsModal } from './components/DatabaseProjectsModal';
import { ComplianceModal } from './components/ComplianceModal';

export const App: React.FC = () => {
  const {
    mode,
    lang,
    undo,
    redo,
    pixelGrid,
    granny,
    symbolsChart,
    userPalette,
    projectTitle,
    trackerSource,
    trackerCurrentRow,
    trackerStitchCount,
    trackerCompletedRows,
    dbHydrated,
    hydrateFromDatabase,
    saveCurrentProject,
  } = useStudioStore();
  const grannySvgRef = useRef<SVGSVGElement | null>(null);
  const symbolsSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  // Restore last opened project, tracker progress & preferences from IndexedDB on startup
  useEffect(() => {
    hydrateFromDatabase();
  }, [hydrateFromDatabase]);

  // Debounced auto-save to IndexedDB (Dexie.js v2) ONLY after initial hydration finishes!
  useEffect(() => {
    if (!dbHydrated) return;
    const timer = setTimeout(() => {
      saveCurrentProject();
    }, 800);
    return () => clearTimeout(timer);
  }, [
    dbHydrated,
    pixelGrid,
    granny,
    symbolsChart,
    userPalette,
    projectTitle,
    trackerSource,
    trackerCurrentRow,
    trackerStitchCount,
    trackerCompletedRows,
    saveCurrentProject,
  ]);

  // Global Undo/Redo keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  return (
    <div className="h-[100dvh] w-screen flex flex-col overflow-hidden bg-[#ECEFF3] text-[#1E293B]">
      <TopBar grannySvgRef={grannySvgRef} symbolsSvgRef={symbolsSvgRef} />

      <main className="flex-1 flex min-h-0 overflow-hidden relative">
        {mode === 'pixel' && <PixelStudio />}
        {mode === 'granny' && <GrannyStudio svgRef={grannySvgRef} />}
        {mode === 'symbols' && <CrochetChartStudio svgRef={symbolsSvgRef} />}
        {mode === 'tracker' && <LiveTrackerStudio />}

        {mode !== 'tracker' && <ColorYarnPanel />}
      </main>

      <MobileBottomNav />
      <NewProjectModal />
      <DatabaseProjectsModal />
      <ComplianceModal />
    </div>
  );
};

export default App;
