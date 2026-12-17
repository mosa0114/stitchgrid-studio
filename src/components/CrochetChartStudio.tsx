import React, { useEffect, useMemo, useState } from 'react';
import {
  RotateCw,
  Trash2,
  CircleDot,
  Grid3X3,
  PlusCircle,
  RotateCcw,
  X,
  Copy,
  Rows3,
  Square,
  SlidersHorizontal,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { CrochetSymbolNode, CrochetSymbolType } from '../types/studio';

interface CrochetChartStudioProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
}

const SYMBOL_DEFS: { type: CrochetSymbolType; ar: string; en: string; code: string }[] = [
  { type: 'mr', ar: 'حلقة سحرية', en: 'Magic Ring', code: 'MR' },
  { type: 'ch', ar: 'سلسلة', en: 'Chain', code: 'ch' },
  { type: 'slst', ar: 'منزلقة', en: 'Slip Stitch', code: 'sl st' },
  { type: 'sc', ar: 'حشو', en: 'Single Crochet', code: 'sc' },
  { type: 'hdc', ar: 'نصف عمود', en: 'Half Double', code: 'hdc' },
  { type: 'dc', ar: 'عمود بلفة', en: 'Double Crochet', code: 'dc' },
  { type: 'tr', ar: 'عمود بلفتين', en: 'Treble Crochet', code: 'tr' },
  { type: 'dc3cluster', ar: 'تجمع 3 أعمدة', en: '3-DC Shell', code: '3-dc' },
  { type: 'inc', ar: 'تزايد', en: 'Increase', code: 'inc' },
  { type: 'dec', ar: 'تناقص', en: 'Decrease', code: 'dec' },
  { type: 'fpdc', ar: 'بريد أمامي', en: 'Front Post DC', code: 'FPdc' },
  { type: 'bpdc', ar: 'بريد خلفي', en: 'Back Post DC', code: 'BPdc' },
  { type: 'puff', ar: 'غرزة الباف', en: 'Puff Stitch', code: 'puff' },
  { type: 'popcorn', ar: 'الفشارة', en: 'Popcorn', code: 'pc' },
  { type: 'picot', ar: 'بيكو', en: 'Picot (ch 3)', code: 'picot' },
  { type: 'dc3tog', ar: 'كلاستر 3 أعمدة', en: '3-DC Cluster', code: 'dc3tog' },
];

