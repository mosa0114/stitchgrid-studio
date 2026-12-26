import React, { useRef, useState } from 'react';
import {
  Grid3X3,
  LayoutGrid,
  Compass,
  PlayCircle,
  Download,
  Upload,
  Undo2,
  Redo2,
  Languages,
  FileImage,
  FileText,
  FileCode2,
  FolderDown,
  ChevronDown,
  FilePlus2,
  Database,
  Palette,
  ShieldCheck,
  PanelLeft,
  PanelRight,
  Maximize2,
  HelpCircle,
  Shirt,
  Share2,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { StudioMode } from '../types/studio';
import { BrandLogoEIM } from './BrandLogoEIM';
import {
  downloadGrannyPDF,
  downloadGrannyPNG,
  downloadPixelPDF,
  downloadPixelPNG,
  downloadSocialPatternCardPNG,
  downloadSVGElement,
} from '../utils/patternExporter';

interface TopBarProps {
  grannySvgRef: React.RefObject<SVGSVGElement | null>;
  symbolsSvgRef: React.RefObject<SVGSVGElement | null>;
}

export const TopBar: React.FC<TopBarProps> = ({ grannySvgRef, symbolsSvgRef }) => {
  const {
    lang,
    setLang,
    mode,
    setMode,
    projectTitle,
    savedProjects,
    saveStatus,
    setNewFileModalOpen,
    setDbModalOpen,
    setComplianceModalOpen,
    setHelpModalOpen,
    setMockupModalOpen,
    setShareModalOpen,
    mobileColorDrawerOpen,
    setMobileColorDrawerOpen,
    desktopToolsOpen,
    desktopColorsOpen,
    toggleDesktopTools,
    toggleDesktopColors,
    toggleZenMode,
    pixelGrid,
    userPalette,
    granny,
    undoStack,
    redoStack,
    undo,
    redo,
    exportProjectJSON,
    importProjectJSON,
  } = useStudioStore();

  const [exportOpen, setExportOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isAr = lang === 'ar';

  const tabs: { id: StudioMode; labelAr: string; labelEn: string; icon: React.ReactNode }[] = [
    { id: 'pixel', labelAr: 'الشبكة والبكسل', labelEn: 'Pixel & Grid', icon: <Grid3X3 className="w-4 h-4" /> },
    { id: 'granny', labelAr: 'مربعات الجراني', labelEn: 'Granny Squares', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'symbols', labelAr: 'رموز الكروشيه', labelEn: 'Stitch Charts', icon: <Compass className="w-4 h-4" /> },
    { id: 'tracker', labelAr: 'المتابعة المباشرة', labelEn: 'Live Tracker', icon: <PlayCircle className="w-4 h-4" /> },
  ];

  const handleSaveJSON = () => {
    const blob = new Blob([exportProjectJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stitchgrid-project.stitchgrid.json';
    a.click();
    URL.revokeObjectURL(url);
    setExportOpen(false);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        importProjectJSON(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <header className="h-12 bg-white border-b border-[#D5DCE4] px-2.5 flex items-center justify-between gap-2 shrink-0 z-30">
      {/* Brand + Database Projects Button + Quick New Blank File Button */}
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          data-testid="open-db-modal-btn"
          onClick={() => setDbModalOpen(true)}
          className="flex items-center gap-1.5 px-1.5 py-1 rounded-md hover:bg-[#F3F6FA] border border-transparent hover:border-[#D5DCE4] text-start cursor-pointer min-w-0"
          title={isAr ? 'مشاريعي وقاعدة البيانات المحلية' : 'Projects & Local Database'}
        >
          <div className="relative w-7 h-7 sm:w-8 sm:h-8 shrink-0">
            <BrandLogoEIM className="w-full h-full rounded-md shadow-xs" />
            <span
              className={`sm:hidden absolute -bottom-0.5 -end-0.5 w-2.5 h-2.5 rounded-full border-2 border-white ${
                saveStatus === 'saving' ? 'bg-[#F59E0B]' : 'bg-[#10B981]'
              }`}
              aria-hidden="true"
            />
          </div>
          <div className="hidden sm:block leading-tight max-w-36 truncate">
            <div className="text-xs font-bold text-[#1E293B] truncate">{projectTitle}</div>
            <div className="text-[10px] text-[#0F766E] flex items-center gap-1 font-medium">
              <Database className="w-3 h-3" />
              <span>
                {saveStatus === 'saving'
                  ? isAr
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : isAr
                    ? `محفوظ ✓ (${savedProjects.length})`
                    : `Saved ✓ (${savedProjects.length})`}
              </span>
            </div>
          </div>
        </button>

        <button
          data-testid="new-file-btn"
          onClick={() => setNewFileModalOpen(true)}
          title={isAr ? 'إنشاء ملف جديد (لوحة بيضاء بمقاس مخصص)' : 'New Blank White File'}
          className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#EFF6FF] hover:border-[#2563EB] text-[#1E293B] hover:text-[#2563EB] text-xs font-semibold shrink-0 cursor-pointer"
        >
          <FilePlus2 className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">{isAr ? 'جديد' : 'New'}</span>
        </button>
      </div>

      {/* Desktop Studio Mode Tabs (on Mobile, moved cleanly to MobileBottomNav!) */}
      <nav className="hidden md:flex items-center bg-[#F1F5F9] p-1 rounded-lg border border-[#D5DCE4]/70 gap-0.5">
        {tabs.map((tab) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              data-testid={`tab-${tab.id}`}
              onClick={() => setMode(tab.id)}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-white text-[#1E293B] shadow-xs border border-[#CBD5E1]'
                  : 'text-[#52637A] hover:text-[#1E293B] hover:bg-white/60'
              }`}
            >
              <span className={active ? 'text-[#2563EB]' : ''}>{tab.icon}</span>
              <span>{isAr ? tab.labelAr : tab.labelEn}</span>
            </button>
          );
        })}
      </nav>

      {/* Right Actions */}
      <div className="flex items-center gap-1.5 shrink-0">
        {mode !== 'tracker' && (
          <div className="flex items-center border border-[#D5DCE4] rounded-md bg-white overflow-hidden">
            <button
              onClick={undo}
              disabled={undoStack.length === 0}
              title={isAr ? 'تراجع (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
              className="p-1.5 text-[#334155] hover:bg-[#F3F6FA] disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <div className="w-px h-4 bg-[#D5DCE4]" />
            <button
              onClick={redo}
              disabled={redoStack.length === 0}
              title={isAr ? 'إعادة (Ctrl+Y)' : 'Redo (Ctrl+Y)'}
              className="p-1.5 text-[#334155] hover:bg-[#F3F6FA] disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Desktop Panel Hide/Show Toggles + Full-Canvas Focus Mode (Works on Phone & PC!) */}
        {mode !== 'tracker' && (
          <div className="hidden md:flex items-center border border-[#D5DCE4] rounded-md bg-white overflow-hidden">
            <button
              data-testid="toggle-desktop-tools-btn"
              onClick={toggleDesktopTools}
              aria-label={isAr ? 'إخفاء أو إظهار قائمة الأدوات' : 'Toggle Tools Panel'}
              title={isAr ? 'إخفاء / إظهار الأدوات' : 'Show / Hide Tools Panel'}
              className={`p-1.5 cursor-pointer ${
                desktopToolsOpen ? 'text-[#2563EB] bg-[#EFF6FF]' : 'text-[#64748B] hover:bg-[#F3F6FA]'
              }`}
            >
              <PanelRight className="w-4 h-4" />
            </button>
            <div className="w-px h-4 bg-[#D5DCE4]" />
            <button
              data-testid="toggle-desktop-colors-btn"
              onClick={toggleDesktopColors}
              aria-label={isAr ? 'إخفاء أو إظهار قائمة الألوان' : 'Toggle Colors Panel'}
              title={isAr ? 'إخفاء / إظهار الألوان' : 'Show / Hide Colors Panel'}
              className={`p-1.5 cursor-pointer ${
                desktopColorsOpen ? 'text-[#2563EB] bg-[#EFF6FF]' : 'text-[#64748B] hover:bg-[#F3F6FA]'
              }`}
            >
              <PanelLeft className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Full-Canvas Zen Mode Toggle (1-Tap Hide All Toolbars on Phone & Desktop!) */}
        <button
          data-testid="toggle-zen-mode-btn"
          onClick={toggleZenMode}
          aria-label={isAr ? 'إخفاء جميع القوائم لملء الشاشة' : 'Hide all panels for full-canvas focus'}
          title={isAr ? 'وضع ملء الشاشة (إخفاء القوائم — Tab)' : 'Full-Canvas Focus Mode (Tab)'}
          className="p-1.5 rounded-md border border-[#D5DCE4] bg-white hover:bg-[#EFF6FF] hover:border-[#2563EB] text-[#334155] hover:text-[#2563EB] cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        {/* Tablet/Mobile Color Drawer Button (on md-lg tablets where right panel is hidden) */}
        {mode !== 'tracker' && (
          <button
            onClick={() => setMobileColorDrawerOpen(!mobileColorDrawerOpen)}
            className="hidden md:flex lg:hidden p-1.5 rounded-md border border-[#D5DCE4] bg-white text-[#2563EB] cursor-pointer"
            title={isAr ? 'لوحة الألوان والخيوط' : 'Colors & Yarns'}
          >
            <Palette className="w-4 h-4" />
          </button>
        )}

        {/* Export Dropdown */}
        <div className="relative">
          <button
            data-testid="export-menu-btn"
            onClick={() => setExportOpen((v) => !v)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{isAr ? 'تصدير وحفظ' : 'Export'}</span>
            <ChevronDown className="w-3 h-3 opacity-80" />
          </button>

          {exportOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setExportOpen(false)} />
              <div
                className={`absolute top-full mt-1.5 w-60 bg-white border border-[#D5DCE4] rounded-lg shadow-lg py-1 z-50 ${
                  isAr ? 'left-0' : 'right-0'
                }`}
              >
                <button
                  onClick={() => {
                    downloadPixelPNG(pixelGrid, userPalette);
                    setExportOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#F3F6FA] cursor-pointer"
                >
                  <FileImage className="w-4 h-4 text-[#2563EB]" />
                  <span>{isAr ? 'تصدير باترون الشبكة PNG' : 'Export Grid PNG (with Grid)'}</span>
                </button>
                <button
                  onClick={() => {
                    downloadPixelPNG(pixelGrid, userPalette, 'stitchgrid-artwork-clean.png', true);
                    setExportOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#F3F6FA] cursor-pointer"
                >
                  <FileImage className="w-4 h-4 text-[#EC4899]" />
                  <span>{isAr ? 'تصدير رسمة صافية PNG (بلا شبكة)' : 'Export Clean Art PNG (No Grid)'}</span>
                </button>
                <button
                  data-testid="export-social-card-btn"
                  onClick={() => {
                    downloadSocialPatternCardPNG(pixelGrid, userPalette, projectTitle, lang);
                    setExportOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#F3F6FA] cursor-pointer"
                >
                  <FileImage className="w-4 h-4 text-[#D97706]" />
                  <span>{isAr ? 'تصدير بطاقة عرض سوشيال ميديا PNG' : 'Export Social Pattern Card PNG'}</span>
                </button>
                <button
                  data-testid="open-mockup-from-menu-btn"
                  onClick={() => {
                    setMockupModalOpen(true);
                    setExportOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#FEF2F2] text-[#991B1B] font-semibold cursor-pointer"
                >
                  <Shirt className="w-4 h-4 text-[#991B1B]" />
                  <span>{isAr ? 'معاينة على منتج حقيقي (شنطة/كنزة...)' : 'Preview on Real Product (Bag/Sweater)'}</span>
                </button>
                <button
                  data-testid="open-share-from-menu-btn"
                  onClick={() => {
                    setShareModalOpen(true);
                    setExportOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#EFF6FF] text-[#1D4ED8] font-semibold cursor-pointer"
                >
                  <Share2 className="w-4 h-4 text-[#2563EB]" />
                  <span>{isAr ? 'مشاركة الباترون برابط مباشر أو QR' : 'Share Pattern via Direct Link / QR'}</span>
                </button>
                <button
                  onClick={() => {
                    downloadPixelPDF(pixelGrid, userPalette, projectTitle, lang);
                    setExportOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#F3F6FA] cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#0F766E]" />
                  <span>{isAr ? 'تصدير باترون الشبكة PDF (عربي)' : 'Export Grid Printable PDF'}</span>
                </button>
                <div className="my-1 border-t border-[#E2E8F0]" />
                <button
                  onClick={() => {
                    downloadGrannyPNG(
                      mode === 'symbols' ? symbolsSvgRef.current : grannySvgRef.current,
                      mode === 'symbols' ? 'crochet-chart.png' : 'granny-blanket.png'
                    );
                    setExportOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#F3F6FA] cursor-pointer"
                >
                  <FileImage className="w-4 h-4 text-[#0284C7]" />
                  <span>
                    {isAr ? 'تصدير الجراني / الرموز PNG' : 'Export Granny / Chart PNG'}
                  </span>
                </button>
                <button
                  onClick={() => {
                    downloadSVGElement(
                      mode === 'symbols' ? symbolsSvgRef.current : grannySvgRef.current,
                      mode === 'symbols' ? 'crochet-chart.svg' : 'granny-blanket.svg'
                    );
                    setExportOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#F3F6FA] cursor-pointer"
                >
                  <FileCode2 className="w-4 h-4 text-[#7C3AED]" />
                  <span>{isAr ? 'تصدير الجراني / الرموز SVG' : 'Export Granny / Chart SVG'}</span>
                </button>
                <button
                  onClick={() => {
                    downloadGrannyPDF(granny, grannySvgRef.current, lang);
                    setExportOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#F3F6FA] cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-[#B45309]" />
                  <span>{isAr ? 'تصدير خطة الجراني PDF (عربي)' : 'Export Granny Plan PDF'}</span>
                </button>
                <div className="my-1 border-t border-[#E2E8F0]" />
                <button
                  onClick={handleSaveJSON}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#F3F6FA] cursor-pointer"
                >
                  <FolderDown className="w-4 h-4 text-[#334155]" />
                  <span>{isAr ? 'تصدير ملف مشروع (.json)' : 'Export Project (.json)'}</span>
                </button>
                <button
                  onClick={() => {
                    fileInputRef.current?.click();
                    setExportOpen(false);
                  }}
                  className="w-full px-3 py-2 text-xs text-start flex items-center gap-2 hover:bg-[#F3F6FA] cursor-pointer"
                >
                  <Upload className="w-4 h-4 text-[#334155]" />
                  <span>{isAr ? 'استيراد ملف مشروع (.json)' : 'Import Project (.json)'}</span>
                </button>
              </div>
            </>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json"
          className="hidden"
          onChange={handleImportJSON}
        />

        {/* Quick Help Guide Button (accessible on BOTH Phone & Desktop!) */}
        <button
          data-testid="open-help-btn"
          aria-label={isAr ? 'دليل الاستخدام السريع' : 'Quick Start Guide'}
          onClick={() => setHelpModalOpen(true)}
          className="p-1.5 rounded-md border border-[#D5DCE4] bg-white hover:bg-[#EFF6FF] text-[#475569] hover:text-[#2563EB] cursor-pointer"
          title={isAr ? 'دليل الاستخدام السريع' : 'Quick Start Guide'}
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* Compliance / Privacy / Open-Source Licenses Button */}
        <button
          data-testid="open-compliance-btn"
          aria-label={isAr ? 'الخصوصية والتراخيص المفتوحة' : 'Privacy and Open-Source Licenses'}
          onClick={() => setComplianceModalOpen(true)}
          className="hidden sm:flex p-1.5 rounded-md border border-[#D5DCE4] bg-white hover:bg-[#F3F6FA] text-[#475569] hover:text-[#0F766E] cursor-pointer"
          title={isAr ? 'الخصوصية، المعايير، والتراخيص المفتوحة' : 'Privacy, Standards & Licenses'}
        >
          <ShieldCheck className="w-4 h-4" />
        </button>

        {/* Language Toggle */}
        <button
          data-testid="lang-toggle-btn"
          aria-label={isAr ? 'تبديل اللغة إلى الإنجليزية' : 'Switch language to Arabic'}
          onClick={() => setLang(isAr ? 'en' : 'ar')}
          className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-[#D5DCE4] bg-white hover:bg-[#F3F6FA] text-xs font-medium text-[#334155] cursor-pointer"
          title="Switch Language"
        >
          <Languages className="w-3.5 h-3.5" />
          <span className="font-mono-num">{isAr ? 'EN' : 'عربي'}</span>
        </button>
      </div>
    </header>
  );
};
