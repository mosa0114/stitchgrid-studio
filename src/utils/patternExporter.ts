import {
  GrannyProjectState,
  Language,
  PixelGridState,
  UniversalColor,
} from '../types/studio';
import { findClosestCraftColors, getContrastingInk } from './colorEngine';
import { estimateGrannyYarnUsage } from './grannyEngine';

export interface RLERun {
  hex: string;
  count: number;
  label: string;
}

export interface WrittenRowInstruction {
  rowNumber: number;
  direction: 'RTL' | 'LTR';
  side: 'RS' | 'WS';
  runs: RLERun[];
}

function resolveColorLabel(hex: string, palette: UniversalColor[], lang: Language): string {
  const found = palette.find((c) => c.hex.toUpperCase() === hex.toUpperCase());
  if (found) {
    return lang === 'ar' && found.nameAr ? found.nameAr : found.name;
  }
  const closest = findClosestCraftColors(hex, 'ALL', 1)[0];
  if (closest && closest.deltaE < 12) {
    return lang === 'ar' && closest.color.nameAr
      ? `${closest.color.nameAr} (${closest.color.code})`
      : `${closest.color.name} (${closest.color.code})`;
  }
  return hex.toUpperCase();
}

export function generateTapestryInstructions(
  grid: PixelGridState,
  palette: UniversalColor[],
  lang: Language
): WrittenRowInstruction[] {
  const rows: WrittenRowInstruction[] = [];
  const { width, height, cells, backgroundColor, settings } = grid;

  for (let rowIdx = 0; rowIdx < height; rowIdx++) {
    const y = settings.bottomUpNumbers ? height - 1 - rowIdx : rowIdx;
    const isRightSide = rowIdx % 2 === 0;
    const readRTL = settings.leftHanded ? !isRightSide : isRightSide;

    const runs: RLERun[] = [];
    for (let step = 0; step < width; step++) {
      const x = readRTL ? width - 1 - step : step;
      const hex = (cells[y * width + x] || backgroundColor).toUpperCase();
      if (runs.length > 0 && runs[runs.length - 1].hex === hex) {
        runs[runs.length - 1].count += 1;
      } else {
        runs.push({ hex, count: 1, label: resolveColorLabel(hex, palette, lang) });
      }
    }

    rows.push({
      rowNumber: rowIdx + 1,
      direction: readRTL ? 'RTL' : 'LTR',
      side: isRightSide ? 'RS' : 'WS',
      runs,
    });
  }

  return rows;
}

export function generateC2CInstructions(
  grid: PixelGridState,
  palette: UniversalColor[],
  lang: Language
): WrittenRowInstruction[] {
  const { width, height, cells, backgroundColor, settings } = grid;
  const totalDiags = width + height - 1;
  const result: WrittenRowInstruction[] = [];
  const lh = Boolean(settings.leftHanded);

  for (let d = 0; d < totalDiags; d++) {
    const coords: [number, number][] = [];
    for (let r = 0; r <= d; r++) {
      const c = d - r;
      if (c < width && r < height) {
        const x = lh ? c : width - 1 - c;
        const y = height - 1 - r;
        coords.push([x, y]);
      }
    }
    if (d % 2 === 1) coords.reverse();

    const runs: RLERun[] = [];
    for (const [x, y] of coords) {
      const hex = (cells[y * width + x] || backgroundColor).toUpperCase();
      if (runs.length > 0 && runs[runs.length - 1].hex === hex) {
        runs[runs.length - 1].count += 1;
      } else {
        runs.push({ hex, count: 1, label: resolveColorLabel(hex, palette, lang) });
      }
    }

    const isEven = d % 2 === 0;
    const readRTL = lh ? !isEven : isEven;
    result.push({
      rowNumber: d + 1,
      direction: readRTL ? 'RTL' : 'LTR',
      side: isEven ? 'RS' : 'WS',
      runs,
    });
  }

  return result;
}