export function renderCrochetSymbolGlyph(type: CrochetSymbolType, color: string) {
  const stroke = color === '#FFFFFF' ? '#1E293B' : color;
  switch (type) {
    case 'mr':
      return (
        <g stroke={stroke} strokeWidth={2.4} fill="none">
          <circle cx={0} cy={0} r={14} />
          <path d="M 10 -10 A 14 14 0 1 0 14 4" strokeDasharray="3 2" />
        </g>
      );
    case 'ch':
      return <ellipse cx={0} cy={0} rx={8} ry={4.2} fill="none" stroke={stroke} strokeWidth={2.2} />;
    case 'slst':
      return <circle cx={0} cy={0} r={4.5} fill={stroke} />;
    case 'sc':
      return (
        <g stroke={stroke} strokeWidth={2.4} strokeLinecap="round">
          <line x1={-7} y1={-7} x2={7} y2={7} />
          <line x1={7} y1={-7} x2={-7} y2={7} />
        </g>
      );
    case 'hdc':
      return (
        <g stroke={stroke} strokeWidth={2.4} strokeLinecap="round">
          <line x1={0} y1={-12} x2={0} y2={12} />
          <line x1={-8} y1={-12} x2={8} y2={-12} />
        </g>
      );
    case 'dc':
      return (
        <g stroke={stroke} strokeWidth={2.4} strokeLinecap="round">
          <line x1={0} y1={-15} x2={0} y2={15} />
          <line x1={-8} y1={-15} x2={8} y2={-15} />
          <line x1={-5} y1={2} x2={5} y2={-4} />
        </g>
      );
    case 'tr':
      return (
        <g stroke={stroke} strokeWidth={2.4} strokeLinecap="round">
          <line x1={0} y1={-18} x2={0} y2={18} />
          <line x1={-8} y1={-18} x2={8} y2={-18} />
          <line x1={-5} y1={-2} x2={5} y2={-7} />
          <line x1={-5} y1={6} x2={5} y2={1} />
        </g>
      );
    case 'dc3cluster':
      return (
        <g stroke={stroke} strokeWidth={2.1} strokeLinecap="round">
          <line x1={0} y1={-15} x2={0} y2={15} />
          <line x1={-6} y1={-15} x2={6} y2={-15} />
          <line x1={-4} y1={1} x2={4} y2={-4} />
          <line x1={-12} y1={-14} x2={-2} y2={15} />
          <line x1={-17} y1={-14} x2={-7} y2={-14} />
          <line x1={-11} y1={1} x2={-4} y2={-3} />
          <line x1={12} y1={-14} x2={2} y2={15} />
          <line x1={7} y1={-14} x2={17} y2={-14} />
          <line x1={4} y1={-3} x2={11} y2={1} />
        </g>
      );
    case 'inc':
      return (
        <g stroke={stroke} strokeWidth={2.2} strokeLinecap="round" fill="none">
          <path d="M -9 -10 L 0 11 L 9 -10" />
          <line x1={-12} y1={-10} x2={-6} y2={-10} />
          <line x1={6} y1={-10} x2={12} y2={-10} />
        </g>
      );
    case 'dec':
      return (
        <g stroke={stroke} strokeWidth={2.2} strokeLinecap="round" fill="none">
          <path d="M -9 11 L 0 -11 L 9 11" />
          <line x1={-7} y1={-11} x2={7} y2={-11} />
        </g>
      );
    case 'fpdc':
      return (
        <g stroke={stroke} strokeWidth={2.2} strokeLinecap="round" fill="none">
          <line x1={0} y1={-15} x2={0} y2={10} />
          <line x1={-8} y1={-15} x2={8} y2={-15} />
          <line x1={-5} y1={-2} x2={5} y2={-7} />
          <path d="M 0 10 C 8 10 8 18 0 18" />
        </g>
      );
    case 'bpdc':
      return (
        <g stroke={stroke} strokeWidth={2.2} strokeLinecap="round" fill="none">
          <line x1={0} y1={-15} x2={0} y2={10} />
          <line x1={-8} y1={-15} x2={8} y2={-15} />
          <line x1={-5} y1={-2} x2={5} y2={-7} />
          <path d="M 0 10 C -8 10 -8 18 0 18" />
        </g>
      );
    case 'puff':
      return (
        <g stroke={stroke} strokeWidth={2} strokeLinecap="round" fill="none">
          <path d="M 0 -14 C -12 -6 -12 8 0 15" />
          <line x1={0} y1={-14} x2={0} y2={15} />
          <path d="M 0 -14 C 12 -6 12 8 0 15" />
          <line x1={-6} y1={-14} x2={6} y2={-14} />
        </g>
      );
    case 'popcorn':
      return (
        <g stroke={stroke} strokeWidth={2} strokeLinecap="round" fill="none">
          <path d="M -11 -10 Q 0 -18 11 -10" />
          <line x1={-9} y1={-10} x2={-3} y2={14} />
          <line x1={0} y1={-12} x2={0} y2={14} />
          <line x1={9} y1={-10} x2={3} y2={14} />
          <line x1={-8} y1={2} x2={8} y2={-2} />
        </g>
      );
    case 'picot':
      return (
        <g stroke={stroke} strokeWidth={2} fill="none">
          <ellipse cx={-6} cy={-4} rx={4} ry={2.5} transform="rotate(-45, -6, -4)" />
          <ellipse cx={0} cy={-10} rx={4} ry={2.5} />
          <ellipse cx={6} cy={-4} rx={4} ry={2.5} transform="rotate(45, 6, -4)" />
          <circle cx={0} cy={4} r={3} fill={stroke} />
        </g>
      );
    case 'dc3tog':
      return (
        <g stroke={stroke} strokeWidth={2} strokeLinecap="round" fill="none">
          <line x1={-11} y1={14} x2={0} y2={-15} />
          <line x1={0} y1={14} x2={0} y2={-15} />
          <line x1={11} y1={14} x2={0} y2={-15} />
          <line x1={-7} y1={-15} x2={7} y2={-15} />
          <line x1={-8} y1={3} x2={8} y2={-1} />
        </g>
      );
  }
}

