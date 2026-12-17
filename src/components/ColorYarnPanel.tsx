import React, { useMemo, useRef, useState } from 'react';
import {
  Palette,
  Sparkles,
  ImagePlus,
  Plus,
  Trash2,
  Search,
  Check,
  Wand2,
  Camera,
  X,
  Bookmark,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import {
  decomposeColor,
  DitherAlgorithm,
  findClosestCraftColors,
  generateColorHarmonies,
  getContrastingInk,
  hslToHex,
  imageFileToPixelGrid,
  normalizeHex,
  oklchToHex,
  rgbToHex,
} from '../utils/colorEngine';
import {
  ALL_BRAND_PALETTES,
  CURATED_THEME_PALETTES,
  TOTAL_CRAFT_COLOR_COUNT,
} from '../data/craftPalettes';
import { CraftBrand } from '../types/studio';

type PanelTab = 'picker' | 'yarns' | 'import';
type SliderMode = 'HSL' | 'RGB' | 'OKLCH';

export const ColorYarnPanel: React.FC = () => {
  const {
    lang,
    mode,
    activeColor,
    setActiveColor,
    userPalette,
    addToUserPalette,
    removeFromUserPalette,
    applyThemePalette,
    granny,
    toggleGrannyYarnColor,
    myYarnStash,
    addToMyYarnStash,
    removeFromMyYarnStash,
    applyMyYarnStashToGranny,
    applyImportedGrid,
    setMode,
    mobileColorDrawerOpen,
    setMobileColorDrawerOpen,
    desktopColorsOpen,
    zenMode,
  } = useStudioStore();

  const isAr = lang === 'ar';
  const [tab, setTab] = useState<PanelTab>('picker');
  const [sliderMode, setSliderMode] = useState<SliderMode>('HSL');
  const [hexDraft, setHexDraft] = useState(activeColor);
  const svPadRef = useRef<HTMLDivElement>(null);
  const [draggingSv, setDraggingSv] = useState(false);

  // Sync hexDraft when activeColor changes externally (eyedropper / swatch click)
  React.useEffect(() => {
    setHexDraft(activeColor);
  }, [activeColor]);

  // Convert activeColor to HSV (for intuitive 2D Saturation-Value touch square!)
  const hsv = useMemo(() => {
    const { r, g, b } = decomposeColor(activeColor);
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    let h = 0;
    if (d !== 0) {
      if (max === rn) h = ((gn - bn) / d) % 6;
      else if (max === gn) h = (bn - rn) / d + 2;
      else h = (rn - gn) / d + 4;
      h = Math.round(h * 60);
      if (h < 0) h += 360;
    }
    const s = max === 0 ? 0 : d / max;
    const v = max;
    return { h, s, v };
  }, [activeColor]);

  const hsvToHex = (h: number, s: number, v: number): string => {
    const c = v * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = v - c;
    let r = 0, g = 0, b = 0;
    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return rgbToHex(
      Math.round((r + m) * 255),
      Math.round((g + m) * 255),
      Math.round((b + m) * 255)
    );
  };

  const updateSvFromPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = svPadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
    handleSelectColor(hsvToHex(hsv.h, s, v));
  };

  // Craft DB filter
  const [selectedBrand, setSelectedBrand] = useState<Exclude<CraftBrand, 'Custom'>>('Alize Cotton Gold');
  const [searchQuery, setSearchQuery] = useState('');

  // Image-to-Grid state with Live Preview before applying!
  const [imgWidth, setImgWidth] = useState(32);
  const [imgHeight, setImgHeight] = useState(32);
  const [imgMaxColors, setImgMaxColors] = useState(6);
  const [imgBrand, setImgBrand] = useState<CraftBrand | 'AUTO'>('AUTO');
  const [imgDither, setImgDither] = useState<DitherAlgorithm>('nearest');
  const [importing, setImporting] = useState(false);
  const [selectedImgFile, setSelectedImgFile] = useState<File | null>(null);
  const [imgPreviewResult, setImgPreviewResult] = useState<{
    cells: (string | null)[];
    usedHexes: string[];
  } | null>(null);
  const imgPreviewCanvasRef = useRef<HTMLCanvasElement>(null);
  const imgInputRef = useRef<HTMLInputElement>(null);

  // Photo Yarn Eyedropper ("التقط لون خيطك من صورة")
  const [yarnPhotoUrl, setYarnPhotoUrl] = useState<string | null>(null);
  const yarnPhotoCanvasRef = useRef<HTMLCanvasElement>(null);
  const yarnPhotoInputRef = useRef<HTMLInputElement>(null);

  const channels = useMemo(() => decomposeColor(activeColor), [activeColor]);
  const harmonies = useMemo(() => generateColorHarmonies(activeColor), [activeColor]);
  const closestMatches = useMemo(
    () => findClosestCraftColors(activeColor, 'ALL', 3),
    [activeColor]
  );

  // Cross-brand yarn converter: best match in each major yarn/embroidery brand!
  const crossBrandMatches = useMemo(() => {
    const keyBrands: Exclude<CraftBrand, 'Custom'>[] = [
      'Alize Cotton Gold',
      'YarnArt Jeans',
      'DMC Floss',
      'Stylecraft Special DK',
      'Red Heart Super Saver',
      'Perler Beads',
    ];
    return keyBrands
      .map((brand) => {
        const best = findClosestCraftColors(activeColor, brand, 1)[0];
        return best ? { brand, ...best } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [activeColor]);

  const brandColors = useMemo(() => {
    const list = ALL_BRAND_PALETTES[selectedBrand] || [];
    if (!searchQuery.trim()) return list.slice(0, 120);
    const q = searchQuery.toLowerCase();
    return list
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.nameAr && c.nameAr.includes(searchQuery)) ||
          c.code.toLowerCase().includes(q) ||
          c.hex.toLowerCase().includes(q)
      )
      .slice(0, 120);
  }, [selectedBrand, searchQuery]);

  const handleSelectColor = (hex: string) => {
    const norm = normalizeHex(hex);
    setActiveColor(norm);
    setHexDraft(norm);
  };

  // Live re-quantize preview whenever user adjusts Width/Height/Colors/Brand/Dither!
  React.useEffect(() => {
    if (!selectedImgFile) return;
    let cancelled = false;
    setImporting(true);
    imageFileToPixelGrid(
      selectedImgFile,
      imgWidth,
      imgHeight,
      imgMaxColors,
      imgBrand,
      imgDither
    )
      .then((res) => {
        if (!cancelled) setImgPreviewResult(res);
      })
      .finally(() => {
        if (!cancelled) setImporting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedImgFile, imgWidth, imgHeight, imgMaxColors, imgBrand, imgDither]);

  // Draw live quantized preview onto preview canvas
  React.useEffect(() => {
    const c = imgPreviewCanvasRef.current;
    if (!c || !imgPreviewResult) return;
    const scale = Math.max(3, Math.floor(240 / Math.max(imgWidth, imgHeight)));
    c.width = imgWidth * scale;
    c.height = imgHeight * scale;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    for (let y = 0; y < imgHeight; y++) {
      for (let x = 0; x < imgWidth; x++) {
        ctx.fillStyle = imgPreviewResult.cells[y * imgWidth + x] || '#FFFFFF';
        ctx.fillRect(x * scale, y * scale, scale, scale);
      }
    }
  }, [imgPreviewResult, imgWidth, imgHeight]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedImgFile(file);
    e.target.value = '';
  };

  const handleApplyPreviewToGrid = () => {
    if (!imgPreviewResult) return;
    applyImportedGrid(imgWidth, imgHeight, imgPreviewResult.cells, imgPreviewResult.usedHexes);
    setMode('pixel');
  };

  const handleYarnPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setYarnPhotoUrl(url);
    const img = new Image();
    img.onload = () => {
      const c = yarnPhotoCanvasRef.current;
      if (!c) return;
      const maxW = 260;
      const scale = Math.min(1, maxW / img.width);
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      const ctx = c.getContext('2d', { willReadFrequently: true });
      ctx?.drawImage(img, 0, 0, c.width, c.height);
    };
    img.src = url;
    e.target.value = '';
  };

  const handleSampleYarnPhoto = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const c = yarnPhotoCanvasRef.current;
    if (!c) return;
    const rect = c.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * c.width);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * c.height);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    // Average 5x5 region around click for accurate yarn fiber sampling (ignores yarn texture noise!)
    const sx = Math.max(0, x - 2);
    const sy = Math.max(0, y - 2);
    const sw = Math.min(5, c.width - sx);
    const sh = Math.min(5, c.height - sy);
    const d = ctx.getImageData(sx, sy, sw, sh).data;
    let r = 0,
      g = 0,
      b = 0,
      cnt = 0;
    for (let i = 0; i < d.length; i += 4) {
      r += d[i];
      g += d[i + 1];
      b += d[i + 2];
      cnt++;
    }
    if (cnt > 0) {
      const hex = rgbToHex(Math.round(r / cnt), Math.round(g / cnt), Math.round(b / cnt));
      handleSelectColor(hex);
      addToUserPalette({ hex });
      if (mode === 'granny') toggleGrannyYarnColor(hex);
    }
  };

  return (
    <>
      {mobileColorDrawerOpen && (
        <div
          className="fixed inset-0 bg-black/35 z-40"
          onClick={() => setMobileColorDrawerOpen(false)}
        />
      )}
      <aside
        data-testid="color-yarn-panel"
        className={`${
          mobileColorDrawerOpen
            ? 'fixed inset-x-0 bottom-0 md:inset-y-12 md:inset-x-auto md:end-0 z-50 max-h-[82dvh] md:max-h-none rounded-t-2xl md:rounded-none shadow-2xl flex w-full md:w-80 border-t md:border-t-0 md:border-s'
            : desktopColorsOpen && !zenMode
              ? 'hidden lg:flex w-76 border-s'
              : 'hidden'
        } bg-white border-[#D5DCE4] flex-col h-full shrink-0 overflow-hidden`}
      >
        {/* Mobile/Tablet/Zen Bottom Sheet Handle & Header */}
        {mobileColorDrawerOpen && (
          <div className="flex flex-col gap-1.5 px-3 pt-2 pb-2 bg-white border-b border-[#E2E8F0]">
            <div className="md:hidden w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto" />
            <div className="flex items-center justify-between text-xs font-bold text-[#1E293B]">
              <span>{isAr ? 'الألوان ومكتبة الخيوط والصور' : 'Colors, Yarn DB & Image Import'}</span>
              <button
                onClick={() => setMobileColorDrawerOpen(false)}
                className="p-1.5 rounded-full bg-[#F1F5F9] text-[#334155] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      {/* Sub-Tabs */}
      <div className="grid grid-cols-3 border-b border-[#D5DCE4] bg-[#F8FAFC]">
        {[
          { id: 'picker' as PanelTab, ar: 'الألوان', en: 'Colors', icon: <Palette className="w-3.5 h-3.5" /> },
          { id: 'yarns' as PanelTab, ar: 'الخيوط والخرز', en: 'Yarn DB', icon: <Sparkles className="w-3.5 h-3.5" /> },
          { id: 'import' as PanelTab, ar: 'صورة لباترون', en: 'Img → Grid', icon: <ImagePlus className="w-3.5 h-3.5" /> },
        ].map((t) => (
          <button
            key={t.id}
            data-testid={`color-tab-${t.id}`}
            onClick={() => setTab(t.id)}
            className={`py-2.5 px-1 text-[11px] font-semibold flex items-center justify-center gap-1 border-b-2 transition-colors cursor-pointer ${
              tab === t.id
                ? 'border-[#2563EB] text-[#2563EB] bg-white'
                : 'border-transparent text-[#52637A] hover:text-[#1E293B]'
            }`}
          >
            {t.icon}
            <span>{isAr ? t.ar : t.en}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-3 space-y-4">
        {tab === 'picker' && (
          <>
            {/* Active Color Hero Bar */}
            <div className="flex items-center gap-2.5 p-2 rounded-lg border border-[#D5DCE4] bg-[#F8FAFC]">
              <div
                className="w-11 h-11 rounded-md border border-black/15 shrink-0 shadow-2xs"
                style={{ backgroundColor: activeColor }}
              />

              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-1">
                  <input
                    dir="ltr"
                    type="text"
                    value={hexDraft}
                    onChange={(e) => {
                      setHexDraft(e.target.value);
                      if (/^#[0-9A-Fa-f]{6}$/.test(e.target.value)) {
                        setActiveColor(e.target.value);
                      }
                    }}
                    onBlur={() => setHexDraft(activeColor)}
                    className="w-24 px-1.5 py-0.5 text-xs font-mono-num font-semibold border border-[#CBD5E1] rounded bg-white text-[#1E293B] text-left"
                  />
                  <button
                    onClick={() => addToUserPalette({ hex: activeColor })}
                    title={isAr ? 'إضافة للوحتي' : 'Add to Palette'}
                    className="px-2 py-0.5 text-[11px] font-medium bg-[#1E293B] text-white rounded hover:bg-[#334155] flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{isAr ? 'حفظ' : 'Save'}</span>
                  </button>
                </div>
                {closestMatches[0] && (
                  <div className="text-[10px] text-[#52637A] truncate">
                    {isAr ? 'أقرب خيط:' : 'Nearest:'}{' '}
                    <span className="font-semibold text-[#1E293B]" dir="ltr">
                      {closestMatches[0].color.brand.split(' ')[0]}{' '}
                      {closestMatches[0].color.code.startsWith('#')
                        ? closestMatches[0].color.code
                        : `#${closestMatches[0].color.code}`}
                    </span>{' '}
                    <span className="font-mono-num" dir="ltr">(ΔE {closestMatches[0].deltaE})</span>
                  </div>
                )}
              </div>
            </div>

            {/* Built-In Touch-Friendly 2D Saturation/Brightness Pad + Rainbow Hue Bar (strict LTR so zero RTL flip!) */}
            <div dir="ltr" className="space-y-2 select-none" data-testid="sv-color-pad">
              <div
                ref={svPadRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDraggingSv(true);
                  updateSvFromPointer(e);
                }}
                onPointerMove={(e) => {
                  if (draggingSv) updateSvFromPointer(e);
                }}
                onPointerUp={() => setDraggingSv(false)}
                className="relative w-full h-32 rounded-lg border border-black/15 overflow-hidden cursor-crosshair touch-none"
                style={{
                  backgroundColor: `hsl(${hsv.h}, 100%, 50%)`,
                  backgroundImage:
                    'linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)',
                }}
              >
                <div
                  className="absolute w-4 h-4 -ml-2 -mt-2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.65)] pointer-events-none"
                  style={{
                    left: `${hsv.s * 100}%`,
                    top: `${(1 - hsv.v) * 100}%`,
                    backgroundColor: activeColor,
                  }}
                />
              </div>

              {/* Direct LTR Rainbow Hue Bar synced with the 2D Pad */}
              <div className="flex items-center gap-2">
                <input
                  dir="ltr"
                  data-testid="hue-rainbow-slider"
                  type="range"
                  min={0}
                  max={360}
                  value={hsv.h}
                  onChange={(e) =>
                    handleSelectColor(hsvToHex(Number(e.target.value), Math.max(hsv.s, 0.05), Math.max(hsv.v, 0.1)))
                  }
                  className="w-full h-3.5 rounded-full appearance-none cursor-pointer accent-[#1E293B] border border-black/15"
                  style={{
                    background:
                      'linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)',
                  }}
                />
              </div>
            </div>

            {/* Full Color Space Sliders: HSL / RGB / OKLCH (ALL strictly LTR so thumb matches exact gradient color!) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#334155]">
                  {isAr ? 'ضبط اللون الدقيق' : 'Precision Sliders'}
                </span>
                <div className="flex bg-[#F1F5F9] rounded p-0.5 border border-[#E2E8F0]" dir="ltr">
                  {(['HSL', 'RGB', 'OKLCH'] as SliderMode[]).map((sm) => (
                    <button
                      key={sm}
                      onClick={() => setSliderMode(sm)}
                      className={`px-1.5 py-0.5 text-[10px] font-mono-num font-semibold rounded cursor-pointer ${
                        sliderMode === sm ? 'bg-white text-[#2563EB] shadow-2xs' : 'text-[#64748B]'
                      }`}
                    >
                      {sm}
                    </button>
                  ))}
                </div>
              </div>

              {sliderMode === 'HSL' && (
                <div className="space-y-1.5 text-[11px]" dir="ltr">
                  <SliderRow
                    label="H"
                    value={channels.h}
                    max={360}
                    suffix="°"
                    gradient="linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)"
                    onChange={(v) => handleSelectColor(hslToHex(v, channels.s, channels.l))}
                  />
                  <SliderRow
                    label="S"
                    value={channels.s}
                    max={100}
                    suffix="%"
                    gradient={`linear-gradient(to right, hsl(${channels.h}, 0%, ${channels.l}%), hsl(${channels.h}, 100%, ${channels.l}%))`}
                    onChange={(v) => handleSelectColor(hslToHex(channels.h, v, channels.l))}
                  />
                  <SliderRow
                    label="L"
                    value={channels.l}
                    max={100}
                    suffix="%"
                    gradient={`linear-gradient(to right, #000000, hsl(${channels.h}, ${channels.s}%, 50%), #ffffff)`}
                    onChange={(v) => handleSelectColor(hslToHex(channels.h, channels.s, v))}
                  />
                </div>
              )}

              {sliderMode === 'RGB' && (
                <div className="space-y-1.5 text-[11px]" dir="ltr">
                  <SliderRow
                    label="R"
                    value={channels.r}
                    max={255}
                    gradient={`linear-gradient(to right, rgb(0,${channels.g},${channels.b}), rgb(255,${channels.g},${channels.b}))`}
                    onChange={(v) => handleSelectColor(rgbToHex(v, channels.g, channels.b))}
                  />
                  <SliderRow
                    label="G"
                    value={channels.g}
                    max={255}
                    gradient={`linear-gradient(to right, rgb(${channels.r},0,${channels.b}), rgb(${channels.r},255,${channels.b}))`}
                    onChange={(v) => handleSelectColor(rgbToHex(channels.r, v, channels.b))}
                  />
                  <SliderRow
                    label="B"
                    value={channels.b}
                    max={255}
                    gradient={`linear-gradient(to right, rgb(${channels.r},${channels.g},0), rgb(${channels.r},${channels.g},255))`}
                    onChange={(v) => handleSelectColor(rgbToHex(channels.r, channels.g, v))}
                  />
                </div>
              )}

              {sliderMode === 'OKLCH' && (
                <div className="space-y-1.5 text-[11px]" dir="ltr">
                  <SliderRow
                    label="L"
                    value={Math.round(channels.okL * 100)}
                    max={100}
                    suffix="%"
                    gradient="linear-gradient(to right, #000000, #888888, #ffffff)"
                    onChange={(v) => handleSelectColor(oklchToHex(v / 100, channels.okC, channels.okH))}
                  />
                  <SliderRow
                    label="C"
                    value={Math.round(channels.okC * 100)}
                    max={37}
                    gradient={`linear-gradient(to right, ${oklchToHex(channels.okL, 0, channels.okH)}, ${oklchToHex(channels.okL, 0.3, channels.okH)})`}
                    onChange={(v) => handleSelectColor(oklchToHex(channels.okL, v / 100, channels.okH))}
                  />
                  <SliderRow
                    label="H"
                    value={channels.okH}
                    max={360}
                    suffix="°"
                    gradient="linear-gradient(to right, #ff0055, #ff8800, #aaff00, #00dd88, #0099ff, #8844ff, #ff0055)"
                    onChange={(v) => handleSelectColor(oklchToHex(channels.okL, channels.okC, v))}
                  />
                </div>
              )}
            </div>

            {/* Active Project Palette / Yarn Stash */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[#334155]">
                  {isAr ? 'لوحة المشروع ومخزون الخيوط' : 'Project Palette & Stash'}
                </span>
                <span className="text-[10px] font-mono-num text-[#64748B]">{userPalette.length}</span>
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {userPalette.map((c) => {
                  const selected = c.hex === activeColor;
                  const inGranny = granny.yarnColors.includes(c.hex);
                  return (
                    <div key={c.id} className="relative group">
                      <button
                        onClick={() => handleSelectColor(c.hex)}
                        title={`${isAr && c.nameAr ? c.nameAr : c.name} (${c.hex})`}
                        className={`w-full aspect-square rounded-md border transition-transform cursor-pointer flex items-center justify-center text-[11px] font-bold ${
                          selected
                            ? 'ring-2 ring-[#2563EB] ring-offset-1 border-black/30 scale-95'
                            : 'border-black/20 hover:scale-105'
                        }`}
                        style={{ backgroundColor: c.hex, color: getContrastingInk(c.hex) }}
                      >
                        <span className="opacity-70">{c.symbol}</span>
                      </button>

                      {/* Dedicated Granny Auto-Generator Pool Toggle (separate from active brush color!) */}
                      {mode === 'granny' && (
                        <button
                          data-testid={`granny-pool-toggle-${c.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleGrannyYarnColor(c.hex);
                          }}
                          title={
                            inGranny
                              ? isAr
                                ? 'مضمّن في التوليد التلقائي للجراني (انقر للإزالة)'
                                : 'Included in Granny auto-generator (click to remove)'
                              : isAr
                                ? 'إضافة إلى ألوان التوليد التلقائي للجراني'
                                : 'Add to Granny auto-generator pool'
                          }
                          className={`absolute -bottom-1 -start-1 w-4.5 h-4.5 rounded-full border flex items-center justify-center cursor-pointer shadow-2xs ${
                            inGranny
                              ? 'bg-[#2563EB] border-white text-white'
                              : 'bg-white border-[#CBD5E1] text-[#64748B] hover:border-[#2563EB]'
                          }`}
                        >
                          {inGranny ? <Check className="w-2.5 h-2.5" /> : <Plus className="w-2.5 h-2.5" />}
                        </button>
                      )}

                      {/* Delete Swatch (always visible on selected swatch for Touch Phones + Hover on PC!) */}
                      {userPalette.length > 2 && (
                        <button
                          data-testid={`delete-palette-color-${c.id}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            removeFromUserPalette(c.id);
                          }}
                          title={isAr ? 'حذف اللون من اللوحة' : 'Remove color from palette'}
                          className={`absolute -top-1 -end-1 w-4.5 h-4.5 rounded-full bg-white border border-[#CBD5E1] text-[#64748B] hover:text-red-600 hover:border-red-300 items-center justify-center cursor-pointer shadow-2xs ${
                            selected ? 'flex' : 'hidden group-hover:flex'
                          }`}
                        >
                          <Trash2 className="w-2.5 h-2.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              {mode === 'granny' && (
                <p className="text-[10px] text-[#52637A]">
                  {isAr
                    ? 'انقر على اللون لاختياره للرسم، واستخدم زر (+ / ✓) أسفل اللون لتضمينه بالتوليد التلقائي.'
                    : 'Click a swatch to select it for painting; use the corner (+ / ✓) badge to toggle it in auto-generation.'}
                </p>
              )}
            </div>

            {/* OKLCH Automatic Harmonies */}
            <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
              <span className="text-[11px] font-semibold text-[#334155]">
                {isAr ? 'تناسقات لونية تلقائية (OKLCH)' : 'Auto Color Harmonies'}
              </span>
              {[
                { label: isAr ? 'متكامل' : 'Complementary', list: harmonies.complementary },
                { label: isAr ? 'متجاور' : 'Analogous', list: harmonies.analogous },
                { label: isAr ? 'ثلاثي' : 'Triadic', list: harmonies.triadic },
                { label: isAr ? 'تدرجات وظلال' : 'Tints & Shades', list: harmonies.tintsShades },
              ].map((h) => (
                <div key={h.label} className="flex items-center justify-between gap-2">
                  <span className="text-[10px] text-[#52637A] w-16 shrink-0">{h.label}</span>
                  <div className="flex-1 flex gap-1">
                    {h.list.map((hex, i) => (
                      <button
                        key={`${hex}_${i}`}
                        onClick={() => handleSelectColor(hex)}
                        title={hex}
                        className="flex-1 h-5 rounded border border-black/15 cursor-pointer hover:scale-105 transition-transform"
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Curated Ready Palettes */}
            <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
              <span className="text-[11px] font-semibold text-[#334155]">
                {isAr ? 'لوحات جاهزة (تطبيق بنقرة)' : 'Curated Starter Palettes'}
              </span>
              <div className="space-y-1.5">
                {CURATED_THEME_PALETTES.map((tp) => (
                  <button
                    key={tp.id}
                    onClick={() => applyThemePalette(tp.colors)}
                    className="w-full p-1.5 rounded-md border border-[#E2E8F0] hover:border-[#2563EB] bg-[#F8FAFC] hover:bg-white text-start transition-colors cursor-pointer"
                  >
                    <div className="text-[11px] font-medium text-[#1E293B] mb-1">
                      {isAr ? tp.nameAr : tp.name}
                    </div>
                    <div className="flex h-3 rounded overflow-hidden border border-black/10">
                      {tp.colors.map((hex) => (
                        <div key={hex} className="flex-1" style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === 'yarns' && (
          <div className="space-y-3">
            {/* Database Count Badge */}
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[11px]">
              <span className="font-semibold text-[#1E3A8A]">
                {isAr ? 'قاعدة ألوان الخيوط والخرز الرسمية' : 'Official Craft Color Database'}
              </span>
              <span className="font-mono-num font-bold text-[#2563EB]">
                {TOTAL_CRAFT_COLOR_COUNT.toLocaleString()}
              </span>
            </div>

            {/* Cross-Brand Yarn Equivalent Converter (CIEDE2000 ΔE across all major brands!) */}
            <div className="p-2 rounded-lg bg-[#F4F7FA] border border-[#D5DCE4] space-y-1.5">
              <div className="text-[11px] font-semibold text-[#1E293B]">
                {isAr ? 'محوّل بدائل الخيوط بين الماركات (CIEDE2000)' : 'Cross-Brand Yarn Converter (ΔE)'}
              </div>
              <div className="space-y-1">
                {crossBrandMatches.map(({ color, deltaE }) => {
                  const qualityColor =
                    deltaE <= 3
                      ? 'text-[#0F766E] bg-[#F0FDFA] border-[#99F6E4]'
                      : deltaE <= 8
                        ? 'text-[#1D4ED8] bg-[#EFF6FF] border-[#BFDBFE]'
                        : 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]';
                  return (
                    <button
                      key={color.id}
                      onClick={() => {
                        addToUserPalette(color);
                        if (mode === 'granny') toggleGrannyYarnColor(color.hex);
                      }}
                      className="w-full flex items-center gap-2 p-1 rounded hover:bg-white text-start cursor-pointer"
                    >
                      <span
                        className="w-5 h-5 rounded border border-black/20 shrink-0"
                        style={{ backgroundColor: color.hex }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-[10px] font-semibold text-[#1E293B] truncate">
                          {color.brand}
                        </div>
                        <div className="text-[10px] text-[#64748B] truncate" dir="ltr">
                          {color.code.startsWith('#') ? color.code : `#${color.code}`} · {isAr && color.nameAr ? color.nameAr : color.name}
                        </div>
                      </div>
                      <span
                        className={`text-[9px] font-mono-num px-1.5 py-0.5 rounded border shrink-0 ${qualityColor}`}
                        dir="ltr"
                      >
                        ΔE {deltaE}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Brand Selector */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-[#334155]">
                {isAr ? 'ماركة الخيوط / التطريز / الخرز' : 'Yarn / Embroidery / Bead Brand'}
              </label>
              <select
                value={selectedBrand}
                onChange={(e) => setSelectedBrand(e.target.value as Exclude<CraftBrand, 'Custom'>)}
                className="w-full px-2 py-1.5 text-xs border border-[#CBD5E1] rounded-md bg-white text-[#1E293B]"
              >
                {Object.entries(ALL_BRAND_PALETTES).map(([brand, list]) => (
                  <option key={brand} value={brand}>
                    {brand} ({list.length})
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#64748B] absolute top-2 start-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={isAr ? 'ابحث بالاسم أو الكود (مثل 310)...' : 'Search by name or code (e.g. 310)...'}
                  className="w-full ps-8 pe-2 py-1.5 text-xs border border-[#CBD5E1] rounded-md bg-white"
                />
              </div>
            </div>

            {/* Persistent Global My Yarn Stash (IndexedDB yarnStash table — shared across ALL projects!) */}
            <div className="p-2 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#92400E] flex items-center gap-1">
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{isAr ? `مخزون خيوطي الدائم (${myYarnStash.length})` : `My Yarn Stash (${myYarnStash.length})`}</span>
                </span>
                {myYarnStash.length > 0 && (
                  <button
                    onClick={() => {
                      applyMyYarnStashToGranny();
                      setMode('granny');
                    }}
                    className="text-[10px] font-bold text-[#B45309] hover:underline cursor-pointer"
                  >
                    {isAr ? 'تطبيق بالجراني' : 'Use in Granny'}
                  </button>
                )}
              </div>
              {myYarnStash.length === 0 ? (
                <p className="text-[10px] text-[#92400E]/80">
                  {isAr
                    ? 'اضغط على أيقونة الحفظ بجانب أي خيط لحفظه في مخزونك الدائم عبر كل المشاريع.'
                    : 'Tap the bookmark icon on any yarn below to save it permanently to your stash.'}
                </p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {myYarnStash.map((y) => (
                    <div
                      key={y.hex}
                      className="inline-flex items-center gap-1 ps-1 pe-1.5 py-0.5 rounded-full bg-white border border-[#FDE68A] text-[10px]"
                    >
                      <button
                        onClick={() => handleSelectColor(y.hex)}
                        className="w-3.5 h-3.5 rounded-full border border-black/20 cursor-pointer"
                        style={{ backgroundColor: y.hex }}
                        title={`${y.brand} #${y.code}`}
                      />
                      <span className="font-mono-num text-[#1E293B]" dir="ltr">
                        {y.code}
                      </span>
                      <button
                        onClick={() => removeFromMyYarnStash(y.hex)}
                        className="text-[#94A3B8] hover:text-red-600 cursor-pointer"
                        aria-label="Remove yarn"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Swatch List */}
            <div className="space-y-1">
              {brandColors.map((c) => {
                const isSelected = activeColor === c.hex;
                const inStash = myYarnStash.some((y) => y.hex === c.hex);
                return (
                  <div
                    key={c.id}
                    className={`w-full flex items-center gap-1.5 p-1.5 rounded-md border transition-colors ${
                      isSelected
                        ? 'border-[#2563EB] bg-[#EFF6FF]'
                        : 'border-transparent hover:bg-[#F4F7FA]'
                    }`}
                  >
                    <button
                      onClick={() => {
                        addToUserPalette(c);
                        if (mode === 'granny') toggleGrannyYarnColor(c.hex);
                      }}
                      className="flex-1 flex items-center gap-2 text-start min-w-0 cursor-pointer"
                    >
                      <span
                        className="w-6 h-6 rounded border border-black/20 shrink-0"
                        style={{ backgroundColor: c.hex }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-[#1E293B] truncate">
                          {isAr && c.nameAr ? c.nameAr : c.name}
                        </div>
                        <div className="text-[10px] font-mono-num text-[#64748B]" dir="ltr">
                          {c.code.startsWith('#') ? c.code : `#${c.code}`} · {c.hex}
                        </div>
                      </div>
                    </button>
                    <button
                      onClick={() =>
                        inStash
                          ? removeFromMyYarnStash(c.hex)
                          : addToMyYarnStash({
                              hex: c.hex,
                              name: c.name,
                              nameAr: c.nameAr,
                              brand: c.brand,
                              code: c.code,
                            })
                      }
                      title={isAr ? 'حفظ في مخزون خيوطي الدائم' : 'Save to My Yarn Stash'}
                      className={`p-1 rounded cursor-pointer ${
                        inStash ? 'text-[#D97706]' : 'text-[#94A3B8] hover:text-[#D97706]'
                      }`}
                    >
                      <Bookmark className="w-3.5 h-3.5" fill={inStash ? 'currentColor' : 'none'} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'import' && (
          <div className="space-y-4">
            {/* Image-to-Grid Quantizer powered by image-q */}
            <div className="space-y-3">
              <div className="p-2.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] text-[#1E3A8A] leading-relaxed">
                {isAr
                  ? 'محرك image-q الاحترافي: حوّل أي صورة إلى باترون شبكة جاهز مع تقليل ألوان ذكي (WuQuant) ومطابقة مباشرة مع +2,500 لون خيوط وخرز.'
                  : 'Powered by image-q (WuQuant): convert any photo into an editable stitch chart snapped to 2,500+ real craft codes.'}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-[#334155] mb-1">
                    {isAr ? 'العرض (غرزة)' : 'Width (sts)'}
                  </label>
                  <input
                    type="number"
                    min={8}
                    max={100}
                    value={imgWidth}
                    onChange={(e) => setImgWidth(Number(e.target.value))}
                    className="w-full px-2 py-1 text-xs font-mono-num border border-[#CBD5E1] rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#334155] mb-1">
                    {isAr ? 'الارتفاع (سطر)' : 'Height (rows)'}
                  </label>
                  <input
                    type="number"
                    min={8}
                    max={100}
                    value={imgHeight}
                    onChange={(e) => setImgHeight(Number(e.target.value))}
                    className="w-full px-2 py-1 text-xs font-mono-num border border-[#CBD5E1] rounded"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-[11px] mb-1">
                  <span className="font-medium text-[#334155]">
                    {isAr ? 'الحد الأقصى للألوان' : 'Max Colors'}
                  </span>
                  <span className="font-mono-num font-semibold text-[#2563EB]">{imgMaxColors}</span>
                </div>
                <input
                  dir="ltr"
                  type="range"
                  min={2}
                  max={24}
                  value={imgMaxColors}
                  onChange={(e) => setImgMaxColors(Number(e.target.value))}
                  className="w-full accent-[#2563EB]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#334155] mb-1">
                  {isAr ? 'مطابقة ألوان الخيوط' : 'Snap to Craft Brand'}
                </label>
                <select
                  value={imgBrand}
                  onChange={(e) => setImgBrand(e.target.value as CraftBrand | 'AUTO')}
                  className="w-full px-2 py-1.5 text-xs border border-[#CBD5E1] rounded bg-white"
                >
                  <option value="AUTO">{isAr ? 'ألوان الصورة الأصلية (WuQuant)' : 'Auto Palette (WuQuant)'}</option>
                  {Object.keys(ALL_BRAND_PALETTES).map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-[#334155] mb-1">
                  {isAr ? 'خوارزمية التوزيع اللوني (Dithering)' : 'Dithering Algorithm'}
                </label>
                <select
                  value={imgDither}
                  onChange={(e) => setImgDither(e.target.value as DitherAlgorithm)}
                  className="w-full px-2 py-1.5 text-xs border border-[#CBD5E1] rounded bg-white"
                >
                  <option value="nearest">{isAr ? 'ألوان صافية بلا نقط (مناسب للكروشيه)' : 'Clean Solid (Best for Crochet)'}</option>
                  <option value="floyd-steinberg">Floyd-Steinberg</option>
                  <option value="atkinson">Atkinson (Retro Pixel)</option>
                  <option value="stucki">Stucki (Smooth Shading)</option>
                </select>
              </div>

              <input
                ref={imgInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageUpload}
              />

              <button
                onClick={() => imgInputRef.current?.click()}
                disabled={importing}
                className="w-full py-2 px-3 rounded-lg border border-[#2563EB] text-[#2563EB] hover:bg-[#EFF6FF] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                <ImagePlus className="w-4 h-4" />
                <span>
                  {selectedImgFile
                    ? isAr
                      ? 'تغيير الصورة المختارة'
                      : 'Change Selected Image'
                    : isAr
                      ? 'اختر صورة للمعاينة الحيّة'
                      : 'Choose Image to Preview'}
                </span>
              </button>

              {/* Live Quantized Preview before Overwriting Canvas! */}
              {imgPreviewResult && (
                <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-semibold text-[#334155]">
                    <span>{isAr ? 'معاينة النتيجة قبل الاعتماد:' : 'Live Pattern Preview:'}</span>
                    <span className="font-mono-num text-[#0F766E]">
                      {imgPreviewResult.usedHexes.length} {isAr ? 'ألوان' : 'colors'}
                    </span>
                  </div>
                  <div className="flex justify-center">
                    <canvas
                      ref={imgPreviewCanvasRef}
                      className="max-w-full rounded border border-[#CBD5E1]"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  </div>
                  <button
                    onClick={handleApplyPreviewToGrid}
                    className="w-full py-2 px-3 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Wand2 className="w-4 h-4" />
                    <span>{isAr ? 'اعتماد الباترون على اللوحة' : 'Apply Pattern to Canvas'}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Photo Yarn Color Sampler ("التقط لون خيطك من صورة") */}
            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <div className="text-[11px] font-semibold text-[#1E293B] flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>{isAr ? 'التقط ألوان خيوطك الحقيقية من صورة' : 'Sample Real Yarn Colors from Photo'}</span>
              </div>
              <p className="text-[10px] text-[#52637A] leading-relaxed">
                {isAr
                  ? 'ارفع صورة لبكرات الخيوط لديك ثم انقر على كل بكرة لإضافة لونها لمخزونك ومطابقتها مع أقرب كود عالمي.'
                  : 'Upload a photo of your yarn skeins and click each skein to sample & match its real brand code.'}
              </p>

              <input
                ref={yarnPhotoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleYarnPhotoUpload}
              />

              <button
                onClick={() => yarnPhotoInputRef.current?.click()}
                className="w-full py-2 px-3 rounded-lg border border-[#0F766E] text-[#0F766E] hover:bg-[#F0FDFA] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{isAr ? 'ارفع / صوّر خيوطك' : 'Upload / Snap Yarn Photo'}</span>
              </button>

              {yarnPhotoUrl && (
                <div className="space-y-1">
                  <canvas
                    ref={yarnPhotoCanvasRef}
                    onClick={handleSampleYarnPhoto}
                    className="w-full rounded-md border border-[#CBD5E1] cursor-crosshair"
                  />
                  <div className="text-[10px] text-center text-[#0F766E]">
                    {isAr ? 'انقر على أي خيط في الصورة لالتقاط لونه' : 'Click any yarn in the photo to sample it'}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      </aside>
    </>
  );
};

const SliderRow: React.FC<{
  label: string;
  value: number;
  max: number;
  suffix?: string;
  gradient?: string;
  onChange: (val: number) => void;
}> = ({ label, value, max, suffix = '', gradient, onChange }) => (
  <div dir="ltr" className="flex items-center gap-2">
    <span className="w-4 font-mono-num font-semibold text-[#52637A] text-left">{label}</span>
    <input
      dir="ltr"
      type="range"
      min={0}
      max={max}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="flex-1 h-2.5 rounded-lg appearance-none cursor-pointer accent-[#2563EB] border border-black/10"
      style={gradient ? { background: gradient } : { background: '#E2E8F0' }}
    />
    <span className="w-9 text-right font-mono-num text-[#334155]">
      {value}
      {suffix}
    </span>
  </div>
);