function renderLegendSheetToDataURL(
  heading: string,
  subtitle: string,
  rows: { swatch?: string; primary: string; secondary: string }[],
  lang: Language
): { dataUrl: string; width: number; height: number } {
  const c = document.createElement('canvas');
  const W = 1240;
  const rowH = 52;
  const H = Math.max(420, 180 + rows.length * rowH);
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const isRtl = lang === 'ar';

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  ctx.direction = isRtl ? 'rtl' : 'ltr';
  ctx.textAlign = isRtl ? 'right' : 'left';

  const padX = isRtl ? W - 48 : 48;
  ctx.fillStyle = '#1E293B';
  ctx.font = '700 30px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(heading, padX, 62);

  ctx.fillStyle = '#52637A';
  ctx.font = '500 19px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(subtitle, padX, 98);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 122);
  ctx.lineTo(W - 48, 122);
  ctx.stroke();

  rows.forEach((r, idx) => {
    const y = 162 + idx * rowH;
    let textX = padX;
    if (r.swatch) {
      const swX = isRtl ? W - 92 : 48;
      ctx.fillStyle = r.swatch;
      ctx.fillRect(swX, y - 22, 42, 30);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(swX, y - 22, 42, 30);
      textX = isRtl ? W - 110 : 108;
    }

    ctx.fillStyle = '#1E293B';
    ctx.font = '600 20px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(r.primary.slice(0, 68), textX, y);

    if (r.secondary) {
      ctx.fillStyle = '#475569';
      ctx.font = '500 17px "IBM Plex Mono", "IBM Plex Sans Arabic", monospace';
      ctx.textAlign = isRtl ? 'left' : 'right';
      ctx.fillText(r.secondary, isRtl ? 48 : W - 48, y);
      ctx.textAlign = isRtl ? 'right' : 'left';
    }
  });

  return { dataUrl: c.toDataURL('image/png'), width: W, height: H };
}