export const CrochetChartStudio: React.FC<CrochetChartStudioProps> = ({ svgRef }) => {
  const {
    lang,
    activeColor,
    symbolsChart,
    setActiveSymbol,
    addSymbolNode,
    updateSymbolNode,
    deleteSymbolNode,
    duplicateSymbolNode,
    selectSymbolNode,
    setChartGuideMode,
    toggleChartSnap,
    generateRadialRing,
    generateLinearRows,
    generateSquareGrannyChart,
    clearSymbolChart,
    loadGrannySymbolPreset,
    mobileToolsDrawerOpen,
    setMobileToolsDrawerOpen,
    setMobileColorDrawerOpen,
    desktopToolsOpen,
    zenMode,
  } = useStudioStore();

  const isAr = lang === 'ar';
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [ringRound, setRingRound] = useState(2);
  const [ringCount, setRingCount] = useState(12);
  const [showSvgLegend, setShowSvgLegend] = useState(true);

  const selectedNode = symbolsChart.nodes.find((n) => n.id === symbolsChart.selectedNodeId) || null;

  // Compute unique symbol types used in the chart for the magazine-style SVG legend
  const usedLegendItems = useMemo(() => {
    const used = new Set(symbolsChart.nodes.map((n) => n.type));
    return SYMBOL_DEFS.filter((d) => used.has(d.type));
  }, [symbolsChart.nodes]);

  // Arrow-key nudge & Delete key for selected crochet symbol
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selectedNode) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      const step = e.shiftKey ? 12 : 4;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSymbolNode(selectedNode.id);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        updateSymbolNode(selectedNode.id, { x: selectedNode.x - step });
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        updateSymbolNode(selectedNode.id, { x: selectedNode.x + step });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        updateSymbolNode(selectedNode.id, { y: selectedNode.y - step });
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        updateSymbolNode(selectedNode.id, { y: selectedNode.y + step });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedNode, deleteSymbolNode, updateSymbolNode]);

  const getSvgPoint = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return { x: 400, y: 320 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const transformed = pt.matrixTransform(svg.getScreenCTM()?.inverse());
    return { x: transformed.x, y: transformed.y };
  };

  const snapCoords = (rawX: number, rawY: number) => {
    if (!symbolsChart.snapToGuide) {
      return { x: rawX, y: rawY, rotation: 0 };
    }
    if (symbolsChart.guideMode === 'grid') {
      return {
        x: Math.round(rawX / 24) * 24,
        y: Math.round(rawY / 24) * 24,
        rotation: 0,
      };
    }
    if (symbolsChart.guideMode === 'radial') {
      const cx = 400;
      const cy = 320;
      const dx = rawX - cx;
      const dy = rawY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < 24) return { x: cx, y: cy, rotation: 0 };
      const snappedR = Math.max(60, Math.round(dist / 60) * 60);
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const snappedDeg = Math.round(angleDeg / 15) * 15;
      const rad = (snappedDeg * Math.PI) / 180;
      return {
        x: cx + Math.cos(rad) * snappedR,
        y: cy + Math.sin(rad) * snappedR,
        rotation: snappedDeg + 90,
      };
    }
    return { x: rawX, y: rawY, rotation: 0 };
  };

  const handleCanvasClick = (e: React.PointerEvent<SVGSVGElement>) => {
    if (draggingId) return;
    if ((e.target as Element).closest('[data-node-id]')) return;
    const raw = getSvgPoint(e);
    const snapped = snapCoords(raw.x, raw.y);
    const dist = Math.hypot(snapped.x - 400, snapped.y - 320);
    addSymbolNode({
      type: symbolsChart.activeSymbol,
      x: snapped.x,
      y: snapped.y,
      rotation: snapped.rotation,
      color: activeColor,
      round: Math.max(1, Math.round(dist / 60)),
    });
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingId) return;
    const raw = getSvgPoint(e);
    const snapped = snapCoords(raw.x, raw.y);
    updateSymbolNode(draggingId, {
      x: snapped.x,
      y: snapped.y,
      ...(symbolsChart.guideMode === 'radial' ? { rotation: snapped.rotation } : {}),
    });
  };

  const handlePointerUp = () => {
    if (draggingId) setDraggingId(null);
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

      {/* Left Stitch Symbol Palette (Bottom Sheet on Mobile, Collapsible Sidebar on Desktop!) */}
      <aside
        className={`${
          mobileToolsDrawerOpen
            ? 'fixed inset-x-0 bottom-0 z-50 max-h-[78dvh] rounded-t-2xl shadow-2xl flex w-full border-t'
            : desktopToolsOpen && !zenMode
              ? 'hidden md:flex w-68 border-e'
              : 'hidden'
        } bg-white border-[#D5DCE4] flex-col overflow-y-auto p-3 space-y-4 shrink-0`}
      >
        {mobileToolsDrawerOpen && (
          <div className="md:hidden flex flex-col gap-2 pb-2 border-b border-[#E2E8F0]">
            <div className="w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto" />
            <div className="flex items-center justify-between text-xs font-bold text-[#1E293B]">
              <span>{isAr ? 'مكتبة رموز الكروشيه (16 رمز CYC)' : 'Crochet Symbols Library (16 CYC)'}</span>
              <button
                onClick={() => setMobileToolsDrawerOpen(false)}
                className="p-1.5 rounded-full bg-[#F1F5F9] text-[#334155] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-semibold text-[#52637A]">
              {isAr ? 'مكتبة رموز الكروشيه (CYC)' : 'Standard CYC Symbols'}
            </span>
            <span className="text-[10px] font-mono-num text-[#2563EB] font-semibold">16</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {SYMBOL_DEFS.map((s) => {
              const active = symbolsChart.activeSymbol === s.type;
              return (
                <button
                  key={s.type}
                  onClick={() => {
                    setActiveSymbol(s.type);
                    if (mobileToolsDrawerOpen) setMobileToolsDrawerOpen(false);
                  }}
                  className={`p-1.5 rounded-md border flex flex-col items-center gap-0.5 text-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:bg-white'
                  }`}
                >
                  <svg width={34} height={30} viewBox="-22 -22 44 44">
                    {renderCrochetSymbolGlyph(s.type, active ? '#2563EB' : '#1E293B')}
                  </svg>
                  <span className="text-[10px] font-semibold leading-tight">
                    {isAr ? s.ar : s.en}
                  </span>
                  <span className="text-[9px] font-mono-num text-[#64748B]" dir="ltr">
                    {s.code}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Auto-Generators (Radial Ring / Square Granny / Linear Rows) */}
        <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#D5DCE4] space-y-2">
          <div className="text-[11px] font-semibold text-[#1E293B]">
            {isAr ? 'مولّد المخططات الهندسية التلقائي' : 'Auto Chart Generators'}
          </div>
          <div className="grid grid-cols-2 gap-2 text-[10px]">
            <div>
              <span className="text-[#52637A]">{isAr ? 'رقم الدور' : 'Round #'}</span>
              <input
                type="number"
                min={1}
                max={5}
                value={ringRound}
                onChange={(e) => setRingRound(Number(e.target.value))}
                className="w-full mt-0.5 px-2 py-1 border border-[#CBD5E1] rounded bg-white font-mono-num"
              />
            </div>
            <div>
              <span className="text-[#52637A]">{isAr ? 'عدد الغرز' : 'Stitches'}</span>
              <input
                type="number"
                min={3}
                max={36}
                value={ringCount}
                onChange={(e) => setRingCount(Number(e.target.value))}
                className="w-full mt-0.5 px-2 py-1 border border-[#CBD5E1] rounded bg-white font-mono-num"
              />
            </div>
          </div>
          <button
            onClick={() => generateRadialRing(ringRound, ringCount, symbolsChart.activeSymbol)}
            className="w-full py-1.5 px-2 rounded bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>{isAr ? 'إضافة دور دائري بالرمز النشط' : 'Add Radial Round'}</span>
          </button>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              onClick={() => generateSquareGrannyChart(3)}
              className="py-1.5 px-1.5 rounded bg-white border border-[#CBD5E1] hover:border-[#2563EB] text-[10px] font-medium text-[#334155] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Square className="w-3 h-3 text-[#0F766E]" />
              <span>{isAr ? 'مربع جراني 3 أدوار' : '3-Rd Granny'}</span>
            </button>
            <button
              onClick={() => generateLinearRows(4, 12, symbolsChart.activeSymbol === 'mr' ? 'dc' : symbolsChart.activeSymbol)}
              className="py-1.5 px-1.5 rounded bg-white border border-[#CBD5E1] hover:border-[#2563EB] text-[10px] font-medium text-[#334155] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Rows3 className="w-3 h-3 text-[#2563EB]" />
              <span>{isAr ? '4 صفوف مستقيمة' : '4 Linear Rows'}</span>
            </button>
          </div>
        </div>

        {/* Selected Node Inspector */}
        {selectedNode && (
          <div className="p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
            <div className="text-[11px] font-semibold text-[#1E3A8A]">
              {isAr ? 'تعديل الرمز المحدد (الأسهم للتحريك)' : 'Selected Stitch (Arrows to Nudge)'}
            </div>
            <div className="flex items-center gap-2 text-[11px]" dir="ltr">
              <RotateCw className="w-3.5 h-3.5 text-[#2563EB]" />
              <input
                dir="ltr"
                type="range"
                min={0}
                max={360}
                step={5}
                value={Math.round(((selectedNode.rotation % 360) + 360) % 360)}
                onChange={(e) => updateSymbolNode(selectedNode.id, { rotation: Number(e.target.value) })}
                className="flex-1 accent-[#2563EB]"
              />
              <span className="font-mono-num w-8 text-end">{Math.round(selectedNode.rotation)}°</span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <button
                onClick={() => updateSymbolNode(selectedNode.id, { color: activeColor })}
                className="py-1 text-[10px] font-medium bg-white border border-[#93C5FD] text-[#1D4ED8] rounded cursor-pointer"
              >
                {isAr ? 'تلوين' : 'Color'}
              </button>
              <button
                onClick={() => duplicateSymbolNode(selectedNode.id)}
                className="py-1 text-[10px] font-medium bg-white border border-[#93C5FD] text-[#1D4ED8] rounded flex items-center justify-center gap-0.5 cursor-pointer"
              >
                <Copy className="w-3 h-3" />
                <span>{isAr ? 'نسخ' : 'Copy'}</span>
              </button>
              <button
                onClick={() => deleteSymbolNode(selectedNode.id)}
                className="py-1 text-[10px] font-medium bg-white border border-[#FCA5A5] text-[#B91C1C] rounded flex items-center justify-center gap-0.5 cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
                <span>{isAr ? 'حذف' : 'Del'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Guides & Presets */}
        <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#52637A]">
            {isAr ? 'الشبكة الإرشادية والمفتاح' : 'Drafting Guides & Legend'}
          </div>
          <div className="grid grid-cols-3 gap-1">
            {[
              { id: 'radial' as const, ar: 'دائري', en: 'Radial', icon: <CircleDot className="w-3 h-3" /> },
              { id: 'grid' as const, ar: 'مربع', en: 'Grid', icon: <Grid3X3 className="w-3 h-3" /> },
              { id: 'none' as const, ar: 'حر', en: 'Free', icon: null },
            ].map((g) => (
              <button
                key={g.id}
                onClick={() => setChartGuideMode(g.id)}
                className={`py-1 px-1.5 text-[10px] font-medium rounded border flex items-center justify-center gap-1 cursor-pointer ${
                  symbolsChart.guideMode === g.id
                    ? 'bg-[#1E293B] text-white border-[#1E293B]'
                    : 'bg-white text-[#334155] border-[#CBD5E1]'
                }`}
              >
                {g.icon}
                <span>{isAr ? g.ar : g.en}</span>
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={symbolsChart.snapToGuide}
              onChange={toggleChartSnap}
              className="accent-[#2563EB]"
            />
            <span>{isAr ? 'التقاط تلقائي على الأدوار والزوايا' : 'Snap to Rings & Angles'}</span>
          </label>

          <label className="flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={showSvgLegend}
              onChange={(e) => setShowSvgLegend(e.target.checked)}
              className="accent-[#2563EB]"
            />
            <span>{isAr ? 'إظهار مفتاح الرموز داخل الرسمة' : 'Embed Symbol Legend in Chart'}</span>
          </label>

          <div className="grid grid-cols-2 gap-1.5 pt-1">
            <button
              onClick={loadGrannySymbolPreset}
              className="py-1.5 px-2 rounded border border-[#CBD5E1] text-[10px] font-medium text-[#334155] hover:bg-[#F3F6FA] flex items-center justify-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{isAr ? 'مخطط دائري' : 'Radial Demo'}</span>
            </button>
            <button
              onClick={clearSymbolChart}
              className="py-1.5 px-2 rounded border border-[#FECACA] text-[10px] font-medium text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center justify-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              <span>{isAr ? 'تفريغ' : 'Clear'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main SVG Crochet Chart Canvas */}
      <div className="flex-1 flex flex-col min-w-0 drafting-surface overflow-hidden">
        <div dir="ltr" className="flex-1 overflow-auto flex p-4 sm:p-6 overscroll-contain">
          <div className="m-auto shrink-0">
            <svg
              ref={svgRef}
              width={800}
              height={640}
              viewBox="0 0 800 640"
              xmlns="http://www.w3.org/2000/svg"
              onPointerDown={handleCanvasClick}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              className="block bg-white rounded-xl border border-[#CBD5E1] shadow-sm max-w-[92vw] md:max-w-none h-auto cursor-crosshair select-none touch-none"
            >
            <rect x={0} y={0} width={800} height={640} fill="#FFFFFF" />

            {/* Radial Guide Rings */}
            {symbolsChart.guideMode === 'radial' && (
              <g stroke="#CBD5E1" strokeWidth={1} fill="none" strokeDasharray="4 4">
                {[60, 120, 180, 240, 290].map((r, i) => (
                  <g key={r}>
                    <circle cx={400} cy={320} r={r} />
                    <text
                      x={404}
                      y={320 - r + 12}
                      fill="#94A3B8"
                      fontSize={10}
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      R{i + 1}
                    </text>
                  </g>
                ))}
                {[0, 45, 90, 135].map((deg) => {
                  const rad = (deg * Math.PI) / 180;
                  return (
                    <line
                      key={deg}
                      x1={400 - Math.cos(rad) * 295}
                      y1={320 - Math.sin(rad) * 295}
                      x2={400 + Math.cos(rad) * 295}
                      y2={320 + Math.sin(rad) * 295}
                      opacity={0.5}
                    />
                  );
                })}
              </g>
            )}

            {/* Linear Grid Guides */}
            {symbolsChart.guideMode === 'grid' && (
              <g stroke="#E2E8F0" strokeWidth={1}>
                {Array.from({ length: 34 }, (_, i) => (
                  <line key={`v_${i}`} x1={i * 24} y1={0} x2={i * 24} y2={640} />
                ))}
                {Array.from({ length: 27 }, (_, i) => (
                  <line key={`h_${i}`} x1={0} y1={i * 24} x2={800} y2={i * 24} />
                ))}
              </g>
            )}

            {/* Placed Crochet Symbol Nodes */}
            {symbolsChart.nodes.map((node: CrochetSymbolNode) => {
              const isSelected = node.id === symbolsChart.selectedNodeId;
              return (
                <g
                  key={node.id}
                  data-node-id={node.id}
                  transform={`translate(${node.x}, ${node.y}) rotate(${node.rotation})`}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    selectSymbolNode(node.id);
                    setDraggingId(node.id);
                  }}
                  className="cursor-grab active:cursor-grabbing"
                >
                  {isSelected && (
                    <circle
                      cx={0}
                      cy={0}
                      r={24}
                      fill="#2563EB"
                      fillOpacity={0.12}
                      stroke="#2563EB"
                      strokeWidth={1.5}
                      strokeDasharray="3 2"
                    />
                  )}
                  <circle cx={0} cy={0} r={20} fill="transparent" />
                  {renderCrochetSymbolGlyph(node.type, node.color)}
                </g>
              );
            })}

            {/* Embedded Magazine-Style Symbol Key Legend (Included in SVG & PNG Export!) */}
            {showSvgLegend && usedLegendItems.length > 0 && (
              <g transform="translate(16, 16)" direction="ltr">
                <rect
                  x={0}
                  y={0}
                  width={186}
                  height={30 + usedLegendItems.length * 28}
                  rx={8}
                  fill="#FFFFFF"
                  fillOpacity={0.96}
                  stroke="#CBD5E1"
                  strokeWidth={1}
                />
                <text
                  x={isAr ? 174 : 12}
                  y={19}
                  fill="#1E293B"
                  fontSize={11}
                  fontWeight={700}
                  textAnchor={isAr ? 'end' : 'start'}
                  fontFamily="IBM Plex Sans Arabic, sans-serif"
                >
                  {isAr ? 'مفتاح الرموز (CYC)' : 'Stitch Key (CYC)'}
                </text>
                {usedLegendItems.map((item, idx) => (
                  <g key={item.type} transform={`translate(0, ${42 + idx * 28})`}>
                    <g transform="translate(22, 0) scale(0.54)">
                      {renderCrochetSymbolGlyph(item.type, '#1E293B')}
                    </g>
                    <text
                      x={42}
                      y={4}
                      fill="#1E293B"
                      fontSize={10}
                      fontWeight={600}
                      textAnchor="start"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {item.code}
                    </text>
                    <text
                      x={174}
                      y={4}
                      fill="#475569"
                      fontSize={10}
                      textAnchor="end"
                      fontFamily="IBM Plex Sans Arabic, sans-serif"
                    >
                      {isAr ? item.ar : item.en}
                    </text>
                  </g>
                ))}
              </g>
            )}
          </svg>
          </div>
        </div>

        {!zenMode && (
          <div className="hidden md:flex h-9 bg-white/95 border-t border-[#D5DCE4] px-3 items-center justify-between text-[11px] text-[#475569] shrink-0">
            <span>
              {isAr
                ? 'انقر في أي مكان لإضافة الرمز النشط، اسحب للتحريك، أو استخدم مفاتيح الأسهم وDelete.'
                : 'Click anywhere to place symbol, drag to move, or use Arrow keys & Delete.'}
            </span>
            <span className="font-mono-num font-semibold text-[#1E293B]">
              {symbolsChart.nodes.length} {isAr ? 'غرزة' : 'symbols'}
            </span>
          </div>
        )}

        {/* Mobile Quick Edit Bar for Selected Symbol (Rotate / Duplicate / Delete with 1 tap!) */}
        {!zenMode && selectedNode && (
          <div
            data-testid="mobile-selected-symbol-bar"
            className="md:hidden bg-[#F8FAFC] border-t border-[#CBD5E1] px-2.5 py-1.5 flex items-center justify-between gap-1.5 shrink-0"
          >
            <span className="text-[11px] font-semibold text-[#1E293B] truncate">
              {SYMBOL_DEFS.find((d) => d.type === selectedNode.type)?.[isAr ? 'ar' : 'en']}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => updateSymbolNode(selectedNode.id, { rotation: (selectedNode.rotation - 15 + 360) % 360 })}
                className="p-1.5 rounded bg-white border border-[#CBD5E1] text-[#334155] cursor-pointer"
                title="-15°"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => updateSymbolNode(selectedNode.id, { rotation: (selectedNode.rotation + 15) % 360 })}
                className="p-1.5 rounded bg-white border border-[#CBD5E1] text-[#334155] cursor-pointer"
                title="+15°"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => updateSymbolNode(selectedNode.id, { color: activeColor })}
                className="w-6 h-6 rounded border border-black/25 cursor-pointer"
                style={{ backgroundColor: activeColor }}
                title={isAr ? 'تلوين باللون النشط' : 'Apply Active Color'}
              />
              <button
                onClick={() =>
                  addSymbolNode({
                    type: selectedNode.type,
                    x: selectedNode.x + 18,
                    y: selectedNode.y + 18,
                    rotation: selectedNode.rotation,
                    color: selectedNode.color,
                    round: selectedNode.round,
                  })
                }
                className="p-1.5 rounded bg-white border border-[#CBD5E1] text-[#2563EB] cursor-pointer"
                title={isAr ? 'تكرار' : 'Duplicate'}
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => deleteSymbolNode(selectedNode.id)}
                className="p-1.5 rounded bg-white border border-[#FECACA] text-[#DC2626] cursor-pointer"
                title={isAr ? 'حذف' : 'Delete'}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Mobile Thumb-Zone Symbol Strip */}
        {!zenMode && (
          <div
            data-testid="mobile-symbols-bar"
            className="md:hidden bg-white border-t border-[#D5DCE4] px-2 py-1.5 flex items-center gap-1.5 shrink-0"
          >
            <button
              onClick={() => setMobileColorDrawerOpen(true)}
              className="p-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] shrink-0 cursor-pointer"
              title={isAr ? 'لون الرمز' : 'Symbol Color'}
            >
              <span
                className="block w-5 h-5 rounded-full border border-black/25"
                style={{ backgroundColor: activeColor }}
              />
            </button>

            <div className="flex-1 flex items-center gap-1 overflow-x-auto">
              {SYMBOL_DEFS.slice(0, 8).map((s) => {
                const active = symbolsChart.activeSymbol === s.type;
                return (
                  <button
                    key={s.type}
                    onClick={() => setActiveSymbol(s.type)}
                    className={`p-1 rounded-lg border shrink-0 flex flex-col items-center cursor-pointer ${
                      active
                        ? 'bg-[#EFF6FF] border-[#2563EB]'
                        : 'bg-white border-[#E2E8F0]'
                    }`}
                  >
                    <svg width={24} height={22} viewBox="-20 -20 40 40">
                      {renderCrochetSymbolGlyph(s.type, active ? '#2563EB' : '#1E293B')}
                    </svg>
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setMobileToolsDrawerOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E293B] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{isAr ? 'كل الرموز' : 'All'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
