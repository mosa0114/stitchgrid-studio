import React, { useEffect, useState } from 'react';
import { X, FilePlus2, Grid3X3, LayoutGrid, Compass } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { StudioMode } from '../types/studio';

const SIZE_PRESETS: { label: string; w: number; h: number }[] = [
  { label: '16 × 16', w: 16, h: 16 },
  { label: '24 × 24', w: 24, h: 24 },
  { label: '30 × 30', w: 30, h: 30 },
  { label: '40 × 40', w: 40, h: 40 },
  { label: '50 × 50', w: 50, h: 50 },
  { label: '60 × 40', w: 60, h: 40 },
];

export const NewProjectModal: React.FC = () => {
  const { lang, newFileModalOpen, setNewFileModalOpen, createBlankProject } = useStudioStore();
  const isAr = lang === 'ar';

  const [title, setTitle] = useState('');
  const [startMode, setStartMode] = useState<StudioMode>('pixel');
  const [width, setWidth] = useState(30);
  const [height, setHeight] = useState(30);
  const [aspectRatio, setAspectRatio] = useState(1.0);
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF');
  const [blanketCols, setBlanketCols] = useState(3);
  const [blanketRows, setBlanketRows] = useState(3);
  const [grannyRounds, setGrannyRounds] = useState(5);

  useEffect(() => {
    if (!newFileModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setNewFileModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [newFileModalOpen, setNewFileModalOpen]);

  if (!newFileModalOpen) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await createBlankProject({
      title: title.trim() || (isAr ? `لوحة جديدة (${width}×${height})` : `Blank Pattern (${width}x${height})`),
      width,
      height,
      cellAspectRatio: aspectRatio,
      backgroundColor,
      startMode,
      blanketCols,
      blanketRows,
      grannyRounds,
    });
    setTitle('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'إنشاء ملف جديد' : 'New Blank File'}
      data-testid="new-file-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3"
      onClick={() => setNewFileModalOpen(false)}
    >
      <div
        className="w-full max-w-md bg-white rounded-2xl border border-[#D5DCE4] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between bg-[#F8FAFC]">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <FilePlus2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#1E293B]">
                {isAr ? 'إنشاء ملف جديد (لوحة بيضاء فارغة)' : 'New Blank File'}
              </h2>
              <p className="text-[11px] text-[#52637A]">
                {isAr ? 'تحكّم بالمقاسات وابدأ على شاشة بيضاء نظيفة تماماً' : 'Choose exact dimensions on a clean white canvas'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setNewFileModalOpen(false)}
            className="p-1.5 rounded-full hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="p-4 space-y-4 max-h-[80dvh] overflow-y-auto">
          {/* File Name */}
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              {isAr ? 'اسم الملف / المشروع' : 'Project Name'}
            </label>
            <input
              data-testid="new-file-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={isAr ? 'مثال: باترون شنطة وردية' : 'e.g. Floral Tote Pattern'}
              className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded-lg bg-white focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          {/* Starting Studio */}
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1.5">
              {isAr ? 'نوع الاستوديو عند الفتح' : 'Starting Workspace'}
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { id: 'pixel' as StudioMode, ar: 'الشبكة والبكسل', en: 'Pixel Grid', icon: <Grid3X3 className="w-3.5 h-3.5" /> },
                { id: 'granny' as StudioMode, ar: 'مربعات جراني', en: 'Granny', icon: <LayoutGrid className="w-3.5 h-3.5" /> },
                { id: 'symbols' as StudioMode, ar: 'رموز الكروشيه', en: 'Symbols', icon: <Compass className="w-3.5 h-3.5" /> },
              ].map((m) => (
                <button
                  type="button"
                  key={m.id}
                  onClick={() => setStartMode(m.id)}
                  className={`py-2 px-2 rounded-lg border text-[11px] font-semibold flex flex-col items-center gap-1 cursor-pointer ${
                    startMode === m.id
                      ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                      : 'bg-white border-[#D5DCE4] text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {m.icon}
                  <span>{isAr ? m.ar : m.en}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Pixel Grid Blank Dimensions */}
          {startMode !== 'granny' && (
            <div className="space-y-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#1E293B]">
                  {isAr ? 'مقاسات الشبكة البيضاء (بالمربعات)' : 'Blank Grid Dimensions (cells)'}
                </span>
                <span className="text-[11px] font-mono-num text-[#2563EB] font-semibold">
                  {width * height} {isAr ? 'مربع' : 'cells'}
                </span>
              </div>

              {/* Quick Preset Chips */}
              <div className="grid grid-cols-3 gap-1.5">
                {SIZE_PRESETS.map((p) => {
                  const active = width === p.w && height === p.h;
                  return (
                    <button
                      type="button"
                      key={p.label}
                      onClick={() => {
                        setWidth(p.w);
                        setHeight(p.h);
                      }}
                      className={`py-1.5 rounded-md border text-[11px] font-mono-num font-semibold cursor-pointer ${
                        active
                          ? 'bg-[#1E293B] text-white border-[#1E293B]'
                          : 'bg-white text-[#334155] border-[#CBD5E1] hover:border-[#2563EB]'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>

              {/* Custom Width & Height Inputs */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#52637A] mb-1">
                    {isAr ? 'العرض (4 إلى 120)' : 'Width (4 - 120)'}
                  </label>
                  <input
                    data-testid="new-file-width-input"
                    type="number"
                    min={4}
                    max={120}
                    value={width}
                    onChange={(e) => setWidth(Math.max(4, Math.min(120, Number(e.target.value) || 4)))}
                    className="w-full px-2.5 py-1.5 text-sm font-mono-num font-semibold border border-[#CBD5E1] rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#52637A] mb-1">
                    {isAr ? 'الارتفاع (4 إلى 120)' : 'Height (4 - 120)'}
                  </label>
                  <input
                    data-testid="new-file-height-input"
                    type="number"
                    min={4}
                    max={120}
                    value={height}
                    onChange={(e) => setHeight(Math.max(4, Math.min(120, Number(e.target.value) || 4)))}
                    className="w-full px-2.5 py-1.5 text-sm font-mono-num font-semibold border border-[#CBD5E1] rounded-lg bg-white"
                  />
                </div>
              </div>

              {/* Aspect Ratio & Background Color */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-[#52637A] mb-1">
                    {isAr ? 'نسبة المربع' : 'Cell Ratio'}
                  </label>
                  <select
                    value={aspectRatio}
                    onChange={(e) => setAspectRatio(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-xs border border-[#CBD5E1] rounded-lg bg-white"
                  >
                    <option value={1.0}>{isAr ? '1:1 مربع قياسي' : '1:1 Square'}</option>
                    <option value={1.18}>{isAr ? '1:1.18 كروشيه حشو' : '1:1.18 Crochet SC'}</option>
                    <option value={0.82}>{isAr ? '1:0.82 تريكو' : '1:0.82 Knit'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#52637A] mb-1">
                    {isAr ? 'لون اللوحة الفارغة' : 'Canvas Color'}
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="color"
                      value={backgroundColor}
                      onChange={(e) => setBackgroundColor(e.target.value)}
                      className="w-9 h-8 rounded border border-[#CBD5E1] cursor-pointer"
                    />
                    <span className="text-[11px] font-mono-num text-[#334155]" dir="ltr">
                      {backgroundColor.toUpperCase()}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Granny Blank Dimensions */}
          {startMode === 'granny' && (
            <div className="space-y-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="text-xs font-semibold text-[#1E293B]">
                {isAr ? 'مقاسات بطانية الجراني الجديدة (بيضاء فارغة)' : 'Blank Granny Blanket Size'}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-[#52637A] mb-1">{isAr ? 'أعمدة' : 'Cols'}</label>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={blanketCols}
                    onChange={(e) => setBlanketCols(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-sm font-mono-num border border-[#CBD5E1] rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#52637A] mb-1">{isAr ? 'صفوف' : 'Rows'}</label>
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={blanketRows}
                    onChange={(e) => setBlanketRows(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-sm font-mono-num border border-[#CBD5E1] rounded-lg bg-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#52637A] mb-1">{isAr ? 'أدوار' : 'Rounds'}</label>
                  <input
                    type="number"
                    min={2}
                    max={10}
                    value={grannyRounds}
                    onChange={(e) => setGrannyRounds(Number(e.target.value))}
                    className="w-full px-2 py-1.5 text-sm font-mono-num border border-[#CBD5E1] rounded-lg bg-white"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Submit */}
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setNewFileModalOpen(false)}
              className="px-4 py-2.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold text-[#334155] hover:bg-[#F3F6FA] cursor-pointer"
            >
              {isAr ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              data-testid="confirm-new-blank-file-btn"
              type="submit"
              className="flex-1 py-2.5 px-4 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>{isAr ? 'إنشاء لوحة بيضاء فارغة' : 'Create Blank White Canvas'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