export function exportPixelGridToCanvas(
  grid: PixelGridState,
  palette: UniversalColor[],
  cellSize = 28,
  options?: { forceNoGrid?: boolean }
): HTMLCanvasElement {
  const { width, height, cells, backgroundColor, settings, softStrokes } = grid;
  const showGrid = options?.forceNoGrid ? false : settings.showGrid && settings.previewStyle !== 'clean';
  const showNumbers = options?.forceNoGrid ? false : settings.showNumbers && settings.previewStyle !== 'clean';
  const margin = showNumbers ? 36 : 12;
  const cellW = cellSize;
  const cellH = Math.round(cellSize * settings.cellAspectRatio);

  const canvas = document.createElement('canvas');
  canvas.width = width * cellW + margin * 2;
  canvas.height = height * cellH + margin * 2;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const hex = cells[y * width + x] || backgroundColor;
      const px = margin + x * cellW;
      const py = margin + y * cellH;

      if (settings.previewStyle === 'crossStitch') {
        ctx.fillStyle = '#FAF8F5';
        ctx.fillRect(px, py, cellW, cellH);
        if (hex.toUpperCase() !== backgroundColor.toUpperCase()) {
          ctx.strokeStyle = hex;
          ctx.lineWidth = Math.max(2, cellW * 0.22);
          ctx.lineCap = 'round';
          const pad = cellW * 0.2;
          ctx.beginPath();
          ctx.moveTo(px + pad, py + pad);
          ctx.lineTo(px + cellW - pad, py + cellH - pad);
          ctx.moveTo(px + cellW - pad, py + pad);
          ctx.lineTo(px + pad, py + cellH - pad);
          ctx.stroke();
        }
      } else if (settings.previewStyle === 'perlerBeads') {
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(px, py, cellW, cellH);
        const r = Math.min(cellW, cellH) * 0.44;
        ctx.beginPath();
        ctx.arc(px + cellW / 2, py + cellH / 2, r, 0, Math.PI * 2);
        ctx.fillStyle = hex;
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(px + cellW / 2, py + cellH / 2, r * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = '#F8FAFC';
        ctx.fill();
      } else {
        ctx.fillStyle = hex;
        ctx.fillRect(px, py, cellW, cellH);
      }

      if (settings.showSymbols && !options?.forceNoGrid && settings.previewStyle === 'grid') {
        const matched = palette.find((c) => c.hex.toUpperCase() === hex.toUpperCase());
        if (matched && hex.toUpperCase() !== backgroundColor.toUpperCase()) {
          // P0 FIX: High-contrast ink (white on dark cells, dark on light cells!)
          ctx.fillStyle = getContrastingInk(hex);
          ctx.font = `700 ${Math.max(10, Math.floor(cellSize * 0.48))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(matched.symbol, px + cellW / 2, py + cellH / 2);
        }
      }
    }
  }

  const drawSoftStrokes = (zOrder: 'belowGrid' | 'aboveGrid') => {
    if (!settings.showSoftLayer) return;
    for (const stroke of softStrokes) {
      if (stroke.zOrder !== zOrder || stroke.points.length === 0) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(margin, margin, width * cellW, height * cellH);
      ctx.clip();
      ctx.globalAlpha = stroke.opacity;
      if (stroke.blur > 0) {
        ctx.filter = `blur(${stroke.blur * (cellSize / 20)}px)`;
      }
      ctx.strokeStyle = stroke.color;
      ctx.fillStyle = stroke.color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = stroke.size * cellW;
      ctx.beginPath();
      if (stroke.points.length === 1) {
        ctx.arc(
          margin + stroke.points[0].x * cellW,
          margin + stroke.points[0].y * cellH,
          (stroke.size * cellW) / 2,
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else {
        ctx.moveTo(margin + stroke.points[0].x * cellW, margin + stroke.points[0].y * cellH);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(margin + stroke.points[i].x * cellW, margin + stroke.points[i].y * cellH);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  };

  drawSoftStrokes('belowGrid');

  if (showGrid) {
    const lw = Math.max(1, Math.round(settings.gridThickness));
    const gridW = width * cellW;
    const gridH = height * cellH;
    ctx.fillStyle = settings.gridColor;
    for (let x = 0; x <= width; x++) {
      ctx.fillRect(margin + x * cellW, margin, lw, gridH + lw);
    }
    for (let y = 0; y <= height; y++) {
      ctx.fillRect(margin, margin + y * cellH, gridW + lw, lw);
    }
  }

  drawSoftStrokes('aboveGrid');

  if (showNumbers) {
    ctx.fillStyle = '#1E293B';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const colFont = Math.max(8, Math.min(12, Math.floor(cellW * 0.45)));
    ctx.font = `600 ${colFont}px "IBM Plex Mono", monospace`;
    for (let x = 0; x < width; x++) {
      const colNum = settings.leftHanded ? x + 1 : width - x;
      const cx = margin + x * cellW + cellW / 2;
      ctx.fillText(String(colNum), cx, margin - 14, Math.max(6, cellW - 2));
      ctx.fillText(String(colNum), cx, margin + height * cellH + 15, Math.max(6, cellW - 2));
    }

    const rowFont = Math.max(8, Math.min(12, Math.floor(cellH * 0.45)));
    ctx.font = `600 ${rowFont}px "IBM Plex Mono", monospace`;
    for (let y = 0; y < height; y++) {
      const rowNum = settings.bottomUpNumbers ? height - y : y + 1;
      const cy = margin + y * cellH + cellH / 2;
      ctx.fillText(String(rowNum), margin - 16, cy, margin - 6);
      ctx.fillText(String(rowNum), margin + width * cellW + 17, cy, margin - 6);
    }
  }

  return canvas;
}

export function downloadPixelPNG(
  grid: PixelGridState,
  palette: UniversalColor[],
  filename = 'stitchgrid-pattern.png',
  forceNoGrid = false
) {
  const canvas = exportPixelGridToCanvas(grid, palette, 32, { forceNoGrid });
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

/**
 * Generates an Instagram/Pinterest-ready 1080x1350 Pattern Showcase Card PNG
 * combining the crisp artwork + real craft yarn palette swatches & codes!
 */
export function downloadSocialPatternCardPNG(
  grid: PixelGridState,
  palette: UniversalColor[],
  title = 'E∞M',
  lang: Language = 'ar'
) {
  const W = 1080;
  const H = 1350;
  const card = document.createElement('canvas');
  card.width = W;
  card.height = H;
  const ctx = card.getContext('2d')!;

  // Clean atelier card backdrop
  ctx.fillStyle = '#F4F7FA';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 3;
  ctx.fillRect(42, 42, W - 84, H - 84);
  ctx.strokeRect(42, 42, W - 84, H - 84);

  // Header
  ctx.direction = lang === 'ar' ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#1E293B';
  ctx.font = '700 40px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(title, W / 2, 118);

  ctx.fillStyle = '#52637A';
  ctx.font = '500 22px "IBM Plex Mono", "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(`${grid.width} × ${grid.height} · E∞M`, W / 2, 158);

  // Center Chart Preview
  const chartCanvas = exportPixelGridToCanvas(grid, palette, 28);
  const maxChartW = W - 160;
  const maxChartH = 820;
  const ratio = Math.min(maxChartW / chartCanvas.width, maxChartH / chartCanvas.height);
  const dw = chartCanvas.width * ratio;
  const dh = chartCanvas.height * ratio;
  ctx.drawImage(chartCanvas, (W - dw) / 2, 195 + (maxChartH - dh) / 2, dw, dh);

  // Palette Swatches Bar at Bottom
  const counts = new Map<string, number>();
  for (const c of grid.cells) {
    const hex = (c || grid.backgroundColor).toUpperCase();
    counts.set(hex, (counts.get(hex) || 0) + 1);
  }
  const topColors = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  const chipW = Math.min(148, Math.floor((W - 160) / Math.max(1, topColors.length)) - 12);
  const totalStripW = topColors.length * chipW + (topColors.length - 1) * 12;
  const startX = (W - totalStripW) / 2;

  topColors.forEach(([hex, cnt], idx) => {
    const cx = startX + idx * (chipW + 12);
    const cy = 1070;
    ctx.fillStyle = hex;
    ctx.fillRect(cx, cy, chipW, 74);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 2;
    ctx.strokeRect(cx, cy, chipW, 74);

    ctx.fillStyle = '#1E293B';
    ctx.font = '600 18px "IBM Plex Mono", monospace';
    ctx.fillText(hex, cx + chipW / 2, cy + 104);
    ctx.fillStyle = '#64748B';
    ctx.font = '500 16px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(`${cnt} ${lang === 'ar' ? 'غرزة' : 'sts'}`, cx + chipW / 2, cy + 130);
  });

  ctx.fillStyle = '#2563EB';
  ctx.font = '600 20px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(
    lang === 'ar' ? 'صُمّم عبر منصة E∞M' : 'Designed with E∞M',
    W / 2,
    H - 72
  );

  const link = document.createElement('a');
  link.download = 'stitchgrid-social-card.png';
  link.href = card.toDataURL('image/png');
  link.click();
}

export async function downloadPixelPDF(
  grid: PixelGridState,
  palette: UniversalColor[],
  title = 'E∞M Pattern',
  lang: Language = 'ar'
) {
  // P0 FIX: Lazy dynamic import of jsPDF so initial mobile bundle drops ~629 kB!
  const { jsPDF } = await import('jspdf');
  const canvas = exportPixelGridToCanvas(grid, palette, 28);
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: grid.width >= grid.height ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();

  const maxW = pageW - 24;
  const maxH = pageH - 28;
  const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
  const drawW = canvas.width * ratio;
  const drawH = canvas.height * ratio;
  pdf.addImage(imgData, 'PNG', (pageW - drawW) / 2, (pageH - drawH) / 2, drawW, drawH);

  // Page 2+: Paginated Color & Yarn Legend Sheets (max 14 rows per page, zero squishing!)
  const counts = new Map<string, number>();
  for (const c of grid.cells) {
    const hex = (c || grid.backgroundColor).toUpperCase();
    counts.set(hex, (counts.get(hex) || 0) + 1);
  }

  const allLegendRows = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex, count]) => {
      const closest = findClosestCraftColors(hex, 'ALL', 1)[0];
      return {
        swatch: hex,
        primary: closest
          ? `${closest.color.brand} #${closest.color.code} — ${lang === 'ar' && closest.color.nameAr ? closest.color.nameAr : closest.color.name}`
          : hex,
        secondary: `${count} ${lang === 'ar' ? 'غرزة' : 'sts'} · ${hex}`,
      };
    });

  const chunkSize = 14;
  for (let i = 0; i < allLegendRows.length; i += chunkSize) {
    const slice = allLegendRows.slice(i, i + chunkSize);
    const sheet = renderLegendSheetToDataURL(
      title,
      lang === 'ar'
        ? `جدول الألوان وأقرب خيوط — ${grid.width} × ${grid.height} غرزة`
        : `Color & Yarn Legend — ${grid.width} x ${grid.height} stitches`,
      slice,
      lang
    );
    pdf.addPage();
    const sRatio = Math.min((pageW - 24) / sheet.width, (pageH - 24) / sheet.height);
    pdf.addImage(sheet.dataUrl, 'PNG', 12, 12, sheet.width * sRatio, sheet.height * sRatio);
  }

  // Final Page(s): Written Tapestry RLE Instructions + Per-Row Stitch Color Totals
  const written = generateTapestryInstructions(grid, palette, lang);
  const rleRows = written.map((r) => {
    const colorTotals = new Map<string, number>();
    for (const run of r.runs) {
      colorTotals.set(run.label, (colorTotals.get(run.label) || 0) + run.count);
    }
    const summaryStr = Array.from(colorTotals.entries())
      .slice(0, 3)
      .map(([lbl, cnt]) => `${cnt} ${lbl.slice(0, 10)}`)
      .join(' · ');
    return {
      primary: `${lang === 'ar' ? 'سطر' : 'Row'} ${r.rowNumber} [${r.side}]: ${r.runs
        .map((x) => `${x.count} ${x.label}`)
        .join('، ')}`,
      secondary: `${summaryStr} ${r.direction === 'RTL' ? '←' : '→'}`,
    };
  });
  const rlePageSize = 16;
  for (let i = 0; i < Math.min(rleRows.length, 64); i += rlePageSize) {
    const slice = rleRows.slice(i, i + rlePageSize);
    const sheet = renderLegendSheetToDataURL(
      lang === 'ar' ? 'التعليمات المكتوبة سطراً بسطر (Tapestry RLE)' : 'Written Row-by-Row Instructions (Tapestry RLE)',
      `${title} — ${lang === 'ar' ? `السطور ${i + 1} إلى ${i + slice.length}` : `Rows ${i + 1} - ${i + slice.length}`}`,
      slice,
      lang
    );
    pdf.addPage();
    const sRatio = Math.min((pageW - 24) / sheet.width, (pageH - 24) / sheet.height);
    pdf.addImage(sheet.dataUrl, 'PNG', 12, 12, sheet.width * sRatio, sheet.height * sRatio);
  }

  pdf.save('stitchgrid-pattern.pdf');
}

