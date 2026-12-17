import React from 'react';
import { Grid3X3, LayoutGrid, Compass, PlayCircle } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { StudioMode } from '../types/studio';

/**
 * Native-feel Mobile Bottom Navigation Bar (< md screens only).
 * Keeps the TopBar spacious and puts all 4 studio switchers comfortably in the thumb zone.
 */
export const MobileBottomNav: React.FC = () => {
  const { lang, mode, setMode, setMobileColorDrawerOpen, setMobileToolsDrawerOpen } =
    useStudioStore();
  const isAr = lang === 'ar';

  const tabs: { id: StudioMode; ar: string; en: string; icon: React.ReactNode }[] = [
    { id: 'pixel', ar: 'الشبكة', en: 'Pixel', icon: <Grid3X3 className="w-5 h-5" /> },
    { id: 'granny', ar: 'الجراني', en: 'Granny', icon: <LayoutGrid className="w-5 h-5" /> },
    { id: 'symbols', ar: 'الرموز', en: 'Charts', icon: <Compass className="w-5 h-5" /> },
    { id: 'tracker', ar: 'المتابعة', en: 'Tracker', icon: <PlayCircle className="w-5 h-5" /> },
  ];

  return (
    <nav
      data-testid="mobile-bottom-nav"
      className="md:hidden h-14 bg-white border-t border-[#D5DCE4] grid grid-cols-4 shrink-0 z-30 pb-[env(safe-area-inset-bottom)]"
    >
      {tabs.map((t) => {
        const active = mode === t.id;
        return (
          <button
            key={t.id}
            data-testid={`mobile-tab-${t.id}`}
            onClick={() => {
              setMode(t.id);
              setMobileColorDrawerOpen(false);
              setMobileToolsDrawerOpen(false);
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors cursor-pointer relative ${
              active ? 'text-[#2563EB]' : 'text-[#52637A]'
            }`}
          >
            {active && (
              <span className="absolute top-0 inset-x-4 h-0.5 rounded-full bg-[#2563EB]" />
            )}
            {t.icon}
            <span>{isAr ? t.ar : t.en}</span>
          </button>
        );
      })}
    </nav>
  );
};
