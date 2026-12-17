import React, { useEffect, useRef } from 'react';
import { Eye, Undo2, Hand, Pencil } from 'lucide-react';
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
import { HelpGuideModal } from './components/HelpGuideModal';

export const App: React.FC = () => {
  const {
    mode,
    lang,
    undo,
    redo,
    undoStack,
    activeTool,
    setActiveTool,
    activeColor,
    zenMode,
    toggleZenMode,
    setZenMode,
    mobileColorDrawerOpen,
    setMobileColorDrawerOpen,
    mobileToolsDrawerOpen,
    setMobileToolsDrawerOpen,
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
    flushSyncRecovery,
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

  // Instant synchronous crash-recovery mirror + debounced IndexedDB save
  useEffect(() => {
    if (!dbHydrated) return;
    // Immediately mirror into sync storage so even an instant swipe-close loses ZERO strokes!
    flushSyncRecovery();
    const timer = setTimeout(() => {
      saveCurrentProject();
    }, 500);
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
    flushSyncRecovery,
  ]);

  // Flush synchronously whenever the user closes the tab, refreshes, or switches apps on mobile!
  useEffect(() => {
    const onExit = () => flushSyncRecovery();
    const onVisChange = () => {
      if (document.visibilityState === 'hidden') flushSyncRecovery();
    };
    window.addEventListener('pagehide', onExit);
    window.addEventListener('beforeunload', onExit);
    document.addEventListener('visibilitychange', onVisChange);
    return () => {
      window.removeEventListener('pagehide', onExit);
      window.removeEventListener('beforeunload', onExit);
      document.removeEventListener('visibilitychange', onVisChange);
    };
  }, [flushSyncRecovery]);

  // Block accidental browser/app-level zoom (Ctrl+Wheel, Safari pinch gestures, Ctrl +/-)
  // Zooming is controlled strictly inside the app via the dedicated Pan/Zoom tool & zoom buttons!
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) e.preventDefault();
    };
    const onGesture = (e: Event) => e.preventDefault();
    const onKeyZoom = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === '+' || e.key === '-' || e.key === '=' || e.key === '0')) {
        e.preventDefault();
      }
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('gesturestart', onGesture, { passive: false });
    window.addEventListener('gesturechange', onGesture, { passive: false });
    window.addEventListener('gestureend', onGesture, { passive: false });
    window.addEventListener('keydown', onKeyZoom);
    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('gesturestart', onGesture);
      window.removeEventListener('gesturechange', onGesture);
      window.removeEventListener('gestureend', onGesture);
      window.removeEventListener('keydown', onKeyZoom);
    };
  }, []);

  // Global Undo/Redo & Tab (Hide/Show UI Zen Mode) keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === 'Tab' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        toggleZenMode();
        return;
      }
      if (e.key === 'Escape') {
        if (mobileColorDrawerOpen) {
          setMobileColorDrawerOpen(false);
          return;
        }
        if (mobileToolsDrawerOpen) {
          setMobileToolsDrawerOpen(false);
          return;
        }
        if (zenMode) {
          setZenMode(false);
          return;
        }
      }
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
  }, [
    undo,
    redo,
    toggleZenMode,
    zenMode,
    setZenMode,
    mobileColorDrawerOpen,
    setMobileColorDrawerOpen,
    mobileToolsDrawerOpen,
    setMobileToolsDrawerOpen,
  ]);

  const isAr = lang === 'ar';

  return (
    <div className="h-[100dvh] w-screen flex flex-col overflow-hidden bg-[#ECEFF3] text-[#1E293B]">
      {!zenMode && <TopBar grannySvgRef={grannySvgRef} symbolsSvgRef={symbolsSvgRef} />}

      {/* Minimal Floating Pill when UI is Hidden (Zen Full-Canvas Mode on Phone & PC!) */}
      {zenMode && (
        <div
          data-testid="zen-restore-bar"
          className="fixed top-2.5 start-2.5 z-50 flex items-center gap-1.5 bg-[#1E293B]/92 text-white px-2.5 py-1.5 rounded-full shadow-lg backdrop-blur-xs"
        >
          <button
            data-testid="exit-zen-mode-btn"
            onClick={() => setZenMode(false)}
            className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[11px] font-bold cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{isAr ? 'إظهار الأدوات' : 'Show UI'}</span>
          </button>

          {mode === 'pixel' && (
            <>
              <button
                onClick={() => setActiveTool(activeTool === 'pan' ? 'pencil' : 'pan')}
                className={`p-1.5 rounded-full cursor-pointer ${
                  activeTool === 'pan' ? 'bg-[#38BDF8] text-[#0F172A]' : 'bg-white/15 hover:bg-white/25'
                }`}
                title={isAr ? 'تبديل قلم / تصفح' : 'Toggle Pen / Pan'}
              >
                {activeTool === 'pan' ? <Hand className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => setMobileColorDrawerOpen(true)}
                className="w-6 h-6 rounded-full border-2 border-white shadow-xs cursor-pointer"
                style={{ backgroundColor: activeColor }}
                title={isAr ? 'الألوان' : 'Colors'}
              />
              <button
                onClick={undo}
                disabled={undoStack.length === 0}
                className="p-1.5 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-35 cursor-pointer"
                title={isAr ? 'تراجع' : 'Undo'}
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      )}

      <main className="flex-1 flex min-h-0 overflow-hidden relative">
        {mode === 'pixel' && <PixelStudio />}
        {mode === 'granny' && <GrannyStudio svgRef={grannySvgRef} />}
        {mode === 'symbols' && <CrochetChartStudio svgRef={symbolsSvgRef} />}
        {mode === 'tracker' && <LiveTrackerStudio />}

        {mode !== 'tracker' && <ColorYarnPanel />}
      </main>

      {!zenMode && <MobileBottomNav />}
      <NewProjectModal />
      <DatabaseProjectsModal />
      <ComplianceModal />
      <HelpGuideModal />
    </div>
  );
};

export default App;
