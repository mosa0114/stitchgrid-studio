import { jsPDF } from 'jspdf';
import {
  GrannyProjectState,
  Language,
  PixelGridState,
  UniversalColor,
} from '../types/studio';
import { findClosestCraftColors } from './colorEngine';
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
  const { width, height, cells, backgroundColor } = grid;
  const totalDiags = width + height - 1;
  const result: WrittenRowInstruction[] = [];

  for (let d = 0; d < totalDiags; d++) {
    const coords: [number, number][] = [];
    for (let r = 0; r <= d; r++) {
      const c = d - r;
      if (c < width && r < height) {
        const x = width - 1 - c;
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

    result.push({
      rowNumber: d + 1,
      direction: d % 2 === 0 ? 'RTL' : 'LTR',
      side: d % 2 === 0 ? 'RS' : 'WS',
      runs,
    });
  }

  return result;
}

/**
 * Renders crisp Arabic/English header & legend block onto HiDPI canvas so PDF text never garbles Arabic!
 */
function renderLegendSheetToDataURL(
  heading: string,
  subtitle: string,
  rows: { swatch: string; primary: string; secondary: string }[],
  lang: Language
): string {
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
  ctx.font = '700 32px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(heading, padX, 64);

  ctx.fillStyle = '#52637A';
  ctx.font = '500 20px "IBM Plex Sans Arabic", sans-serif';
  ctx.fillText(subtitle, padX, 102);

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(48, 126);
  ctx.lineTo(W - 48, 126);
  ctx.stroke();

  rows.forEach((r, idx) => {
    const y = 166 + idx * rowH;
    const swX = isRtl ? W - 92 : 48;
    ctx.fillStyle = r.swatch;
    ctx.fillRect(swX, y - 22, 42, 30);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(swX, y - 22, 42, 30);

    const textX = isRtl ? W - 110 : 108;
    ctx.fillStyle = '#1E293B';
    ctx.font = '600 21px "IBM Plex Sans Arabic", sans-serif';
    ctx.fillText(r.primary, textX, y);

    ctx.fillStyle = '#475569';
    ctx.font = '500 18px "IBM Plex Mono", "IBM Plex Sans Arabic", monospace';
    ctx.textAlign = isRtl ? 'left' : 'right';
    ctx.fillText(r.secondary, isRtl ? 48 : W - 48, y);
    ctx.textAlign = isRtl ? 'right' : 'left';
  });

  return c.toDataURL('image/png');
}

export function exportPixelGridToCanvas(
  grid: PixelGridState,
  palette: UniversalColor[],
  cellSize = 28
): HTMLCanvasElement {
  const { width, height, cells, backgroundColor, settings, softStrokes } = grid;
  const margin = settings.showNumbers ? 36 : 12;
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
      ctx.fillStyle = hex;
      ctx.fillRect(margin + x * cellW, margin + y * cellH, cellW, cellH);

      if (settings.showSymbols) {
        const matched = palette.find((c) => c.hex.toUpperCase() === hex.toUpperCase());
        if (matched && hex.toUpperCase() !== backgroundColor.toUpperCase()) {
          ctx.fillStyle = '#111827';
          ctx.font = `${Math.max(10, Math.floor(cellSize * 0.48))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(
            matched.symbol,
            margin + x * cellW + cellW / 2,
            margin + y * cellH + cellH / 2
          );
        }
      }
    }
  }

  const drawSoftStrokes = (zOrder: 'belowGrid' | 'aboveGrid') => {
    if (!settings.showSoftLayer) return;
    for (const stroke of softStrokes) {
      if (stroke.zOrder !== zOrder || stroke.points.length === 0) continue;
      ctx.save();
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

  if (settings.showGrid) {
    for (let x = 0; x <= width; x++) {
      const isMajor = settings.majorEvery > 0 && x % settings.majorEvery === 0;
      ctx.strokeStyle = settings.gridColor;
      ctx.lineWidth = isMajor ? settings.gridThickness * 1.9 : settings.gridThickness;
      ctx.beginPath();
      ctx.moveTo(margin + x * cellW + 0.5, margin);
      ctx.lineTo(margin + x * cellW + 0.5, margin + height * cellH);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y++) {
      const isMajor = settings.majorEvery > 0 && y % settings.majorEvery === 0;
      ctx.strokeStyle = settings.gridColor;
      ctx.lineWidth = isMajor ? settings.gridThickness * 1.9 : settings.gridThickness;
      ctx.beginPath();
      ctx.moveTo(margin, margin + y * cellH + 0.5);
      ctx.lineTo(margin + width * cellW, margin + y * cellH + 0.5);
      ctx.stroke();
    }
  }

  drawSoftStrokes('aboveGrid');

  if (settings.showNumbers) {
    ctx.fillStyle = '#334155';
    ctx.font = '600 11px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let x = 0; x < width; x++) {
      const colNum = settings.leftHanded ? x + 1 : width - x;
      if (width <= 35 || (x + 1) % 5 === 0 || x === 0) {
        ctx.fillText(String(colNum), margin + x * cellW + cellW / 2, margin - 14);
        ctx.fillText(String(colNum), margin + x * cellW + cellW / 2, margin + height * cellH + 14);
      }
    }

    for (let y = 0; y < height; y++) {
      const rowNum = settings.bottomUpNumbers ? height - y : y + 1;
      ctx.fillText(String(rowNum), margin - 16, margin + y * cellH + cellH / 2);
      ctx.fillText(String(rowNum), margin + width * cellW + 16, margin + y * cellH + cellH / 2);
    }
  }

  return canvas;
}

export function downloadPixelPNG(grid: PixelGridState, palette: UniversalColor[], filename = 'stitchgrid-pattern.png') {
  const canvas = exportPixelGridToCanvas(grid, palette, 32);
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export function downloadPixelPDF(
  grid: PixelGridState,
  palette: UniversalColor[],
  title = 'StitchGrid Pattern',
  lang: Language = 'ar'
) {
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

  // Page 2: Crisp Arabic/English Color & Yarn Legend Sheet
  const counts = new Map<string, number>();
  for (const c of grid.cells) {
    const hex = (c || grid.backgroundColor).toUpperCase();
    counts.set(hex, (counts.get(hex) || 0) + 1);
  }

  const legendRows = Array.from(counts.entries())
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

  const legendImg = renderLegendSheetToDataURL(
    title,
    lang === 'ar'
      ? `جدول الألوان وأقرب خيوط — ${grid.width} × ${grid.height} غرزة`
      : `Color & Yarn Legend — ${grid.width} x ${grid.height} stitches`,
    legendRows,
    lang
  );

  pdf.addPage();
  pdf.addImage(legendImg, 'PNG', 12, 12, pageW - 24, Math.min(pageH - 24, ((pageW - 24) * 0.72)));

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

export function downloadGrannyPDF(
  project: GrannyProjectState,
  svgElement: SVGSVGElement | null,
  lang: Language = 'ar'
) {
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
      pdf.addImage(imgData, 'PNG', 18, 16, 174, 130);
    }
    const legendImg = renderLegendSheetToDataURL(
      lang === 'ar' ? 'خطة بطانية مربعات الجراني' : 'Granny Square Blanket Plan',
      lang === 'ar'
        ? `${project.blanketCols} × ${project.blanketRows} مربع (${estimate.blanketWidthCm}×${estimate.blanketHeightCm} سم) · ${project.roundsCount} أدوار/مربع`
        : `${project.blanketCols}x${project.blanketRows} squares (${estimate.blanketWidthCm}x${estimate.blanketHeightCm} cm) · ${project.roundsCount} rounds/sq`,
      legendRows,
      lang
    );
    pdf.addImage(legendImg, 'PNG', 14, imgData ? 152 : 16, 182, 128);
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
