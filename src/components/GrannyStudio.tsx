import React, { useMemo, useState } from 'react';
import {
  Shuffle,
  Lock,
  Unlock,
  Sparkles,
  Plus,
  Layers,
  Ruler,
  Trash2,
  ArrowLeftRight,
  X,
  Copy,
  RefreshCw,
  ArrowUpDown,
  ClipboardList,
  SlidersHorizontal,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { GrannySquareSVG } from './GrannySquareSVG';
import { estimateGrannyYarnUsage } from '../utils/grannyEngine';
import { GrannyMotifStyle, GrannyRenderMode } from '../types/studio';
import { GrannyTemplateId } from '../data/presets';
import { getContrastingInk } from '../utils/colorEngine';

interface GrannyStudioProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
}

export const GrannyStudio: React.FC<GrannyStudioProps> = ({ svgRef }) => {
  const {
    lang,
    activeColor,
    granny,
    updateGranny,
    setGrannyRoundColor,
    toggleLockRound,
    regenerateGrannyVariants,
    applyBlanketLayoutMode,
    setBlanketCellVariant,
    swapBlanketCells,
    deleteGrannyVariant,
    duplicateGrannyVariant,
    renameGrannyVariant,
    reverseVariantRounds,
    rotateVariantRounds,
    addOuterBorderRound,
    removeOuterBorderRound,
    resizeBlanket,
    loadGrannyTemplate,
    mobileToolsDrawerOpen,
    setMobileToolsDrawerOpen,
    setMobileColorDrawerOpen,
    desktopToolsOpen,
    zenMode,
  } = useStudioStore();

  const isAr = lang === 'ar';
  const [swapMode, setSwapMode] = useState(false);
  const [swapFirstIdx, setSwapFirstIdx] = useState<number | null>(null);
  const [blanketZoom, setBlanketZoom] = useState(1);

  const activeVariant =
    granny.variants.find((v) => v.id === granny.activeVariantId) || granny.variants[0];

  const variantMap = useMemo(
    () => new Map(granny.variants.map((v) => [v.id, v])),
    [granny.variants]
  );

  const yarnEstimate = useMemo(() => estimateGrannyYarnUsage(granny), [granny]);

  // Production checklist: exact count of each square variant needed across the blanket
  const variantTally = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of granny.blanketCells) {
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    return granny.variants
      .map((v) => ({ variant: v, count: counts.get(v.id) || 0 }))
      .filter((x) => x.count > 0);
  }, [granny.blanketCells, granny.variants]);

  const outerBorders = granny.outerBorderColors || [];
  const borderWidthPerRound = 10;
  const totalOuterBorderPad = outerBorders.length * borderWidthPerRound;

  // Compute clean SVG sizing for the blanket grid + outer borders
  const cellPx = Math.max(54, Math.min(180, Math.floor(540 / Math.max(granny.blanketCols, granny.blanketRows))));
  const gapPx = granny.showJoinBorder ? 2 : 6;
  const innerW = granny.blanketCols * cellPx + (granny.blanketCols - 1) * gapPx + 24;
  const innerH = granny.blanketRows * cellPx + (granny.blanketRows - 1) * gapPx + 24;
  const svgW = innerW + totalOuterBorderPad * 2;
  const svgH = innerH + totalOuterBorderPad * 2;

  const handleAddCustomVariant = () => {
    const newId = `sq_${Date.now().toString(36)}`;
    const colors = activeVariant
      ? [...activeVariant.roundColors]
      : Array.from({ length: granny.roundsCount }, (_, i) => granny.yarnColors[i % granny.yarnColors.length] || '#FFFFFF');
    updateGranny({
      variants: [
        ...granny.variants,
        { id: newId, name: `${isAr ? 'مربع' : 'Sq'} ${granny.variants.length + 1}`, roundColors: colors },
      ],
      activeVariantId: newId,
    });
  };

  return (
    <div className="flex-1 flex min-w-0 h-full overflow-hidden">
      {/* Mobile Backdrop */}
      {mobileToolsDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/35 z-40"
          onClick={() => setMobileToolsDrawerOpen(false)}
        />
      )}

      {/* Left Inspector: Granny Round Designer & Generator (Bottom Sheet on Mobile, Collapsible on Desktop!) */}
      <aside
        className={`${
          mobileToolsDrawerOpen
            ? 'fixed inset-x-0 bottom-0 z-50 max-h-[78dvh] rounded-t-2xl shadow-2xl flex w-full border-t'
            : desktopToolsOpen && !zenMode
              ? 'hidden md:flex w-72 border-e'
              : 'hidden'
        } bg-white border-[#D5DCE4] flex-col overflow-y-auto p-3 space-y-4 shrink-0`}
      >
        {mobileToolsDrawerOpen && (
          <div className="md:hidden flex flex-col gap-2 pb-2 border-b border-[#E2E8F0]">
            <div className="w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto" />
            <div className="flex items-center justify-between text-xs font-bold text-[#1E293B]">
              <span>{isAr ? 'مصمم أدوار الجراني وحاسبة الخيوط' : 'Granny Rounds & Yarn Estimator'}</span>
              <button
                onClick={() => setMobileToolsDrawerOpen(false)}
                className="p-1.5 rounded-full bg-[#F1F5F9] text-[#334155] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        {/* Motif Style & Render Mode */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-[#52637A]">
            {isAr ? 'شكل المربع ونمط المعاينة' : 'Motif Style & Preview'}
          </div>
          <div className="grid grid-cols-3 gap-1 bg-[#F1F5F9] p-1 rounded-md border border-[#E2E8F0]">
            {(
              [
                ['realistic', 'واقعي', 'Realistic'],
                ['geometric', 'هندسي', 'Geometric'],
                ['symbols', 'رموز', 'Symbols'],
              ] as [GrannyRenderMode, string, string][]
            ).map(([m, ar, en]) => (
              <button
                key={m}
                onClick={() => updateGranny({ renderMode: m })}
                className={`py-1 text-[11px] font-semibold rounded cursor-pointer ${
                  granny.renderMode === m
                    ? 'bg-white text-[#2563EB] shadow-2xs'
                    : 'text-[#52637A] hover:text-[#1E293B]'
                }`}
              >
                {isAr ? ar : en}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                ['classic', 'جراني كلاسيكي', 'Classic 3-DC'],
                ['solid', 'مربع مصمت', 'Solid Granny'],
                ['sunburst', 'دائرة داخل مربع', 'Sunburst'],
                ['flower', 'وردة وسطية', 'Flower Center'],
                ['hexagon', 'سداسي جراني', 'Hexagon'],
              ] as [GrannyMotifStyle, string, string][]
            ).map(([style, ar, en]) => (
              <button
                key={style}
                onClick={() => updateGranny({ motifStyle: style })}
                className={`py-1.5 px-2 text-[11px] font-medium rounded border cursor-pointer ${
                  granny.motifStyle === style
                    ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                    : 'bg-white border-[#D5DCE4] text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                {isAr ? ar : en}
              </button>
            ))}
          </div>
        </div>

        {/* Interactive Single-Square Round Editor */}
        {activeVariant && (
          <div className="p-2.5 rounded-lg border border-[#D5DCE4] bg-[#F8FAFC] space-y-2.5">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 min-w-0 flex-1">
                <Layers className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                <input
                  dir={activeVariant.name.startsWith('#') ? 'ltr' : 'auto'}
                  type="text"
                  value={activeVariant.name}
                  onChange={(e) => renameGrannyVariant(activeVariant.id, e.target.value)}
                  className="w-full min-w-0 px-1 py-0.5 text-[11px] font-semibold text-[#1E293B] bg-white border border-[#E2E8F0] rounded"
                />
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[10px] text-[#52637A]">{isAr ? 'أدوار:' : 'Rds:'}</span>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={granny.roundsCount}
                  onChange={(e) => updateGranny({ roundsCount: Number(e.target.value) })}
                  className="w-11 px-1 py-0.5 text-xs font-mono-num border border-[#CBD5E1] rounded bg-white text-center"
                />
              </div>
            </div>

            {/* Quick Variant Manipulators: Rotate Colors / Reverse Order / Duplicate */}
            <div className="grid grid-cols-3 gap-1">
              <button
                onClick={() => rotateVariantRounds(activeVariant.id)}
                className="py-1 px-1 rounded bg-white border border-[#CBD5E1] hover:border-[#2563EB] text-[10px] font-medium text-[#334155] flex items-center justify-center gap-0.5 cursor-pointer"
                title={isAr ? 'تدوير ألوان الأدوار غير المقفلة' : 'Cycle unlocked round colors'}
              >
                <RefreshCw className="w-3 h-3 text-[#2563EB]" />
                <span>{isAr ? 'تدوير' : 'Cycle'}</span>
              </button>
              <button
                onClick={() => reverseVariantRounds(activeVariant.id)}
                className="py-1 px-1 rounded bg-white border border-[#CBD5E1] hover:border-[#2563EB] text-[10px] font-medium text-[#334155] flex items-center justify-center gap-0.5 cursor-pointer"
                title={isAr ? 'عكس ترتيب الأدوار من الداخل للخارج' : 'Reverse center-to-outer rounds'}
              >
                <ArrowUpDown className="w-3 h-3 text-[#0F766E]" />
                <span>{isAr ? 'عكس' : 'Reverse'}</span>
              </button>
              <button
                onClick={() => duplicateGrannyVariant(activeVariant.id)}
                className="py-1 px-1 rounded bg-white border border-[#CBD5E1] hover:border-[#2563EB] text-[10px] font-medium text-[#334155] flex items-center justify-center gap-0.5 cursor-pointer"
                title={isAr ? 'نسخ هذا المربع' : 'Duplicate Square'}
              >
                <Copy className="w-3 h-3 text-[#7C3AED]" />
                <span>{isAr ? 'نسخ' : 'Copy'}</span>
              </button>
            </div>

            {/* Interactive Large Single Square Preview */}
            <div className="flex justify-center py-1">
              <svg width={150} height={150} viewBox="0 0 150 150" className="drop-shadow-xs">
                <GrannySquareSVG
                  roundColors={activeVariant.roundColors}
                  motifStyle={granny.motifStyle}
                  renderMode={granny.renderMode}
                  size={150}
                  onRoundClick={(rIdx) => setGrannyRoundColor(activeVariant.id, rIdx, activeColor)}
                />
              </svg>
            </div>
            <div className="text-[10px] text-center text-[#52637A]">
              {isAr
                ? 'انقر على أي دور في المربع لتلوينه باللون النشط، أو اختر من القائمة أدناه'
                : 'Click any round on the square to paint it with your active color'}
            </div>

            {/* Round-by-Round List with Lock Toggle */}
            <div className="space-y-1">
              {activeVariant.roundColors.map((hex, rIdx) => {
                const isLocked = Boolean(granny.lockedRounds[rIdx]);
                return (
                  <div
                    key={rIdx}
                    className="flex items-center justify-between gap-2 bg-white px-2 py-1 rounded border border-[#E2E8F0]"
                  >
                    <span className="text-[11px] font-medium text-[#334155]">
                      {isAr ? `الدور ${rIdx + 1}` : `Round ${rIdx + 1}`}
                      {rIdx === granny.roundsCount - 1 && (
                        <span className="text-[9px] text-[#64748B] ms-1">
                          ({isAr ? 'إطار' : 'edge'})
                        </span>
                      )}
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        dir="ltr"
                        onClick={() => setGrannyRoundColor(activeVariant.id, rIdx, activeColor)}
                        title={isAr ? 'تطبيق اللون النشط' : 'Paint with Active Color'}
                        className="px-1.5 min-w-[60px] h-5 rounded border border-black/20 text-[9px] font-mono-num font-semibold cursor-pointer"
                        style={{ backgroundColor: hex, color: getContrastingInk(hex) }}
                      >
                        {hex.toUpperCase()}
                      </button>

                      <button
                        onClick={() => toggleLockRound(rIdx, hex)}
                        title={
                          isAr
                            ? 'تثبيت لون هذا الدور في جميع التوليدات التلقائية'
                            : 'Lock this round color across auto-generated variants'
                        }
                        className={`p-1 rounded border cursor-pointer ${
                          isLocked
                            ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                            : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#94A3B8] hover:text-[#334155]'
                        }`}
                      >
                        {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Auto-Colorway Generator */}
        <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#52637A]">
            {isAr ? 'توليد تشكيلات ألوان تلقائياً' : 'Smart Colorway Generator'}
          </div>

          <div className="flex flex-wrap gap-1">
            {granny.yarnColors.map((hex) => (
              <span
                key={hex}
                className="w-5 h-5 rounded-full border border-black/20"
                style={{ backgroundColor: hex }}
                title={hex}
              />
            ))}
          </div>

          <label className="flex items-center gap-2 text-[11px] text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={granny.avoidAdjacentSameColor}
              onChange={(e) => updateGranny({ avoidAdjacentSameColor: e.target.checked })}
              className="accent-[#2563EB]"
            />
            <span>{isAr ? 'منع تكرار نفس اللون في دورين متجاورين' : 'No adjacent duplicate rounds'}</span>
          </label>

          <button
            data-testid="generate-granny-btn"
            onClick={regenerateGrannyVariants}
            className="w-full py-2 px-3 rounded-md bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isAr ? 'ولّد تشكيلات ألوان ذكية' : 'Generate Colorways'}</span>
          </button>
        </div>

        {/* Blanket Dimensions & Join Settings */}
        <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#52637A]">
            {isAr ? 'أبعاد البطانية والتشبيك' : 'Blanket Grid & Joining'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[10px] text-[#52637A] mb-0.5">
                {isAr ? 'أعمدة' : 'Cols'}
              </label>
              <input
                type="number"
                min={1}
                max={16}
                value={granny.blanketCols}
                onChange={(e) => resizeBlanket(Number(e.target.value), granny.blanketRows)}
                className="w-full px-2 py-1 text-xs font-mono-num border border-[#CBD5E1] rounded"
              />
            </div>
            <div>
              <label className="block text-[10px] text-[#52637A] mb-0.5">
                {isAr ? 'صفوف' : 'Rows'}
              </label>
              <input
                type="number"
                min={1}
                max={16}
                value={granny.blanketRows}
                onChange={(e) => resizeBlanket(granny.blanketCols, Number(e.target.value))}
                className="w-full px-2 py-1 text-xs font-mono-num border border-[#CBD5E1] rounded"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-[11px] text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={granny.showJoinBorder}
                onChange={(e) => updateGranny({ showJoinBorder: e.target.checked })}
                className="accent-[#2563EB]"
              />
              <span>{isAr ? 'إطار التشبيك' : 'Join Border'}</span>
            </label>
            <input
              type="color"
              value={granny.joinColor}
              onChange={(e) => updateGranny({ joinColor: e.target.value })}
              className="w-7 h-5 rounded border border-[#CBD5E1] cursor-pointer"
            />
          </div>

          {/* Layout Quick Shufflers */}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => applyBlanketLayoutMode('smartRandom')}
              className="py-1.5 px-2 text-[11px] font-medium rounded border border-[#CBD5E1] bg-white hover:bg-[#F3F6FA] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Shuffle className="w-3 h-3 text-[#2563EB]" />
              <span>{isAr ? 'توزيع ذكي' : 'Smart Shuffle'}</span>
            </button>
            <button
              onClick={() => applyBlanketLayoutMode('checkerboard')}
              className="py-1.5 px-2 text-[11px] font-medium rounded border border-[#CBD5E1] bg-white hover:bg-[#F3F6FA] cursor-pointer"
            >
              {isAr ? 'شطرنجي' : 'Checker'}
            </button>
            <button
              onClick={() => applyBlanketLayoutMode('diagonal')}
              className="py-1.5 px-2 text-[11px] font-medium rounded border border-[#CBD5E1] bg-white hover:bg-[#F3F6FA] cursor-pointer"
            >
              {isAr ? 'قطري' : 'Diagonal'}
            </button>
            <button
              onClick={() => applyBlanketLayoutMode('stripes')}
              className="py-1.5 px-2 text-[11px] font-medium rounded border border-[#CBD5E1] bg-white hover:bg-[#F3F6FA] cursor-pointer"
            >
              {isAr ? 'خطوط أفقية' : 'Stripes'}
            </button>
          </div>

          {/* Outer Blanket Border Designer */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-semibold text-[#52637A]">
                {isAr ? 'إطار البطانية الخارجي (1–4 أدوار)' : 'Blanket Outer Border (1-4 Rds)'}
              </span>
              <button
                onClick={() => addOuterBorderRound(activeColor)}
                disabled={outerBorders.length >= 4}
                className="text-[10px] font-semibold text-[#2563EB] hover:underline disabled:opacity-40 cursor-pointer"
              >
                + {isAr ? 'إضافة دور بالنشط' : 'Add Round'}
              </button>
            </div>
            {outerBorders.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {outerBorders.map((bHex, bIdx) => (
                  <button
                    key={`${bHex}_${bIdx}`}
                    onClick={() => removeOuterBorderRound(bIdx)}
                    title={isAr ? 'انقر لحذف هذا الإطار' : 'Click to remove border round'}
                    className="flex items-center gap-1 px-1.5 py-0.5 rounded border border-black/20 text-[9px] font-mono-num cursor-pointer"
                    style={{ backgroundColor: bHex, color: getContrastingInk(bHex) }}
                  >
                    <span>R{bIdx + 1}</span>
                    <X className="w-2.5 h-2.5" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Built-in Ready Granny Blanket Presets */}
          <div className="space-y-1 pt-1">
            <div className="text-[10px] font-semibold text-[#52637A]">
              {isAr ? 'قوالب بطاطين جراني جاهزة:' : 'Ready Blanket Templates:'}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['classic4', 'كلاسيكي 4 (صورة 2)', 'Classic 4 (Photo 2)'],
                  ['autumn6x6', 'بطانية خريف 6×6', 'Autumn 6×6'],
                  ['sunburst4x4', 'شمس بوهو 4×4', 'Sunburst 4×4'],
                  ['retro5x5', 'ريترو 70s 5×5', 'Retro 70s 5×5'],
                ] as [GrannyTemplateId, string, string][]
              ).map(([tid, ar, en]) => (
                <button
                  key={tid}
                  onClick={() => loadGrannyTemplate(tid)}
                  className="py-1 px-1.5 rounded border border-[#CBD5E1] hover:border-[#2563EB] hover:bg-[#EFF6FF] text-[10px] font-medium text-[#334155] cursor-pointer"
                >
                  {isAr ? ar : en}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Square Production Tally Checklist */}
        <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#D5DCE4] space-y-1.5">
          <div className="text-[11px] font-semibold text-[#1E293B] flex items-center gap-1">
            <ClipboardList className="w-3.5 h-3.5 text-[#2563EB]" />
            <span>{isAr ? 'قائمة الإنتاج (كم مربع لكل تشكيلة)' : 'Square Production Tally'}</span>
          </div>
          <div className="space-y-1">
            {variantTally.map(({ variant, count }) => (
              <div
                key={variant.id}
                className="flex items-center justify-between text-[10px] bg-white px-2 py-1 rounded border border-[#E2E8F0]"
              >
                <div className="flex items-center gap-1.5">
                  <div className="flex gap-0.5">
                    {variant.roundColors.slice(0, 5).map((h, i) => (
                      <span
                        key={i}
                        className="w-2.5 h-2.5 rounded-full border border-black/20"
                        style={{ backgroundColor: h }}
                      />
                    ))}
                  </div>
                  <span className="font-medium text-[#1E293B]">{variant.name}</span>
                </div>
                <span className="font-mono-num font-bold text-[#2563EB]">
                  ×{count} {isAr ? 'مربع' : 'sq'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Live Yarn Consumption Estimator */}
        <div className="p-2.5 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#0F766E] flex items-center gap-1">
              <Ruler className="w-3.5 h-3.5" />
              {isAr ? 'حاسبة الخيوط والمقاس' : 'Yarn & Size Estimator'}
            </span>
            <span className="text-[10px] font-mono-num font-semibold text-[#115E59]">
              {yarnEstimate.blanketWidthCm}×{yarnEstimate.blanketHeightCm} cm
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 text-[10px]">
            <div>
              <span className="text-[#115E59]">{isAr ? 'مقاس المربع (سم)' : 'Square (cm)'}</span>
              <input
                type="number"
                min={5}
                max={35}
                value={granny.squareSizeCm}
                onChange={(e) => updateGranny({ squareSizeCm: Number(e.target.value) })}
                className="w-full mt-0.5 px-1.5 py-0.5 bg-white border border-[#99F6E4] rounded font-mono-num"
              />
            </div>
            <div>
              <span className="text-[#115E59]">{isAr ? 'سمك الخيط' : 'Yarn Weight'}</span>
              <select
                value={granny.yarnWeight}
                onChange={(e) =>
                  updateGranny({ yarnWeight: e.target.value as typeof granny.yarnWeight })
                }
                className="w-full mt-0.5 px-1 py-0.5 bg-white border border-[#99F6E4] rounded"
              >
                <option value="fingering">Fingering</option>
                <option value="dk">DK (Alize/Jeans)</option>
                <option value="worsted">Worsted</option>
                <option value="bulky">Bulky</option>
              </select>
            </div>
          </div>

          <div className="space-y-1 max-h-32 overflow-y-auto">
            {yarnEstimate.items.map((item) => (
              <div
                key={item.hex}
                className="flex items-center justify-between text-[10px] bg-white/80 px-1.5 py-1 rounded border border-[#CCFBF1]"
              >
                <div className="flex items-center gap-1.5">
                  <span
                    className="w-3.5 h-3.5 rounded-sm border border-black/20"
                    style={{ backgroundColor: item.hex }}
                  />
                  <span className="font-mono-num text-[#1E293B]">{item.hex}</span>
                </div>
                <span className="font-mono-num text-[#0F766E] font-medium">
                  {item.meters}m · {item.grams}g ({item.skeins100g} {isAr ? 'بكرة' : 'skn'})
                </span>
              </div>
            ))}
          </div>
          <div className="text-[10px] font-mono-num text-[#115E59] text-end font-semibold">
            {isAr ? 'الإجمالي:' : 'Total:'} ~{yarnEstimate.totalMeters}m / {yarnEstimate.totalGrams}g
          </div>
        </div>
      </aside>

      {/* Main Center Stage: Blanket Layout Planner + Variant Tray */}
      <div className="flex-1 flex flex-col min-w-0 drafting-surface overflow-hidden">
        {/* Top Variants Strip (hidden in Zen focus mode!) */}
        {!zenMode && (
          <div className="bg-white/95 border-b border-[#D5DCE4] px-3 py-2 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            onClick={() => {
              setSwapMode((v) => !v);
              setSwapFirstIdx(null);
            }}
            className={`px-2 py-1.5 rounded-md border text-[11px] font-semibold flex items-center gap-1 shrink-0 cursor-pointer ${
              swapMode
                ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F3F6FA]'
            }`}
            title={isAr ? 'تبديل أماكن مربعين في البطانية' : 'Swap two squares in the blanket'}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>{isAr ? (swapMode ? 'وضع التبديل مفعّل' : 'تبديل الأماكن') : swapMode ? 'Swap Active' : 'Swap'}</span>
          </button>
          <span className="text-[11px] font-semibold text-[#52637A] shrink-0">
            {isAr ? 'التشكيلات:' : 'Variants:'}
          </span>
          {granny.variants.map((v) => {
            const active = v.id === granny.activeVariantId;
            return (
              <div
                key={v.id}
                onClick={() => updateGranny({ activeVariantId: v.id })}
                className={`flex items-center gap-1.5 p-1 pe-2 rounded-md border shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] border-[#2563EB] ring-1 ring-[#2563EB]'
                    : 'bg-white border-[#CBD5E1] hover:border-[#94A3B8]'
                }`}
              >
                <svg width={34} height={34} viewBox="0 0 34 34">
                  <GrannySquareSVG
                    roundColors={v.roundColors}
                    motifStyle={granny.motifStyle}
                    renderMode={granny.renderMode === 'symbols' ? 'geometric' : granny.renderMode}
                    size={34}
                  />
                </svg>
                <span
                  dir={v.name.startsWith('#') ? 'ltr' : 'auto'}
                  className="text-[11px] font-medium text-[#1E293B] font-mono-num"
                >
                  {v.name}
                </span>
                {granny.variants.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteGrannyVariant(v.id);
                    }}
                    className="text-[#94A3B8] hover:text-red-600 cursor-pointer"
                    title={isAr ? 'حذف التشكيلة' : 'Delete Variant'}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
          <button
            onClick={handleAddCustomVariant}
            className="px-2 py-1.5 rounded-md border border-dashed border-[#94A3B8] text-[11px] text-[#334155] hover:border-[#2563EB] hover:text-[#2563EB] flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isAr ? 'مربع جديد' : 'New Square'}</span>
          </button>
        </div>
        )}

        {/* Interactive Blanket SVG Canvas with Safe Full-Edge Scrollable Zoom */}
        <div
          dir="ltr"
          data-testid="granny-scroll-viewport"
          className="flex-1 overflow-auto flex p-4 sm:p-6 overscroll-contain"
        >
          <div className={`m-auto shrink-0 bg-white/80 p-3 sm:p-4 rounded-xl border border-[#CBD5E1] shadow-sm ${blanketZoom <= 1 ? 'max-w-full' : ''}`}>
            <svg
              ref={svgRef}
              width={Math.round(svgW * blanketZoom)}
              height={Math.round(svgH * blanketZoom)}
              viewBox={`0 0 ${svgW} ${svgH}`}
              xmlns="http://www.w3.org/2000/svg"
              className={blanketZoom <= 1 ? 'block max-w-full h-auto' : 'block max-w-none'}
            >
              {/* Outer Blanket Border Frames */}
              {[...outerBorders].reverse().map((bHex, revIdx) => {
                const inset = revIdx * borderWidthPerRound;
                return (
                  <rect
                    key={`ob_${revIdx}`}
                    x={inset}
                    y={inset}
                    width={svgW - inset * 2}
                    height={svgH - inset * 2}
                    rx={Math.max(4, 14 - revIdx * 2)}
                    fill={bHex}
                    stroke="#00000022"
                    strokeWidth={1}
                  />
                );
              })}

              <rect
                x={totalOuterBorderPad}
                y={totalOuterBorderPad}
                width={innerW}
                height={innerH}
                rx={10}
                fill={granny.showJoinBorder ? granny.joinColor : '#E2E8F0'}
              />
              {granny.blanketCells.map((variantId, idx) => {
                const col = idx % granny.blanketCols;
                const row = Math.floor(idx / granny.blanketCols);
                const variant = variantMap.get(variantId) || granny.variants[0];
                if (!variant) return null;
                const px = totalOuterBorderPad + 12 + col * (cellPx + gapPx);
                const py = totalOuterBorderPad + 12 + row * (cellPx + gapPx);
                return (
                  <g
                    key={`${idx}_${variant.id}`}
                    onClick={() => {
                      if (swapMode) {
                        if (swapFirstIdx === null) {
                          setSwapFirstIdx(idx);
                        } else {
                          swapBlanketCells(swapFirstIdx, idx);
                          setSwapFirstIdx(null);
                        }
                      } else if (granny.activeVariantId) {
                        setBlanketCellVariant(idx, granny.activeVariantId);
                      }
                    }}
                    className="cursor-pointer hover:opacity-92 transition-opacity"
                  >
                    <GrannySquareSVG
                      x={px}
                      y={py}
                      size={cellPx}
                      roundColors={variant.roundColors}
                      motifStyle={granny.motifStyle}
                      renderMode={granny.renderMode}
                      joinColor={granny.joinColor}
                      showJoinBorder={granny.showJoinBorder}
                    />
                    {swapMode && swapFirstIdx === idx && (
                      <rect
                        x={px}
                        y={py}
                        width={cellPx}
                        height={cellPx}
                        rx={6}
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth={4}
                      />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Bottom Helper Bar (Desktop) */}
        {!zenMode && (
          <div className="hidden md:flex h-9 bg-white/95 border-t border-[#D5DCE4] px-3 items-center justify-between text-[11px] text-[#475569] shrink-0">
            <span>
              {isAr
                ? 'انقر على أي مربع في البطانية لاستبداله بالتشكيلة المحددة بالأعلى.'
                : 'Click any square in the blanket to place the selected variant.'}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono-num font-semibold text-[#1E293B]">
                {granny.blanketCols * granny.blanketRows} {isAr ? 'مربع' : 'squares'} ·{' '}
                {granny.roundsCount} {isAr ? 'أدوار' : 'rounds'}
              </span>
              <div className="flex items-center gap-1 border-s border-[#CBD5E1] ps-2">
                <button
                  onClick={() => setBlanketZoom((z) => Math.max(0.6, Number((z - 0.15).toFixed(2))))}
                  className="p-1 rounded hover:bg-[#F1F5F9] cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono-num w-9 text-center">{Math.round(blanketZoom * 100)}%</span>
                <button
                  onClick={() => setBlanketZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                  className="p-1 rounded hover:bg-[#F1F5F9] cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Thumb-Zone Action Bar for Granny Squares */}
        {!zenMode && (
          <div
            data-testid="mobile-granny-bar"
            className="md:hidden bg-white border-t border-[#D5DCE4] px-2 py-1.5 flex items-center justify-between gap-1.5 shrink-0"
          >
            <button
              onClick={() => setMobileColorDrawerOpen(true)}
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] shrink-0 cursor-pointer"
            >
              <span
                className="w-5 h-5 rounded-full border border-black/25"
                style={{ backgroundColor: activeColor }}
              />
              <span className="text-[11px] font-semibold text-[#1E293B]">
                {isAr ? 'الخيوط' : 'Yarns'}
              </span>
            </button>

            <button
              onClick={regenerateGrannyVariants}
              className="flex-1 py-1.5 px-2 rounded-lg bg-[#2563EB] text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'ولّد تشكيلات' : 'Generate'}</span>
            </button>

            <button
              onClick={() => applyBlanketLayoutMode('smartRandom')}
              className="p-2 rounded-lg border border-[#CBD5E1] bg-white text-[#334155] cursor-pointer"
              title={isAr ? 'توزيع ذكي' : 'Smart Shuffle'}
            >
              <Shuffle className="w-4 h-4 text-[#2563EB]" />
            </button>

            <button
              onClick={() => setMobileToolsDrawerOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E293B] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{isAr ? 'الأدوار' : 'Rounds'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
