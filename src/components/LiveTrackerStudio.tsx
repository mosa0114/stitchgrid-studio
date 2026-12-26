import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronUp,
  ChevronDown,
  CheckCircle2,
  Circle,
  Plus,
  Minus,
  RotateCcw,
  ArrowLeft,
  ArrowRight,
  Volume2,
  Copy,
  Check,
  FileDown,
  Timer,
  Play,
  Pause,
  Sun,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  generateC2CInstructions,
  generateTapestryInstructions,
} from '../utils/patternExporter';
import { GrannySquareSVG } from './GrannySquareSVG';
import { getContrastingInk } from '../utils/colorEngine';

function formatTimer(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export const LiveTrackerStudio: React.FC = () => {
  const {
    lang,
    projectTitle,
    pixelGrid,
    userPalette,
    granny,
    trackerSource,
    trackerCurrentRow,
    trackerStitchCount,
    trackerCompletedRows,
    setTrackerSource,
    setTrackerCurrentRow,
    toggleRowComplete,
    incrementStitch,
    resetStitchCounter,
    updateGridSettings,
  } = useStudioStore();

  const isAr = lang === 'ar';
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [copied, setCopied] = useState(false);
  const [timerSec, setTimerSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [keepAwake, setKeepAwake] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const [mobileView, setMobileView] = useState<'live' | 'rows'>('live');

  // Screen Wake Lock API: keeps phone screen awake while crocheting hands-free!
  useEffect(() => {
    const nav = navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
    };
    const acquire = async () => {
      if (!keepAwake || !nav.wakeLock) return;
      try {
        wakeLockRef.current = await nav.wakeLock.request('screen');
      } catch {
        // Unsupported or blocked by battery saver — ignore safely
      }
    };
    const release = async () => {
      if (wakeLockRef.current) {
        try {
          await wakeLockRef.current.release();
        } catch {
          // ignore
        }
        wakeLockRef.current = null;
      }
    };

    if (keepAwake) acquire();
    else release();

    const onVis = () => {
      if (document.visibilityState === 'visible' && keepAwake) acquire();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      release();
    };
  }, [keepAwake]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => setTimerSec((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const tapestryRows = useMemo(
    () => generateTapestryInstructions(pixelGrid, userPalette, lang),
    [pixelGrid, userPalette, lang]
  );

  const c2cRows = useMemo(
    () => generateC2CInstructions(pixelGrid, userPalette, lang),
    [pixelGrid, userPalette, lang]
  );

  const activeVariant =
    granny.variants.find((v) => v.id === granny.activeVariantId) || granny.variants[0];

  const totalSteps =
    trackerSource === 'tapestry'
      ? tapestryRows.length
      : trackerSource === 'c2c'
        ? c2cRows.length
        : activeVariant?.roundColors.length || granny.roundsCount;

  const safeCurrentRow = Math.min(Math.max(1, trackerCurrentRow), Math.max(1, totalSteps));

  const currentInstruction =
    trackerSource === 'tapestry'
      ? tapestryRows[safeCurrentRow - 1]
      : trackerSource === 'c2c'
        ? c2cRows[safeCurrentRow - 1]
        : null;

  // Compute total, completed, and remaining stitch stats + current row per-color totals
  const stitchStats = useMemo(() => {
    const rows = trackerSource === 'tapestry' ? tapestryRows : trackerSource === 'c2c' ? c2cRows : [];
    const total = rows.reduce(
      (sum, row) => sum + row.runs.reduce((rs, run) => rs + run.count, 0),
      0
    );
    const doneSet = new Set(trackerCompletedRows);
    const done = rows.reduce(
      (sum, row) =>
        doneSet.has(row.rowNumber)
          ? sum + row.runs.reduce((rs, run) => rs + run.count, 0)
          : sum,
      0
    );
    const currentRowTotals: { hex: string; label: string; count: number }[] = [];
    if (currentInstruction) {
      const map = new Map<string, { hex: string; label: string; count: number }>();
      for (const r of currentInstruction.runs) {
        const prev = map.get(r.hex);
        if (prev) prev.count += r.count;
        else map.set(r.hex, { hex: r.hex, label: r.label, count: r.count });
      }
      currentRowTotals.push(...map.values());
    }
    return { total, done, remaining: Math.max(0, total - done), currentRowTotals };
  }, [trackerSource, tapestryRows, c2cRows, trackerCompletedRows, currentInstruction]);

  const speakCurrentRow = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    let text = '';
    if (trackerSource === 'granny' && activeVariant) {
      const rNum = safeCurrentRow;
      const isHex = granny.motifStyle === 'hexagon';
      const cornersAr = isHex ? 'ست مرات' : 'أربع مرات';
      const cornersEn = isHex ? 'six times' : 'four times';
      text = isAr
        ? rNum === 1
          ? `الدور الأول: حلقة سحرية، 3 عمود بلفة و2 سلسلة ${cornersAr}.`
          : `الدور ${rNum}: في كل زاوية (${isHex ? '6 زوايا' : '4 زوايا'}) 3 عمود و2 سلسلة و3 عمود، وفي كل فراغ جانبي 3 عمود.`
        : rNum === 1
          ? `Round 1: Magic ring, work 3 double crochet and chain 2 ${cornersEn}.`
          : `Round ${rNum}: Work 3 double crochet, chain 2, 3 double crochet in each of the ${isHex ? 6 : 4} corners, and 3 double crochet in each side space.`;
    } else if (currentInstruction) {
      const parts = currentInstruction.runs.map((r) => `${r.count} ${r.label}`).join(isAr ? '، ثم ' : ', then ');
      text = isAr
        ? `السطر ${currentInstruction.rowNumber}: ${parts}`
        : `Row ${currentInstruction.rowNumber}: ${parts}`;
    }
    if (!text) return;
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = isAr ? 'ar-SA' : 'en-US';
    utter.rate = 0.95;
    window.speechSynthesis.speak(utter);
  }, [trackerSource, activeVariant, granny.motifStyle, safeCurrentRow, currentInstruction, isAr]);

  useEffect(() => {
    if (autoSpeak) speakCurrentRow();
  }, [safeCurrentRow, autoSpeak, speakCurrentRow]);

  const buildFullWrittenText = () => {
    const lines: string[] = [
      `${projectTitle} — E∞M`,
      '='.repeat(40),
    ];
    if (trackerSource === 'granny' && activeVariant) {
      const sides = granny.motifStyle === 'hexagon' ? 6 : 4;
      lines.push(
        isAr
          ? `باترون ${sides === 6 ? 'سداسي' : 'مربع'} الجراني (${activeVariant.name}):`
          : `Granny ${sides === 6 ? 'Hexagon' : 'Square'} Pattern (${activeVariant.name}):`
      );
      activeVariant.roundColors.forEach((hex, idx) => {
        const r = idx + 1;
        lines.push(
          isAr
            ? `الدور ${r} (${hex}): ${r === 1 ? `حلقة سحرية (3 عمود، 2 سلسلة) × ${sides}` : `في الزوايا الـ ${sides} (3 عمود، 2 سلسلة، 3 عمود)، وفي الجوانب (3 عمود) — ${r * sides} مجموعات`}`
            : `Round ${r} (${hex}): ${r === 1 ? `Magic ring (3 dc, ch 2) x ${sides}` : `In ${sides} corners (3 dc, ch 2, 3 dc), sides (3 dc) — ${r * sides} clusters`}`
        );
      });
    } else {
      const rows = trackerSource === 'tapestry' ? tapestryRows : c2cRows;
      lines.push(
        trackerSource === 'tapestry'
          ? isAr
            ? `باترون تابستري كروشيه (${pixelGrid.width} × ${pixelGrid.height}):`
            : `Tapestry Crochet Pattern (${pixelGrid.width} x ${pixelGrid.height}):`
          : isAr
            ? `باترون C2C قطري (${pixelGrid.width} × ${pixelGrid.height}):`
            : `C2C Diagonal Pattern (${pixelGrid.width} x ${pixelGrid.height}):`
      );
      rows.forEach((r) => {
        const dirLabel = r.direction === 'RTL' ? (isAr ? 'يمين←يسار' : 'R→L') : (isAr ? 'يسار←يمين' : 'L→R');
        const runsTxt = r.runs.map((run) => `${run.count} ${run.label}`).join('، ');
        lines.push(`${isAr ? 'سطر' : 'Row'} ${r.rowNumber} [${r.side} | ${dirLabel}]: ${runsTxt}`);
      });
    }
    return lines.join('\n');
  };

  const handleCopyWritten = async () => {
    try {
      await navigator.clipboard.writeText(buildFullWrittenText());
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in headless environments
    }
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([buildFullWrittenText()], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stitchgrid-${trackerSource}-pattern.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        incrementStitch(1);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setTrackerCurrentRow(Math.min(totalSteps, safeCurrentRow + 1));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setTrackerCurrentRow(Math.max(1, safeCurrentRow - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [incrementStitch, setTrackerCurrentRow, safeCurrentRow, totalSteps]);

  const progressPct = Math.round((trackerCompletedRows.length / Math.max(1, totalSteps)) * 100);

  return (
    <div className="flex-1 flex flex-col md:flex-row min-w-0 h-full overflow-hidden">
      {/* Mobile Sub-Tab Switcher: Clean Fullscreen Focus vs Full Row List */}
      <div className="md:hidden bg-white border-b border-[#D5DCE4] p-2 flex items-center justify-between gap-2 shrink-0">
        <div className="grid grid-cols-2 flex-1 bg-[#F1F5F9] p-0.5 rounded-lg border border-[#E2E8F0]">
          <button
            onClick={() => setMobileView('live')}
            className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              mobileView === 'live' ? 'bg-white text-[#0F766E] shadow-2xs' : 'text-[#52637A]'
            }`}
          >
            {isAr ? 'المعاينة والعدّاد' : 'Live & Counter'}
          </button>
          <button
            onClick={() => setMobileView('rows')}
            className={`py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              mobileView === 'rows' ? 'bg-white text-[#0F766E] shadow-2xs' : 'text-[#52637A]'
            }`}
          >
            {isAr ? `كل السطور (${totalSteps})` : `All Rows (${totalSteps})`}
          </button>
        </div>
        <select
          value={trackerSource}
          onChange={(e) => setTrackerSource(e.target.value as 'tapestry' | 'c2c' | 'granny')}
          className="px-2 py-1.5 text-xs font-semibold border border-[#CBD5E1] rounded-lg bg-white text-[#1E293B]"
        >
          <option value="tapestry">{isAr ? 'تابستري' : 'Tapestry'}</option>
          <option value="c2c">C2C</option>
          <option value="granny">{isAr ? 'جراني' : 'Granny'}</option>
        </select>
      </div>

      {/* Left: Interactive Row-by-Row Written Instructions */}
      <aside
        className={`${
          mobileView === 'rows' ? 'flex flex-1' : 'hidden'
        } md:flex md:flex-none md:w-88 h-full bg-white md:border-e border-[#D5DCE4] flex-col shrink-0 overflow-hidden`}
      >
        <div className="p-3 border-b border-[#D5DCE4] space-y-2.5">
          <div className="grid grid-cols-3 gap-1 bg-[#F1F5F9] p-1 rounded-md border border-[#E2E8F0]">
            {[
              { id: 'tapestry' as const, ar: 'تابستري', en: 'Tapestry' },
              { id: 'c2c' as const, ar: 'قطري C2C', en: 'C2C Diag' },
              { id: 'granny' as const, ar: 'مربع جراني', en: 'Granny' },
            ].map((src) => (
              <button
                key={src.id}
                onClick={() => setTrackerSource(src.id)}
                className={`py-1 text-[11px] font-semibold rounded cursor-pointer ${
                  trackerSource === src.id
                    ? 'bg-white text-[#0F766E] shadow-2xs'
                    : 'text-[#52637A] hover:text-[#1E293B]'
                }`}
              >
                {isAr ? src.ar : src.en}
              </button>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-[#1E293B]">
                {isAr ? 'نسبة الإنجاز' : 'Progress'}:{' '}
                <span className="font-mono-num text-[#0F766E]">{progressPct}%</span>
              </span>
              <div className="flex items-center gap-2">
                <label className="flex items-center gap-1 text-[10px] text-[#52637A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pixelGrid.settings.leftHanded}
                    onChange={(e) => updateGridSettings({ leftHanded: e.target.checked })}
                    className="accent-[#0F766E]"
                  />
                  <span>{isAr ? 'أعسر' : 'LH'}</span>
                </label>
                <button
                  onClick={handleCopyWritten}
                  title={isAr ? 'نسخ التعليمات المكتوبة' : 'Copy Written Pattern'}
                  className="px-1.5 py-0.5 rounded border border-[#CBD5E1] hover:bg-[#F3F6FA] text-[10px] font-medium flex items-center gap-1 cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-[#0F766E]" /> : <Copy className="w-3 h-3" />}
                  <span>{isAr ? (copied ? 'تم النسخ' : 'نسخ') : copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  onClick={handleDownloadTxt}
                  title={isAr ? 'تنزيل الباترون المكتوب (.txt)' : 'Download Written Pattern (.txt)'}
                  className="p-1 rounded border border-[#CBD5E1] hover:bg-[#F3F6FA] cursor-pointer"
                >
                  <FileDown className="w-3 h-3" />
                </button>
              </div>
            </div>
            <div className="h-2 bg-[#E2E8F0] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F766E] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Written Instructions List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
          {trackerSource !== 'granny' &&
            (trackerSource === 'tapestry' ? tapestryRows : c2cRows).map((row) => {
              const isCurrent = row.rowNumber === safeCurrentRow;
              const isDone = trackerCompletedRows.includes(row.rowNumber);
              return (
                <div
                  key={row.rowNumber}
                  onClick={() => setTrackerCurrentRow(row.rowNumber)}
                  className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[#F0FDFA] border-[#0F766E] ring-1 ring-[#0F766E]'
                      : isDone
                        ? 'bg-[#F8FAFC] border-[#E2E8F0] opacity-65'
                        : 'bg-white border-[#E2E8F0] hover:border-[#94A3B8]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRowComplete(row.rowNumber);
                        }}
                        className="text-[#0F766E] cursor-pointer"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#94A3B8]" />
                        )}
                      </button>
                      <span className="text-xs font-bold text-[#1E293B] font-mono-num">
                        {isAr ? `سطر ${row.rowNumber}` : `Row ${row.rowNumber}`}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E2E8F0] text-[#334155] font-mono-num">
                        {row.side}
                      </span>
                    </div>

                    <span className="text-[10px] text-[#52637A] flex items-center gap-0.5 font-mono-num">
                      {row.direction === 'RTL' ? (
                        <>
                          <ArrowLeft className="w-3 h-3" />
                          <span>{isAr ? 'يمين ← يسار' : 'R → L'}</span>
                        </>
                      ) : (
                        <>
                          <ArrowRight className="w-3 h-3" />
                          <span>{isAr ? 'يسار ← يمين' : 'L → R'}</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {row.runs.map((run, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[11px] font-medium border border-black/15"
                        style={{
                          backgroundColor: run.hex,
                          color: getContrastingInk(run.hex),
                        }}
                      >
                        <strong className="font-mono-num">{run.count}</strong>
                        <span className="text-[10px] opacity-90 truncate max-w-20">
                          {run.label}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}

          {trackerSource === 'granny' &&
            activeVariant &&
            activeVariant.roundColors.map((hex, idx) => {
              const rNum = idx + 1;
              const isCurrent = rNum === safeCurrentRow;
              const isDone = trackerCompletedRows.includes(rNum);
              const sides = granny.motifStyle === 'hexagon' ? 6 : 4;
              const totalClusters = rNum * sides;
              return (
                <div
                  key={rNum}
                  onClick={() => setTrackerCurrentRow(rNum)}
                  className={`p-2.5 rounded-lg border cursor-pointer ${
                    isCurrent
                      ? 'bg-[#F0FDFA] border-[#0F766E] ring-1 ring-[#0F766E]'
                      : 'bg-white border-[#E2E8F0]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleRowComplete(rNum);
                        }}
                        className="text-[#0F766E] cursor-pointer"
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <Circle className="w-4 h-4 text-[#94A3B8]" />
                        )}
                      </button>
                      <span className="text-xs font-bold text-[#1E293B]">
                        {isAr ? `الدور ${rNum}` : `Round ${rNum}`}
                      </span>
                    </div>
                    <span
                      dir="ltr"
                      className="px-2 py-0.5 rounded text-[10px] font-mono-num border border-black/15"
                      style={{ backgroundColor: hex, color: getContrastingInk(hex) }}
                    >
                      {hex}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#475569] leading-relaxed">
                    {rNum === 1
                      ? isAr
                        ? `حلقة سحرية: (3 عمود بلفة، 2 سلسلة) × ${sides} مرات، أغلق بمنزلقة.`
                        : `Magic ring: (3 dc, ch 2) × ${sides} times, join with sl st.`
                      : isAr
                        ? `في كل زاوية (${sides} زوايا): (3 عمود، 2 سلسلة، 3 عمود)، وفي كل فراغ جانبي (3 عمود) — إجمالي ${totalClusters} مجموعات.`
                        : `In each of the ${sides} corners work (3 dc, ch 2, 3 dc), in each side space work (3 dc) — ${totalClusters} total clusters.`}
                  </p>
                </div>
              );
            })}
        </div>
      </aside>

      {/* Center Stage: Live Spotlight Visual + Voice Readout + Timer + Hands-Free Counter */}
      <div
        className={`${
          mobileView === 'live' ? 'flex' : 'hidden'
        } md:flex flex-1 flex-col min-w-0 drafting-surface overflow-hidden`}
      >
        <div className="bg-white border-b border-[#D5DCE4] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setTrackerCurrentRow(Math.max(1, safeCurrentRow - 1))}
              className="p-1.5 rounded-md border border-[#CBD5E1] hover:bg-[#F3F6FA] cursor-pointer"
              title="Previous Row (ArrowDown)"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            <div className="px-3 py-1 rounded-md bg-[#0F766E] text-white text-xs font-bold font-mono-num">
              {trackerSource === 'granny'
                ? isAr
                  ? `الدور ${safeCurrentRow} / ${totalSteps}`
                  : `Round ${safeCurrentRow} / ${totalSteps}`
                : isAr
                  ? `السطر ${safeCurrentRow} / ${totalSteps}`
                  : `Row ${safeCurrentRow} / ${totalSteps}`}
            </div>
            <button
              onClick={() => setTrackerCurrentRow(Math.min(totalSteps, safeCurrentRow + 1))}
              className="p-1.5 rounded-md border border-[#CBD5E1] hover:bg-[#F3F6FA] cursor-pointer"
              title="Next Row (ArrowUp)"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                toggleRowComplete(safeCurrentRow);
                if (safeCurrentRow < totalSteps) setTrackerCurrentRow(safeCurrentRow + 1);
                resetStitchCounter();
              }}
              className="px-2.5 py-1.5 rounded-md bg-[#1E293B] hover:bg-[#334155] text-white text-xs font-semibold cursor-pointer"
            >
              {isAr ? 'إنهاء والانتقال للتالي' : 'Complete & Next'}
            </button>

            {/* Voice Readout Button */}
            <button
              onClick={speakCurrentRow}
              className="px-2.5 py-1.5 rounded-md border border-[#2563EB] text-[#2563EB] hover:bg-[#EFF6FF] text-xs font-semibold flex items-center gap-1 cursor-pointer"
              title={isAr ? 'قراءة السطر الحالي صوتياً' : 'Speak current row aloud'}
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'قراءة صوتية' : 'Speak'}</span>
            </button>
            <label className="flex items-center gap-1 text-[10px] text-[#52637A] cursor-pointer">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => setAutoSpeak(e.target.checked)}
                className="accent-[#2563EB]"
              />
              <span>{isAr ? 'تلقائي' : 'Auto'}</span>
            </label>

            {/* Keep Screen Awake (Screen Wake Lock API — essential for hands-free phone crafting!) */}
            <button
              data-testid="wake-lock-toggle-btn"
              onClick={() => setKeepAwake((v) => !v)}
              className={`px-2 py-1.5 rounded-md border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                keepAwake
                  ? 'bg-[#FEF3C7] border-[#F59E0B] text-[#B45309]'
                  : 'bg-white border-[#CBD5E1] text-[#475569] hover:bg-[#F8FAFC]'
              }`}
              title={
                isAr
                  ? 'منع انطفاء شاشة الهاتف تلقائياً أثناء الحياكة'
                  : 'Keep phone screen awake while crocheting'
              }
            >
              <Sun className="w-3.5 h-3.5" />
              <span>{isAr ? (keepAwake ? 'الشاشة مضيئة ✓' : 'إبقاء الشاشة مضيئة') : keepAwake ? 'Awake ✓' : 'Keep Awake'}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Project Session Timer */}
            <div className="flex items-center gap-1.5 bg-[#F8FAFC] px-2.5 py-1 rounded-lg border border-[#CBD5E1]">
              <Timer className="w-3.5 h-3.5 text-[#52637A]" />
              <span className="font-mono-num text-xs font-semibold text-[#1E293B]" dir="ltr">
                {formatTimer(timerSec)}
              </span>
              <button
                onClick={() => setTimerRunning((v) => !v)}
                className="p-1 rounded hover:bg-[#E2E8F0] text-[#2563EB] cursor-pointer"
                title={timerRunning ? 'Pause' : 'Start'}
              >
                {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
              {timerSec > 0 && (
                <button
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSec(0);
                  }}
                  className="p-1 text-[#64748B] hover:text-[#1E293B] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Big Tap / Spacebar Stitch Counter */}
            <div className="flex items-center gap-1.5 bg-[#F8FAFC] px-2.5 py-1 rounded-lg border border-[#CBD5E1]">
              <span className="text-[11px] font-medium text-[#52637A]">
                {isAr ? 'غرز' : 'Stitches'}
                <span className="hidden sm:inline"> (Space)</span>:
              </span>
              <button
                onClick={() => incrementStitch(-1)}
                className="w-6 h-6 rounded bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] flex items-center justify-center cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="w-8 text-center text-sm font-bold font-mono-num text-[#0F766E]">
                {trackerStitchCount}
              </span>
              <button
                onClick={() => incrementStitch(1)}
                className="px-3 h-8 sm:w-7 sm:h-7 sm:px-0 rounded bg-[#0F766E] text-white hover:bg-[#115E59] flex items-center justify-center gap-1 font-bold text-xs cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="sm:hidden">1</span>
              </button>
              <button
                onClick={resetStitchCounter}
                className="p-1 text-[#64748B] hover:text-[#1E293B] cursor-pointer"
                title="Reset"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>

        {/* Visual Spotlight Preview */}
        <div dir="ltr" className="flex-1 overflow-auto flex p-4 sm:p-5 overscroll-contain">
          <div className="m-auto shrink-0 flex flex-col items-center gap-4 max-w-full" dir={isAr ? 'rtl' : 'ltr'}>
          {trackerSource === 'granny' && activeVariant ? (
            <div className="bg-white p-6 rounded-xl border border-[#CBD5E1] shadow-sm flex flex-col items-center gap-3">
              <svg width={280} height={280} viewBox="0 0 280 280">
                <GrannySquareSVG
                  roundColors={activeVariant.roundColors.slice(0, safeCurrentRow)}
                  motifStyle={granny.motifStyle}
                  renderMode={granny.renderMode}
                  size={280}
                />
              </svg>
              <div className="text-xs font-semibold text-[#1E293B]">
                {isAr
                  ? `معاينة تراكمية حتى الدور ${safeCurrentRow} من ${activeVariant.name}`
                  : `Progressive preview up to Round ${safeCurrentRow} of ${activeVariant.name}`}
              </div>
            </div>
          ) : (
            <div className="bg-white p-4 rounded-xl border border-[#CBD5E1] shadow-sm max-w-full overflow-auto">
              <SpotlightGridSVG
                width={pixelGrid.width}
                height={pixelGrid.height}
                cells={pixelGrid.cells}
                backgroundColor={pixelGrid.backgroundColor}
                bottomUp={pixelGrid.settings.bottomUpNumbers}
                leftHanded={pixelGrid.settings.leftHanded}
                activeRow={safeCurrentRow}
                mode={trackerSource === 'c2c' ? 'c2c' : 'tapestry'}
              />
            </div>
          )}

          {currentInstruction && (
            <div className="bg-white px-4 py-3 rounded-xl border border-[#0F766E]/40 shadow-xs max-w-2xl w-full space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-semibold text-[#0F766E]">
                  {isAr
                    ? `تعليمات السطر ${currentInstruction.rowNumber} (${currentInstruction.direction === 'RTL' ? 'من اليمين لليسار' : 'من اليسار لليمين'}):`
                    : `Row ${currentInstruction.rowNumber} Instructions (${currentInstruction.direction}):`}
                </div>
                {stitchStats.total > 0 && (
                  <div
                    data-testid="tracker-stitch-stats"
                    className="flex items-center gap-2 text-[10px] font-mono-num text-[#475569]"
                  >
                    <span className="px-1.5 py-0.5 rounded bg-[#F0FDFA] text-[#0F766E] font-semibold">
                      {isAr ? `منجز: ${stitchStats.done}` : `Done: ${stitchStats.done}`}
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#334155] font-semibold">
                      {isAr ? `متبقي: ${stitchStats.remaining}` : `Left: ${stitchStats.remaining}`}
                    </span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {currentInstruction.runs.map((run, i) => (
                  <div
                    key={i}
                    className="px-2.5 py-1 rounded-md text-xs font-bold border border-black/15 flex items-center gap-1.5"
                    style={{ backgroundColor: run.hex, color: getContrastingInk(run.hex) }}
                  >
                    <span className="font-mono-num text-sm">{run.count}</span>
                    <span className="font-normal">{run.label}</span>
                  </div>
                ))}
              </div>
              {stitchStats.currentRowTotals.length > 0 && (
                <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center gap-1.5 text-[10px] text-[#52637A]">
                  <span className="font-semibold">
                    {isAr ? 'مجموع ألوان هذا السطر:' : 'Row color totals:'}
                  </span>
                  {stitchStats.currentRowTotals.map((ct) => (
                    <span
                      key={ct.hex}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] font-mono-num"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs border border-black/20"
                        style={{ backgroundColor: ct.hex }}
                      />
                      <span>
                        {ct.count} {ct.label}
                      </span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
};

const SpotlightGridSVG: React.FC<{
  width: number;
  height: number;
  cells: (string | null)[];
  backgroundColor: string;
  bottomUp: boolean;
  leftHanded: boolean;
  activeRow: number;
  mode: 'tapestry' | 'c2c';
}> = ({ width, height, cells, backgroundColor, bottomUp, leftHanded, activeRow, mode }) => {
  const cellPx = Math.max(10, Math.min(20, Math.floor(500 / Math.max(width, height))));
  const svgW = width * cellPx;
  const svgH = height * cellPx;

  return (
    <svg width={svgW} height={svgH} viewBox={`0 0 ${svgW} ${svgH}`} className="max-w-full h-auto block">
      {cells.map((c, idx) => {
        const x = idx % width;
        const y = Math.floor(idx / width);
        const hex = c || backgroundColor;

        let isHighlighted = false;
        if (mode === 'tapestry') {
          const rowNum = bottomUp ? height - y : y + 1;
          isHighlighted = rowNum === activeRow;
        } else {
          const colDist = leftHanded ? x : width - 1 - x;
          const diag = colDist + (height - 1 - y) + 1;
          isHighlighted = diag === activeRow;
        }

        return (
          <rect
            key={idx}
            x={x * cellPx}
            y={y * cellPx}
            width={cellPx}
            height={cellPx}
            fill={hex}
            stroke={isHighlighted ? '#0F766E' : '#334155'}
            strokeWidth={isHighlighted ? 1.5 : 0.45}
            opacity={isHighlighted ? 1 : 0.28}
          />
        );
      })}
    </svg>
  );
};