export function downloadGrannyPNG(svgElement: SVGSVGElement | null, filename = 'granny-blanket.png') {
  if (!svgElement) return;
  const xml = new XMLSerializer().serializeToString(svgElement);
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = img.width * 2;
    c.height = img.height * 2;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const a = document.createElement('a');
    a.download = filename;
    a.href = c.toDataURL('image/png');
    a.click();
  };
  img.src = url;
}

export async function downloadGrannyPDF(
  project: GrannyProjectState,
  svgElement: SVGSVGElement | null,
  lang: Language = 'ar'
) {
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const estimate = estimateGrannyYarnUsage(project);

  const legendRows = estimate.items.map((item) => {
    const closest = findClosestCraftColors(item.hex, 'Alize Cotton Gold', 1)[0];
    return {
      swatch: item.hex,
      primary: closest
        ? `${closest.color.brand} #${closest.color.code} (${lang === 'ar' && closest.color.nameAr ? closest.color.nameAr : closest.color.name})`
        : item.hex,
      secondary: `~${item.meters}m · ${item.grams}g (${item.skeins100g} ${lang === 'ar' ? 'بكرة' : 'skein'})`,
    };
  });

  const finishPdf = (imgData?: string) => {
    if (imgData) {
      pdf.addImage(imgData, 'PNG', 18, 14, 174, 130);
    }
    const sheet = renderLegendSheetToDataURL(
      lang === 'ar' ? 'خطة بطانية مربعات الجراني' : 'Granny Square Blanket Plan',
      lang === 'ar'
        ? `${project.blanketCols} × ${project.blanketRows} مربع (${estimate.blanketWidthCm}×${estimate.blanketHeightCm} سم) · ${project.roundsCount} أدوار/مربع`
        : `${project.blanketCols}x${project.blanketRows} squares (${estimate.blanketWidthCm}x${estimate.blanketHeightCm} cm) · ${project.roundsCount} rounds/sq`,
      legendRows,
      lang
    );
    const sRatio = Math.min(182 / sheet.width, 130 / sheet.height);
    pdf.addImage(sheet.dataUrl, 'PNG', 14, imgData ? 150 : 16, sheet.width * sRatio, sheet.height * sRatio);
    pdf.save('granny-blanket-plan.pdf');
  };

  if (!svgElement) {
    finishPdf();
    return;
  }

  const xml = new XMLSerializer().serializeToString(svgElement);
  const svgBlob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 900;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, c.width, c.height);
    const scale = Math.min(c.width / img.width, c.height / img.height);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
    URL.revokeObjectURL(url);
    finishPdf(c.toDataURL('image/png'));
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    finishPdf();
  };
  img.src = url;
}

export function downloadSVGElement(svgElement: SVGSVGElement | null, filename = 'stitchgrid-design.svg') {
  if (!svgElement) return;
  const xml = new XMLSerializer().serializeToString(svgElement);
  const blob = new Blob([xml], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
