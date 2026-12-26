import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Pencil,
  Eraser,
  PaintBucket,
  Pipette,
  Minus,
  Square,
  Circle,
  Sparkles,
  FlipHorizontal2,
  FlipVertical2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Trash2,
  Grid3X3,
  Hash,
  Eye,
  EyeOff,
  LayoutGrid,
  Replace,
  X,
  Image as ImageIcon,
  Type,
  RotateCw,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  SlidersHorizontal,
  Hand,
  BoxSelect,
  Copy,
  Scissors,
  ClipboardPaste,
  Shirt,
} from 'lucide-react';
import { getStroke } from 'perfect-freehand';
import { useStudioStore } from '../store/useStudioStore';
import { GridPreviewStyle, PixelTool, SoftStroke, SoftStrokePoint } from '../types/studio';
import { PixelTemplateId } from '../data/presets';
import { getContrastingInk } from '../utils/colorEngine';
import {
  expandBrushPoints,
  flipRegionHorizontal,
  flipRegionVertical,
  rotateRegion90CW,
} from '../utils/pixelTransforms';

function bresenhamLine(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const pts: [number, number][] = [];
  let dx = Math.abs(x1 - x0);
  let dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  let cx = x0;
  let cy = y0;
  while (true) {
    pts.push([cx, cy]);
    if (cx === x1 && cy === y1) break;
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return pts;
}

function rectCells(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const pts: [number, number][] = [];
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  for (let x = minX; x <= maxX; x++) {
    pts.push([x, minY]);
    pts.push([x, maxY]);
  }
  for (let y = minY + 1; y < maxY; y++) {
    pts.push([minX, y]);
    pts.push([maxX, y]);
  }
  return pts;
}

function ellipseCells(x0: number, y0: number, x1: number, y1: number): [number, number][] {
  const pts: [number, number][] = [];
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const rx = Math.max(0.5, Math.abs(x1 - x0) / 2);
  const ry = Math.max(0.5, Math.abs(y1 - y0) / 2);
  const seen = new Set<string>();
  const steps = Math.max(32, Math.ceil(Math.PI * (rx + ry) * 2));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * rx);
    const y = Math.round(cy + Math.sin(a) * ry);
    const key = `${x},${y}`;
    if (!seen.has(key)) {
      seen.add(key);
      pts.push([x, y]);
    }
  }
  return pts;
}

export const PixelStudio: React.FC = () => {
  const {
    lang,
    activeColor,
    setActiveColor,
    activeTool,
    setActiveTool,
    pixelBrushSize,
    setPixelBrushSize,
    softBrushSize,
    softBrushOpacity,
    softBrushBlur,
    softBrushZOrder,
    setSoftBrushConfig,
    setMockupModalOpen,
    pixelGrid,
    userPalette,
    pushUndoSnapshot,
    paintCells,
    floodFill,
    replaceGridColor,
    addSoftStroke,
    removeSoftStrokeNear,
    clearSoftStrokes,
    clearPixelGrid,
    resizePixelGrid,
    updateGridSettings,
    convertPixelGridToGrannyBlanket,
    loadPixelTemplate,
    transformPixelGrid,
    stampTextOnGrid,
    updateReferenceOverlay,
    mobileToolsDrawerOpen,
    setMobileToolsDrawerOpen,
    setMobileColorDrawerOpen,
    desktopToolsOpen,
    zenMode,
  } = useStudioStore();

  const isAr = lang === 'ar';
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const miniCanvasRef = useRef<HTMLCanvasElement>(null);
  const refImgInputRef = useRef<HTMLInputElement>(null);
  const refImageObjRef = useRef<HTMLImageElement | null>(null);
  const [refImgLoadedVersion, setRefImgLoadedVersion] = useState(0);
  const [stampText, setStampText] = useState('');
  const [showMiniPreview, setShowMiniPreview] = useState(true);
  const [tileRepeat, setTileRepeat] = useState<1 | 2 | 3>(1);
  const containerRef = useRef<HTMLDivElement>(null);

  const [zoom, setZoom] = useState(22); // px per cell
  const pinchDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(22);
  const panDragRef = useRef<{
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  } | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const [hoverCell, setHoverCell] = useState<{ x: number; y: number } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [shapeStart, setShapeStart] = useState<{ x: number; y: number } | null>(null);
  const [shapePreview, setShapePreview] = useState<[number, number][]>([]);
  const [selectionBox, setSelectionBox] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const [clipboardRegion, setClipboardRegion] = useState<{
    w: number;
    h: number;
    cells: (string | null)[];
  } | null>(null);
  const [pasteMode, setPasteMode] = useState(false);
  const [activeSoftPoints, setActiveSoftPoints] = useState<SoftStrokePoint[]>([]);
  const lastPixelRef = useRef<{ x: number; y: number } | null>(null);

  // Dimension inputs
  const [draftW, setDraftW] = useState(pixelGrid.width);
  const [draftH, setDraftH] = useState(pixelGrid.height);
  useEffect(() => {
    setDraftW(pixelGrid.width);
    setDraftH(pixelGrid.height);
    setSelectionBox(null);
    setPasteMode(false);
  }, [pixelGrid.width, pixelGrid.height]);

  const { width, height, cells, backgroundColor, settings, softStrokes, referenceOverlay } = pixelGrid;
  const isCompactMobile = typeof window !== 'undefined' && window.innerWidth < 640;
  const margin = settings.showNumbers ? (isCompactMobile ? 22 : 32) : 8;
  const cellW = zoom;
  const cellH = Math.round(zoom * settings.cellAspectRatio);

  // Auto-Fit zoom to viewport cleanly on initial load & grid resize (especially on phone screens!)
  const fitCanvasToViewport = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const availW = Math.max(200, el.clientWidth - (el.clientWidth < 640 ? 24 : 56) - margin * 2);
    const availH = Math.max(200, el.clientHeight - (el.clientWidth < 640 ? 24 : 56) - margin * 2);
    const fitW = Math.floor(availW / width);
    const fitH = Math.floor(availH / (height * settings.cellAspectRatio));
    const ideal = Math.max(8, Math.min(28, Math.min(fitW, fitH)));
    setZoom(ideal);
  }, [width, height, settings.cellAspectRatio, margin]);

  useEffect(() => {
    fitCanvasToViewport();
    const onResize = () => {
      if (window.innerWidth < 768) fitCanvasToViewport();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [fitCanvasToViewport]);

  // Load reference tracing image object whenever dataUrl changes
  useEffect(() => {
    if (!referenceOverlay?.dataUrl) {
      refImageObjRef.current = null;
      return;
    }
    const img = new Image();
    img.onload = () => {
      refImageObjRef.current = img;
      setRefImgLoadedVersion((v) => v + 1);
    };
    img.src = referenceOverlay.dataUrl;
  }, [referenceOverlay?.dataUrl]);

  // Pro Keyboard Shortcuts (B=Pen, E=Eraser, G=Fill, I=Eyedropper, S=SoftBrush, M=MirrorX)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const k = e.key.toLowerCase();
      if (k === 'b') setActiveTool('pencil');
      else if (k === 'h') setActiveTool('pan');
      else if (k === 'v') setActiveTool('select');
      else if (k === 'e') setActiveTool('eraser');
      else if (k === 'g') setActiveTool('fill');
      else if (k === 'i') setActiveTool('eyedropper');
      else if (k === 's') setActiveTool('softBrush');
      else if (k === 'm') updateGridSettings({ mirrorX: !settings.mirrorX });
      else if ((e.key === 'Delete' || e.key === 'Backspace') && selectionBox) {
        e.preventDefault();
        clearSelectionCells();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setActiveTool, updateGridSettings, settings.mirrorX, selectionBox]);

  const symbolMap = useMemo(() => {
    const m = new Map<string, string>();
    userPalette.forEach((c) => m.set(c.hex.toUpperCase(), c.symbol));
    return m;
  }, [userPalette]);

  // Live stitch count breakdown per color
  const colorBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of cells) {
      const h = (c || backgroundColor).toUpperCase();
      counts.set(h, (counts.get(h) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [cells, backgroundColor]);

  // Helper to convert pointer event to fractional grid coords & integer cell coords
  const getGridCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const px = e.clientX - rect.left - margin;
    const py = e.clientY - rect.top - margin;
    const gx = px / cellW;
    const gy = py / cellH;
    return {
      gx,
      gy,
      cx: Math.floor(gx),
      cy: Math.floor(gy),
    };
  };

  // Render hybrid canvas (Pixel Cells + Soft Brush below/above + Crisp Black Grid + Numbers + Hover)
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const totalW = width * cellW + margin * 2;
    const totalH = height * cellH + margin * 2;

    if (canvas.width !== Math.round(totalW * dpr) || canvas.height !== Math.round(totalH * dpr)) {
      canvas.width = Math.round(totalW * dpr);
      canvas.height = Math.round(totalH * dpr);
      canvas.style.width = `${totalW}px`;
      canvas.style.height = `${totalH}px`;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);

    // Paper board background
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, totalW, totalH);

    // 1. Pixel Cells (supports 4 Craft Preview Modes: Grid / Cross-Stitch X / Perler Beads / Clean!)
    const previewStyle = settings.previewStyle || 'grid';
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const hex = cells[y * width + x] || backgroundColor;
        const px = margin + x * cellW;
        const py = margin + y * cellH;

        if (previewStyle === 'crossStitch') {
          ctx.fillStyle = '#FAF8F5';
          ctx.fillRect(px, py, cellW, cellH);
          // Subtle Aida cloth holes
          ctx.fillStyle = '#CBD5E1';
          ctx.fillRect(px, py, 1.5, 1.5);
          if (hex.toUpperCase() !== backgroundColor.toUpperCase()) {
            const pad = Math.max(2, cellW * 0.2);
            ctx.strokeStyle = hex;
            ctx.lineWidth = Math.max(1.8, cellW * 0.22);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(px + pad, py + pad);
            ctx.lineTo(px + cellW - pad, py + cellH - pad);
            ctx.moveTo(px + cellW - pad, py + pad);
            ctx.lineTo(px + pad, py + cellH - pad);
            ctx.stroke();
          }
        } else if (previewStyle === 'perlerBeads') {
          ctx.fillStyle = '#F1F5F9';
          ctx.fillRect(px, py, cellW, cellH);
          const r = Math.min(cellW, cellH) * 0.45;
          ctx.beginPath();
          ctx.arc(px + cellW / 2, py + cellH / 2, r, 0, Math.PI * 2);
          ctx.fillStyle = hex;
          ctx.fill();
          ctx.strokeStyle = 'rgba(0,0,0,0.18)';
          ctx.lineWidth = 0.9;
          ctx.stroke();
          // Center bead hole
          ctx.beginPath();
          ctx.arc(px + cellW / 2, py + cellH / 2, r * 0.34, 0, Math.PI * 2);
          ctx.fillStyle = '#F1F5F9';
          ctx.fill();
        } else {
          ctx.fillStyle = hex;
          ctx.fillRect(px, py, cellW, cellH);

          if (
            previewStyle === 'grid' &&
            settings.showSymbols &&
            zoom >= 14 &&
            hex.toUpperCase() !== backgroundColor.toUpperCase()
          ) {
            const sym = symbolMap.get(hex.toUpperCase());
            if (sym) {
              ctx.fillStyle = getContrastingInk(hex);
              ctx.font = `600 ${Math.max(9, Math.floor(zoom * 0.48))}px sans-serif`;
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(sym, px + cellW / 2, py + cellH / 2);
            }
          }
        }
      }
    }

    // 1b. Optional Reference Tracing Image Overlay (transparent for tracing characters!)
    if (referenceOverlay?.visible && refImageObjRef.current) {
      const img = refImageObjRef.current;
      ctx.save();
      ctx.beginPath();
      ctx.rect(margin, margin, width * cellW, height * cellH);
      ctx.clip();
      ctx.globalAlpha = referenceOverlay.opacity;
      const gridPxW = width * cellW;
      const gridPxH = height * cellH;
      const baseScale = Math.min(gridPxW / img.width, gridPxH / img.height) * referenceOverlay.scale;
      const dw = img.width * baseScale;
      const dh = img.height * baseScale;
      ctx.drawImage(img, margin + (gridPxW - dw) / 2, margin + (gridPxH - dh) / 2, dw, dh);
      ctx.restore();
    }

    // Shape tool preview
    if (shapePreview.length > 0) {
      ctx.fillStyle = activeColor;
      ctx.globalAlpha = 0.72;
      for (const [x, y] of shapePreview) {
        if (x >= 0 && x < width && y >= 0 && y < height) {
          ctx.fillRect(margin + x * cellW, margin + y * cellH, cellW, cellH);
        }
      }
      ctx.globalAlpha = 1;
    }

    // Helper to draw soft brush strokes using perfect-freehand + Gaussian blur!
    const drawSoftLayer = (zOrder: 'belowGrid' | 'aboveGrid') => {
      if (!settings.showSoftLayer) return;
      const strokesToDraw: SoftStroke[] = softStrokes.filter((s) => s.zOrder === zOrder);
      if (
        activeTool === 'softBrush' &&
        activeSoftPoints.length > 0 &&
        softBrushZOrder === zOrder
      ) {
        strokesToDraw.push({
          id: '__live__',
          color: activeColor,
          size: softBrushSize,
          opacity: softBrushOpacity,
          blur: softBrushBlur,
          zOrder: softBrushZOrder,
          points: activeSoftPoints,
        });
      }

      for (const stroke of strokesToDraw) {
        if (stroke.points.length === 0) continue;
        ctx.save();
        ctx.beginPath();
        ctx.rect(margin, margin, width * cellW, height * cellH);
        ctx.clip();

        ctx.globalAlpha = stroke.opacity;
        if (stroke.blur > 0) {
          ctx.filter = `blur(${stroke.blur * (cellW / 20)}px)`;
        }
        ctx.fillStyle = stroke.color;

        if (stroke.points.length === 1) {
          const p = stroke.points[0];
          ctx.beginPath();
          ctx.arc(
            margin + p.x * cellW,
            margin + p.y * cellH,
            (stroke.size * cellW) / 2,
            0,
            Math.PI * 2
          );
          ctx.fill();
        } else {
          const inputPts = stroke.points.map((p) => [
            margin + p.x * cellW,
            margin + p.y * cellH,
            p.pressure,
          ]);
          const outline = getStroke(inputPts, {
            size: stroke.size * cellW,
            thinning: 0.25,
            smoothing: 0.65,
            streamline: 0.5,
          });
          if (outline.length > 0) {
            ctx.beginPath();
            ctx.moveTo(outline[0][0], outline[0][1]);
            for (let i = 1; i < outline.length; i++) {
              ctx.lineTo(outline[i][0], outline[i][1]);
            }
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      }
    };

    drawSoftLayer('belowGrid');

    // 2. Crisp 100% Uniform Grid Lines (exact same color & thickness on every square — zero visual clutter!)
    if (settings.showGrid && previewStyle === 'grid') {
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

    // Mirror guides
    if (settings.mirrorX) {
      ctx.save();
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      const mx = margin + (width * cellW) / 2;
      ctx.beginPath();
      ctx.moveTo(mx, margin);
      ctx.lineTo(mx, margin + height * cellH);
      ctx.stroke();
      ctx.restore();
    }
    if (settings.mirrorY) {
      ctx.save();
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      const my = margin + (height * cellH) / 2;
      ctx.beginPath();
      ctx.moveTo(margin, my);
      ctx.lineTo(margin + width * cellW, my);
      ctx.stroke();
      ctx.restore();
    }

    // 3. Soft Brush Overlay ABOVE Grid (Cheek blush effect in Photo 1!)
    drawSoftLayer('aboveGrid');

    // 4. Complete Unbroken Row & Column Numbers (1, 2, 3, ..., N on ALL 4 sides — zero skipping!)
    if (settings.showNumbers) {
      ctx.fillStyle = '#1E293B';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const colFont = Math.max(7, Math.min(11, Math.floor(cellW * 0.58)));
      const maxColTextW = Math.max(6, cellW - 1.5);
      ctx.font = `600 ${colFont}px "IBM Plex Mono", monospace`;
      const topY = Math.max(9, margin / 2);
      const botY = margin + height * cellH + Math.max(11, margin / 2);
      for (let x = 0; x < width; x++) {
        const num = settings.leftHanded ? x + 1 : width - x;
        const cx = margin + x * cellW + cellW / 2;
        ctx.fillText(String(num), cx, topY, maxColTextW);
        ctx.fillText(String(num), cx, botY, maxColTextW);
      }

      const rowFont = Math.max(7, Math.min(11, Math.floor(cellH * 0.58)));
      const maxRowTextW = Math.max(10, margin - 4);
      ctx.font = `600 ${rowFont}px "IBM Plex Mono", monospace`;
      const leftX = Math.max(10, margin / 2);
      const rightX = margin + width * cellW + Math.max(12, margin / 2);
      for (let y = 0; y < height; y++) {
        const num = settings.bottomUpNumbers ? height - y : y + 1;
        const cy = margin + y * cellH + cellH / 2;
        ctx.fillText(String(num), leftX, cy, maxRowTextW);
        ctx.fillText(String(num), rightX, cy, maxRowTextW);
      }
    }

    // 5. Selection Box Dashed Highlight (Select / Copy / Paste Region!)
    if (selectionBox) {
      const minX = Math.max(0, Math.min(selectionBox.x0, selectionBox.x1));
      const maxX = Math.min(width - 1, Math.max(selectionBox.x0, selectionBox.x1));
      const minY = Math.max(0, Math.min(selectionBox.y0, selectionBox.y1));
      const maxY = Math.min(height - 1, Math.max(selectionBox.y0, selectionBox.y1));
      ctx.save();
      ctx.fillStyle = 'rgba(37, 99, 235, 0.14)';
      ctx.fillRect(
        margin + minX * cellW,
        margin + minY * cellH,
        (maxX - minX + 1) * cellW,
        (maxY - minY + 1) * cellH
      );
      ctx.strokeStyle = '#2563EB';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 3]);
      ctx.strokeRect(
        margin + minX * cellW + 1,
        margin + minY * cellH + 1,
        (maxX - minX + 1) * cellW - 2,
        (maxY - minY + 1) * cellH - 2
      );
      ctx.restore();
    }

    // 6. Hover Cell Outline (or Paste Region Footprint!)
    if (
      hoverCell &&
      hoverCell.x >= 0 &&
      hoverCell.x < width &&
      hoverCell.y >= 0 &&
      hoverCell.y < height &&
      activeTool !== 'softBrush' &&
      activeTool !== 'softEraser' &&
      activeTool !== 'pan'
    ) {
      if (pasteMode && clipboardRegion) {
        ctx.save();
        ctx.strokeStyle = '#0F766E';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 2]);
        ctx.strokeRect(
          margin + hoverCell.x * cellW + 1,
          margin + hoverCell.y * cellH + 1,
          clipboardRegion.w * cellW - 2,
          clipboardRegion.h * cellH - 2
        );
        ctx.restore();
      } else {
        const isBrushTool = activeTool === 'pencil' || activeTool === 'eraser';
        const bs = isBrushTool ? pixelBrushSize : 1;
        const startOffset = bs === 3 ? -1 : 0;
        ctx.strokeStyle = '#2563EB';
        ctx.lineWidth = 2;
        ctx.strokeRect(
          margin + (hoverCell.x + startOffset) * cellW + 1,
          margin + (hoverCell.y + startOffset) * cellH + 1,
          bs * cellW - 2,
          bs * cellH - 2
        );
      }
    }

    ctx.restore();
  }, [
    width,
    height,
    cellW,
    cellH,
    margin,
    cells,
    backgroundColor,
    settings,
    softStrokes,
    symbolMap,
    zoom,
    hoverCell,
    shapePreview,
    activeColor,
    activeTool,
    pixelBrushSize,
    activeSoftPoints,
    softBrushSize,
    softBrushOpacity,
    softBrushBlur,
    softBrushZOrder,
    referenceOverlay,
    refImgLoadedVersion,
    selectionBox,
    pasteMode,
    clipboardRegion,
  ]);

  // Render Live 1:1 or Seamless Tile Repeat (2×2 / 3×3) Mini-Preview!
  useEffect(() => {
    const mc = miniCanvasRef.current;
    if (!mc || !showMiniPreview) return;
    const targetBox = tileRepeat === 1 ? 110 : 144;
    const scale = Math.max(1, Math.min(5, Math.floor(targetBox / (Math.max(width, height) * tileRepeat))));
    const cw = scale;
    const ch = Math.max(1, Math.round(scale * settings.cellAspectRatio));
    const singleW = width * cw;
    const singleH = height * ch;
    mc.width = singleW * tileRepeat;
    mc.height = singleH * tileRepeat;
    const ctx = mc.getContext('2d');
    if (!ctx) return;

    for (let ty = 0; ty < tileRepeat; ty++) {
      for (let tx = 0; tx < tileRepeat; tx++) {
        const ox = tx * singleW;
        const oy = ty * singleH;
        for (let y = 0; y < height; y++) {
          for (let x = 0; x < width; x++) {
            ctx.fillStyle = cells[y * width + x] || backgroundColor;
            ctx.fillRect(ox + x * cw, oy + y * ch, cw, ch);
          }
        }
        if (settings.showSoftLayer) {
          for (const stroke of softStrokes) {
            if (stroke.points.length === 0) continue;
            ctx.save();
            ctx.beginPath();
            ctx.rect(ox, oy, singleW, singleH);
            ctx.clip();
            ctx.globalAlpha = stroke.opacity;
            ctx.fillStyle = stroke.color;
            if (stroke.blur > 0) ctx.filter = `blur(${Math.max(1, (stroke.blur * cw) / 14)}px)`;
            for (const p of stroke.points) {
              ctx.beginPath();
              ctx.arc(ox + p.x * cw, oy + p.y * ch, (stroke.size * cw) / 2, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }
        }
      }
    }
    if (tileRepeat > 1) {
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.55)';
      ctx.lineWidth = 1;
      ctx.strokeRect(0.5, 0.5, singleW - 1, singleH - 1);
    }
  }, [width, height, cells, backgroundColor, settings, softStrokes, showMiniPreview, tileRepeat]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    // Hand / Pan navigation tool: NEVER modifies the drawing!
    if (activeTool === 'pan') {
      const container = containerRef.current;
      if (!container) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsPanning(true);
      panDragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        scrollLeft: container.scrollLeft,
        scrollTop: container.scrollTop,
      };
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    const { gx, gy, cx, cy } = getGridCoords(e);

    // Paste copied region on click!
    if (pasteMode && clipboardRegion) {
      pushUndoSnapshot();
      const updates: { x: number; y: number; color: string | null }[] = [];
      for (let ry = 0; ry < clipboardRegion.h; ry++) {
        for (let rx = 0; rx < clipboardRegion.w; rx++) {
          updates.push({
            x: cx + rx,
            y: cy + ry,
            color: clipboardRegion.cells[ry * clipboardRegion.w + rx],
          });
        }
      }
      paintCells(updates);
      setPasteMode(false);
      return;
    }

    if (activeTool === 'select') {
      setIsDrawing(true);
      setSelectionBox({ x0: cx, y0: cy, x1: cx, y1: cy });
      return;
    }

    if (activeTool === 'eyedropper') {
      if (cx >= 0 && cx < width && cy >= 0 && cy < height) {
        const c = cells[cy * width + cx] || backgroundColor;
        setActiveColor(c);
        setActiveTool('pencil');
      }
      return;
    }

    if (activeTool === 'fill') {
      floodFill(cx, cy, activeColor);
      return;
    }

    if (activeTool === 'replaceColor') {
      if (cx >= 0 && cx < width && cy >= 0 && cy < height) {
        const target = cells[cy * width + cx] || backgroundColor;
        replaceGridColor(target, activeColor);
      }
      return;
    }

    if (activeTool === 'softBrush') {
      pushUndoSnapshot();
      setIsDrawing(true);
      setActiveSoftPoints([{ x: gx, y: gy, pressure: e.pressure || 0.7 }]);
      return;
    }

    if (activeTool === 'softEraser') {
      pushUndoSnapshot();
      setIsDrawing(true);
      removeSoftStrokeNear(gx, gy, Math.max(1.2, softBrushSize * 0.7));
      return;
    }

    if (activeTool === 'line' || activeTool === 'rect' || activeTool === 'ellipse') {
      pushUndoSnapshot();
      setIsDrawing(true);
      setShapeStart({ x: cx, y: cy });
      setShapePreview([[cx, cy]]);
      return;
    }

    // Pencil or Eraser (with 1×1, 2×2, or 3×3 brush size!)
    pushUndoSnapshot();
    setIsDrawing(true);
    lastPixelRef.current = { x: cx, y: cy };
    const colorToApply = activeTool === 'eraser' ? backgroundColor : activeColor;
    const stamped = expandBrushPoints(cx, cy, pixelBrushSize);
    paintCells(stamped.map(([x, y]) => ({ x, y, color: colorToApply })));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (activeTool === 'pan') {
      if (panDragRef.current && containerRef.current) {
        const dx = e.clientX - panDragRef.current.startX;
        const dy = e.clientY - panDragRef.current.startY;
        containerRef.current.scrollLeft = panDragRef.current.scrollLeft - dx;
        containerRef.current.scrollTop = panDragRef.current.scrollTop - dy;
      }
      return;
    }

    const { gx, gy, cx, cy } = getGridCoords(e);
    setHoverCell({ x: cx, y: cy });
    if (!isDrawing) return;

    if (activeTool === 'select' && selectionBox) {
      setSelectionBox({ ...selectionBox, x1: cx, y1: cy });
      return;
    }

    if (activeTool === 'softBrush') {
      setActiveSoftPoints((prev) => [...prev, { x: gx, y: gy, pressure: e.pressure || 0.7 }]);
      return;
    }

    if (activeTool === 'softEraser') {
      removeSoftStrokeNear(gx, gy, Math.max(1.2, softBrushSize * 0.7));
      return;
    }

    if ((activeTool === 'line' || activeTool === 'rect' || activeTool === 'ellipse') && shapeStart) {
      if (activeTool === 'line') setShapePreview(bresenhamLine(shapeStart.x, shapeStart.y, cx, cy));
      else if (activeTool === 'rect') setShapePreview(rectCells(shapeStart.x, shapeStart.y, cx, cy));
      else setShapePreview(ellipseCells(shapeStart.x, shapeStart.y, cx, cy));
      return;
    }

    if (activeTool === 'pencil' || activeTool === 'eraser') {
      const colorToApply = activeTool === 'eraser' ? backgroundColor : activeColor;
      const prev = lastPixelRef.current || { x: cx, y: cy };
      const linePts = bresenhamLine(prev.x, prev.y, cx, cy);
      const expanded: { x: number; y: number; color: string | null }[] = [];
      for (const [lx, ly] of linePts) {
        for (const [bx, by] of expandBrushPoints(lx, ly, pixelBrushSize)) {
          expanded.push({ x: bx, y: by, color: colorToApply });
        }
      }
      paintCells(expanded);
      lastPixelRef.current = { x: cx, y: cy };
    }
  };

  const handlePointerUp = () => {
    if (panDragRef.current) {
      panDragRef.current = null;
      setIsPanning(false);
      return;
    }
    if (!isDrawing) return;
    setIsDrawing(false);

    if (activeTool === 'softBrush' && activeSoftPoints.length > 0) {
      const baseId = `soft_${Date.now()}`;
      const baseStroke = {
        color: activeColor,
        size: softBrushSize,
        opacity: softBrushOpacity,
        blur: softBrushBlur,
        zOrder: softBrushZOrder,
      };
      addSoftStroke({ ...baseStroke, id: baseId, points: activeSoftPoints });
      if (settings.mirrorX) {
        addSoftStroke({
          ...baseStroke,
          id: `${baseId}_mx`,
          points: activeSoftPoints.map((p) => ({ ...p, x: width - p.x })),
        });
      }
      if (settings.mirrorY) {
        addSoftStroke({
          ...baseStroke,
          id: `${baseId}_my`,
          points: activeSoftPoints.map((p) => ({ ...p, y: height - p.y })),
        });
      }
      if (settings.mirrorX && settings.mirrorY) {
        addSoftStroke({
          ...baseStroke,
          id: `${baseId}_mxy`,
          points: activeSoftPoints.map((p) => ({ ...p, x: width - p.x, y: height - p.y })),
        });
      }
      setActiveSoftPoints([]);
    }

    if ((activeTool === 'line' || activeTool === 'rect' || activeTool === 'ellipse') && shapePreview.length > 0) {
      paintCells(shapePreview.map(([x, y]) => ({ x, y, color: activeColor })));
      setShapeStart(null);
      setShapePreview([]);
    }

    lastPixelRef.current = null;
  };

  const getNormalizedSelection = () => {
    if (!selectionBox) return null;
    const minX = Math.max(0, Math.min(selectionBox.x0, selectionBox.x1));
    const maxX = Math.min(width - 1, Math.max(selectionBox.x0, selectionBox.x1));
    const minY = Math.max(0, Math.min(selectionBox.y0, selectionBox.y1));
    const maxY = Math.min(height - 1, Math.max(selectionBox.y0, selectionBox.y1));
    return { minX, maxX, minY, maxY, rw: maxX - minX + 1, rh: maxY - minY + 1 };
  };

  const clearSelectionCells = () => {
    const sel = getNormalizedSelection();
    if (!sel) return;
    pushUndoSnapshot();
    const updates: { x: number; y: number; color: string | null }[] = [];
    for (let y = sel.minY; y <= sel.maxY; y++) {
      for (let x = sel.minX; x <= sel.maxX; x++) {
        updates.push({ x, y, color: backgroundColor });
      }
    }
    paintCells(updates);
    setSelectionBox(null);
  };

  const copySelectionToClipboard = (andCut = false) => {
    const sel = getNormalizedSelection();
    if (!sel) return;
    const copied: (string | null)[] = [];
    const clearUpdates: { x: number; y: number; color: string | null }[] = [];
    for (let y = sel.minY; y <= sel.maxY; y++) {
      for (let x = sel.minX; x <= sel.maxX; x++) {
        copied.push(cells[y * width + x] || backgroundColor);
        if (andCut) clearUpdates.push({ x, y, color: backgroundColor });
      }
    }
    if (andCut) {
      pushUndoSnapshot();
      paintCells(clearUpdates);
      setSelectionBox(null);
    }
    setClipboardRegion({ w: sel.rw, h: sel.rh, cells: copied });
    setPasteMode(true);
  };

  const transformSelectionOrClipboard = (op: 'flipH' | 'flipV' | 'rotate90') => {
    const applyOp = (reg: { w: number; h: number; cells: (string | null)[] }) => {
      if (op === 'flipH') return flipRegionHorizontal(reg);
      if (op === 'flipV') return flipRegionVertical(reg);
      return rotateRegion90CW(reg);
    };

    if (pasteMode && clipboardRegion) {
      setClipboardRegion(applyOp(clipboardRegion));
      return;
    }

    const sel = getNormalizedSelection();
    if (!sel) return;
    const regionCells: (string | null)[] = [];
    for (let y = sel.minY; y <= sel.maxY; y++) {
      for (let x = sel.minX; x <= sel.maxX; x++) {
        regionCells.push(cells[y * width + x] || backgroundColor);
      }
    }
    const nextReg = applyOp({ w: sel.rw, h: sel.rh, cells: regionCells });
    pushUndoSnapshot();
    const updates: { x: number; y: number; color: string | null }[] = [];
    for (let y = sel.minY; y <= sel.maxY; y++) {
      for (let x = sel.minX; x <= sel.maxX; x++) {
        updates.push({ x, y, color: backgroundColor });
      }
    }
    for (let ry = 0; ry < nextReg.h; ry++) {
      for (let rx = 0; rx < nextReg.w; rx++) {
        updates.push({
          x: sel.minX + rx,
          y: sel.minY + ry,
          color: nextReg.cells[ry * nextReg.w + rx],
        });
      }
    }
    paintCells(updates);
    setSelectionBox({
      x0: sel.minX,
      y0: sel.minY,
      x1: Math.min(width - 1, sel.minX + nextReg.w - 1),
      y1: Math.min(height - 1, sel.minY + nextReg.h - 1),
    });
  };

  const tools: { id: PixelTool; ar: string; en: string; icon: React.ReactNode; highlight?: boolean }[] = [
    { id: 'pencil', ar: 'قلم بكسل', en: 'Pixel Pen', icon: <Pencil className="w-4 h-4" /> },
    { id: 'pan', ar: 'تصفح وتقريب', en: 'Pan & Zoom', icon: <Hand className="w-4 h-4" /> },
    { id: 'select', ar: 'تحديد ونسخ', en: 'Select & Copy', icon: <BoxSelect className="w-4 h-4" /> },
    { id: 'eraser', ar: 'ممحاة', en: 'Eraser', icon: <Eraser className="w-4 h-4" /> },
    { id: 'fill', ar: 'تعبئة', en: 'Fill Bucket', icon: <PaintBucket className="w-4 h-4" /> },
    { id: 'replaceColor', ar: 'استبدال لون', en: 'Swap Color', icon: <Replace className="w-4 h-4" /> },
    { id: 'eyedropper', ar: 'قطّارة', en: 'Eyedropper', icon: <Pipette className="w-4 h-4" /> },
    { id: 'line', ar: 'خط', en: 'Line', icon: <Minus className="w-4 h-4 -rotate-45" /> },
    { id: 'rect', ar: 'مربع', en: 'Rectangle', icon: <Square className="w-4 h-4" /> },
    { id: 'ellipse', ar: 'دائرة', en: 'Circle', icon: <Circle className="w-4 h-4" /> },
    {
      id: 'softBrush',
      ar: 'فرشاة ناعمة (خدود)',
      en: 'Soft Brush (Blush)',
      icon: <Sparkles className="w-4 h-4" />,
      highlight: true,
    },
    { id: 'softEraser', ar: 'مسح الفرشاة', en: 'Erase Soft', icon: <Trash2 className="w-4 h-4" /> },
  ];

  return (
    <div className="flex-1 flex min-w-0 h-full overflow-hidden">
      {/* Mobile Backdrop for Tools Bottom Sheet */}
      {mobileToolsDrawerOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/35 z-40"
          onClick={() => setMobileToolsDrawerOpen(false)}
        />
      )}

      {/* Left Tool Rail + Grid Properties (Bottom Sheet on Mobile, Collapsible Sidebar on Desktop!) */}
      <aside
        data-testid="pixel-tools-drawer"
        className={`${
          mobileToolsDrawerOpen
            ? 'fixed inset-x-0 bottom-0 z-50 max-h-[78dvh] rounded-t-2xl shadow-2xl flex w-full border-t'
            : desktopToolsOpen && !zenMode
              ? 'hidden md:flex w-56 border-e'
              : 'hidden'
        } bg-white border-[#D5DCE4] flex-col overflow-y-auto p-3 space-y-4 shrink-0`}
      >
        {mobileToolsDrawerOpen && (
          <div className="md:hidden flex flex-col gap-2 pb-2 border-b border-[#E2E8F0]">
            <div className="w-10 h-1 rounded-full bg-[#CBD5E1] mx-auto" />
            <div className="flex items-center justify-between text-xs font-bold text-[#1E293B]">
              <span>{isAr ? 'جميع أدوات الرسم وإعدادات الشبكة' : 'All Drawing & Grid Tools'}</span>
              <button
                onClick={() => setMobileToolsDrawerOpen(false)}
                className="p-1.5 rounded-full bg-[#F1F5F9] text-[#334155] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        {/* Tools Grid */}
        <div>
          <div className="text-[11px] font-semibold text-[#52637A] mb-2">
            {isAr ? 'أدوات الرسم الهجين' : 'Hybrid Drawing Tools'}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {tools.map((t) => {
              const active = activeTool === t.id;
              return (
                <button
                  key={t.id}
                  data-testid={`tool-${t.id}`}
                  onClick={() => {
                    setActiveTool(t.id);
                    if (mobileToolsDrawerOpen) setMobileToolsDrawerOpen(false);
                  }}
                  title={isAr ? t.ar : t.en}
                  className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-md border text-[10px] font-medium transition-colors cursor-pointer ${
                    active
                      ? t.highlight
                        ? 'bg-[#FDF2F8] border-[#EC4899] text-[#BE185D]'
                        : 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:bg-white'
                  }`}
                >
                  {t.icon}
                  <span className="truncate max-w-full">{(isAr ? t.ar : t.en).split(' ')[0]}</span>
                </button>
              );
            })}
          </div>

          {/* Pixel Brush Size (1x1, 2x2, 3x3) + Product Mockup Preview CTA */}
          <div className="mt-2.5 flex items-center justify-between gap-1.5">
            <span className="text-[10px] font-semibold text-[#52637A]">
              {isAr ? 'حجم القلم:' : 'Pen Size:'}
            </span>
            <div className="flex gap-1" dir="ltr">
              {([1, 2, 3] as const).map((sz) => (
                <button
                  key={sz}
                  data-testid={`brush-size-${sz}`}
                  onClick={() => setPixelBrushSize(sz)}
                  className={`px-2 py-0.5 rounded border text-[10px] font-mono-num font-bold cursor-pointer ${
                    pixelBrushSize === sz
                      ? 'bg-[#1E293B] text-white border-[#1E293B]'
                      : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {sz}×{sz}
                </button>
              ))}
            </div>
          </div>

          <button
            data-testid="open-mockup-modal-btn"
            onClick={() => {
              setMockupModalOpen(true);
              if (mobileToolsDrawerOpen) setMobileToolsDrawerOpen(false);
            }}
            className="mt-2 w-full py-1.5 px-2 rounded-lg bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-[11px] font-bold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
          >
            <Shirt className="w-3.5 h-3.5" />
            <span>{isAr ? 'معاينة على منتج حقيقي' : 'Preview on Product'}</span>
          </button>
        </div>

        {/* Soft Brush Layer Controls (Blush / Glow over Grid!) */}
        <div className="p-2.5 rounded-lg bg-[#FDF2F8]/60 border border-[#FBCFE8] space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#9D174D] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" />
              {isAr ? 'طبقة الفرشاة الناعمة' : 'Soft Brush Overlay'}
            </span>
            <button
              onClick={() => updateGridSettings({ showSoftLayer: !settings.showSoftLayer })}
              className="text-[#9D174D] hover:opacity-75 cursor-pointer"
              title={isAr ? 'إظهار/إخفاء الطبقة' : 'Toggle Soft Layer'}
            >
              {settings.showSoftLayer ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="space-y-1.5 text-[10px] text-[#831843]">
            <div className="flex justify-between">
              <span>{isAr ? 'حجم الفرشاة' : 'Brush Size'}</span>
              <span className="font-mono-num">{softBrushSize.toFixed(1)}</span>
            </div>
            <input
              dir="ltr"
              type="range"
              min={0.6}
              max={6}
              step={0.2}
              value={softBrushSize}
              onChange={(e) => setSoftBrushConfig({ softBrushSize: Number(e.target.value) })}
              className="w-full accent-[#DB2777]"
            />

            <div className="flex justify-between">
              <span>{isAr ? 'الشفافية' : 'Opacity'}</span>
              <span className="font-mono-num">{Math.round(softBrushOpacity * 100)}%</span>
            </div>
            <input
              dir="ltr"
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={softBrushOpacity}
              onChange={(e) => setSoftBrushConfig({ softBrushOpacity: Number(e.target.value) })}
              className="w-full accent-[#DB2777]"
            />

            <div className="flex justify-between">
              <span>{isAr ? 'النعومة (Blur)' : 'Softness'}</span>
              <span className="font-mono-num">{softBrushBlur}px</span>
            </div>
            <input
              dir="ltr"
              type="range"
              min={0}
              max={12}
              step={1}
              value={softBrushBlur}
              onChange={(e) => setSoftBrushConfig({ softBrushBlur: Number(e.target.value) })}
              className="w-full accent-[#DB2777]"
            />

            <div className="flex gap-1 pt-1">
              <button
                onClick={() => setSoftBrushConfig({ softBrushZOrder: 'aboveGrid' })}
                className={`flex-1 py-1 rounded text-[10px] font-medium cursor-pointer border ${
                  softBrushZOrder === 'aboveGrid'
                    ? 'bg-[#DB2777] text-white border-[#DB2777]'
                    : 'bg-white text-[#831843] border-[#FBCFE8]'
                }`}
              >
                {isAr ? 'فوق الخطوط' : 'Above Grid'}
              </button>
              <button
                onClick={() => setSoftBrushConfig({ softBrushZOrder: 'belowGrid' })}
                className={`flex-1 py-1 rounded text-[10px] font-medium cursor-pointer border ${
                  softBrushZOrder === 'belowGrid'
                    ? 'bg-[#DB2777] text-white border-[#DB2777]'
                    : 'bg-white text-[#831843] border-[#FBCFE8]'
                }`}
              >
                {isAr ? 'تحت الخطوط' : 'Below Grid'}
              </button>
            </div>

            {softStrokes.length > 0 && (
              <button
                onClick={clearSoftStrokes}
                className="w-full py-1 text-[10px] text-[#BE185D] hover:bg-white rounded border border-[#FBCFE8] cursor-pointer"
              >
                {isAr ? `مسح لمسات الفرشاة (${softStrokes.length})` : `Clear Soft Strokes (${softStrokes.length})`}
              </button>
            )}
          </div>
        </div>

        {/* Symmetry & Mirror */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-[#52637A]">
            {isAr ? 'التماثل الحي (لرسم الشخصيات)' : 'Live Symmetry'}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => updateGridSettings({ mirrorX: !settings.mirrorX })}
              className={`py-1.5 px-2 rounded border text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer ${
                settings.mirrorX
                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]'
                  : 'bg-white border-[#CBD5E1] text-[#334155]'
              }`}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'أفقي' : 'Mirror X'}</span>
            </button>
            <button
              onClick={() => updateGridSettings({ mirrorY: !settings.mirrorY })}
              className={`py-1.5 px-2 rounded border text-[11px] font-medium flex items-center justify-center gap-1 cursor-pointer ${
                settings.mirrorY
                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#2563EB]'
                  : 'bg-white border-[#CBD5E1] text-[#334155]'
              }`}
            >
              <FlipVertical2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'عمودي' : 'Mirror Y'}</span>
            </button>
          </div>
        </div>

        {/* Multi-Craft Preview Mode Switcher (Grid / Cross-Stitch X / Perler Beads / Clean!) */}
        <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#52637A]">
            {isAr ? 'نمط العرض الحرفي' : 'Craft Preview Mode'}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {(
              [
                ['grid', 'شبكة مربعات', 'Grid'],
                ['crossStitch', 'تطريز ✕', 'Cross-Stitch'],
                ['perlerBeads', 'خرز حراري ◉', 'Perler Beads'],
                ['clean', 'صافي بلا شبكة', 'Clean Art'],
              ] as [GridPreviewStyle, string, string][]
            ).map(([ps, ar, en]) => {
              const active = (settings.previewStyle || 'grid') === ps;
              return (
                <button
                  key={ps}
                  data-testid={`preview-style-${ps}`}
                  onClick={() => updateGridSettings({ previewStyle: ps })}
                  className={`py-1 px-1.5 rounded border text-[10px] font-semibold cursor-pointer ${
                    active
                      ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                      : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {isAr ? ar : en}
                </button>
              );
            })}
          </div>
        </div>

        {/* Grid Dimensions & Aspect Ratio */}
        <div className="space-y-2 pt-2 border-t border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#52637A]">
            {isAr ? 'أبعاد ونوع الشبكة' : 'Grid Dimensions & Gauge'}
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              min={4}
              max={120}
              value={draftW}
              onChange={(e) => setDraftW(Number(e.target.value))}
              className="w-14 px-1.5 py-1 text-xs font-mono-num border border-[#CBD5E1] rounded"
            />
            <span className="text-xs text-[#64748B]">×</span>
            <input
              type="number"
              min={4}
              max={120}
              value={draftH}
              onChange={(e) => setDraftH(Number(e.target.value))}
              className="w-14 px-1.5 py-1 text-xs font-mono-num border border-[#CBD5E1] rounded"
            />
            <button
              onClick={() => resizePixelGrid(draftW, draftH)}
              className="flex-1 py-1 px-2 text-[11px] font-medium bg-[#1E293B] text-white rounded hover:bg-[#334155] cursor-pointer"
            >
              {isAr ? 'تطبيق' : 'Apply'}
            </button>
          </div>

          <select
            value={settings.cellAspectRatio}
            onChange={(e) => updateGridSettings({ cellAspectRatio: Number(e.target.value) })}
            className="w-full px-2 py-1 text-[11px] border border-[#CBD5E1] rounded bg-white"
          >
            <option value={1.0}>{isAr ? 'مربع 1:1 (بكسل / تطريز / خرز)' : '1:1 Square (Pixel / Cross Stitch)'}</option>
            <option value={1.18}>{isAr ? 'كروشيه حشو (1:1.18)' : '1:1.18 Tapestry Crochet (SC)'}</option>
            <option value={0.82}>{isAr ? 'تريكو (1:0.82)' : '1:0.82 Knitting Gauge'}</option>
          </select>

          <div className="space-y-1 text-xs text-[#334155]">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showGrid}
                onChange={(e) => updateGridSettings({ showGrid: e.target.checked })}
                className="accent-[#2563EB]"
              />
              <Grid3X3 className="w-3.5 h-3.5 text-[#52637A]" />
              <span className="flex-1">{isAr ? 'خطوط الشبكة' : 'Grid Lines'}</span>
              <input
                type="color"
                value={settings.gridColor}
                onChange={(e) => updateGridSettings({ gridColor: e.target.value })}
                title={isAr ? 'لون خطوط الشبكة' : 'Grid Line Color'}
                className="w-5 h-5 rounded border border-[#CBD5E1] cursor-pointer"
              />
            </label>
            <div className="flex items-center justify-between text-[11px] text-[#52637A]">
              <span>{isAr ? 'سمك خطوط الشبكة (موحّد):' : 'Uniform Line Width:'}</span>
              <select
                value={Math.max(1, Math.round(settings.gridThickness))}
                onChange={(e) =>
                  updateGridSettings({ gridThickness: Number(e.target.value), majorEvery: 0 })
                }
                className="px-1.5 py-0.5 border border-[#CBD5E1] rounded bg-white text-[11px] font-mono-num"
              >
                <option value={1}>1px</option>
                <option value={2}>2px</option>
              </select>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showNumbers}
                onChange={(e) => updateGridSettings({ showNumbers: e.target.checked })}
                className="accent-[#2563EB]"
              />
              <Hash className="w-3.5 h-3.5 text-[#52637A]" />
              <span>{isAr ? 'ترقيم الصفوف والأعمدة' : 'Row & Col Numbers'}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showSymbols}
                onChange={(e) => updateGridSettings({ showSymbols: e.target.checked })}
                className="accent-[#2563EB]"
              />
              <span className="text-[11px] w-3.5 text-center font-bold">★</span>
              <span>{isAr ? 'رموز الألوان للطباعة' : 'Print Symbols'}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.leftHanded}
                onChange={(e) => updateGridSettings({ leftHanded: e.target.checked })}
                className="accent-[#2563EB]"
              />
              <span>{isAr ? 'وضع الأعسر (Left-Handed)' : 'Left-Handed Numbering'}</span>
            </label>
          </div>
        </div>

        {/* Grid Transforms (Flip / Rotate / Nudge) */}
        <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#52637A]">
            {isAr ? 'تحويل وتحريك الرسمة' : 'Transform & Nudge'}
          </div>
          <div className="grid grid-cols-3 gap-1">
            <button
              onClick={() => transformPixelGrid('flipH')}
              title={isAr ? 'عكس أفقي' : 'Flip Horizontal'}
              className="py-1 px-1 rounded border border-[#CBD5E1] hover:bg-[#F3F6FA] text-[10px] font-medium flex items-center justify-center gap-0.5 cursor-pointer"
            >
              <FlipHorizontal2 className="w-3 h-3" />
              <span>{isAr ? 'عكس' : 'Flip H'}</span>
            </button>
            <button
              onClick={() => transformPixelGrid('flipV')}
              title={isAr ? 'عكس عمودي' : 'Flip Vertical'}
              className="py-1 px-1 rounded border border-[#CBD5E1] hover:bg-[#F3F6FA] text-[10px] font-medium flex items-center justify-center gap-0.5 cursor-pointer"
            >
              <FlipVertical2 className="w-3 h-3" />
              <span>{isAr ? 'قلب' : 'Flip V'}</span>
            </button>
            <button
              onClick={() => transformPixelGrid('rotate90')}
              title={isAr ? 'تدوير 90°' : 'Rotate 90°'}
              className="py-1 px-1 rounded border border-[#CBD5E1] hover:bg-[#F3F6FA] text-[10px] font-medium flex items-center justify-center gap-0.5 cursor-pointer"
            >
              <RotateCw className="w-3 h-3" />
              <span>90°</span>
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1">
            <button onClick={() => transformPixelGrid('shiftUp')} className="py-1 rounded border border-[#E2E8F0] hover:bg-[#F3F6FA] flex justify-center cursor-pointer" title="Shift Up"><ArrowUp className="w-3 h-3" /></button>
            <button onClick={() => transformPixelGrid('shiftDown')} className="py-1 rounded border border-[#E2E8F0] hover:bg-[#F3F6FA] flex justify-center cursor-pointer" title="Shift Down"><ArrowDown className="w-3 h-3" /></button>
            <button onClick={() => transformPixelGrid('shiftLeft')} className="py-1 rounded border border-[#E2E8F0] hover:bg-[#F3F6FA] flex justify-center cursor-pointer" title="Shift Left"><ArrowLeft className="w-3 h-3" /></button>
            <button onClick={() => transformPixelGrid('shiftRight')} className="py-1 rounded border border-[#E2E8F0] hover:bg-[#F3F6FA] flex justify-center cursor-pointer" title="Shift Right"><ArrowRight className="w-3 h-3" /></button>
          </div>
        </div>

        {/* Pixel Text Stamper (Alpha Patterns / BraceletBook style!) */}
        <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
          <div className="text-[11px] font-semibold text-[#52637A] flex items-center gap-1">
            <Type className="w-3.5 h-3.5" />
            <span>{isAr ? 'ختم نص بالبكسل (أسماء/أرقام)' : 'Stamp Pixel Text'}</span>
          </div>
          <div className="flex gap-1">
            <input
              type="text"
              value={stampText}
              onChange={(e) => setStampText(e.target.value)}
              placeholder={isAr ? 'مثال: LOVE أو 2026' : 'e.g. LOVE / 2026'}
              className="flex-1 min-w-0 px-2 py-1 text-xs border border-[#CBD5E1] rounded"
            />
            <button
              onClick={() => {
                if (stampText.trim()) {
                  stampTextOnGrid(stampText);
                  setStampText('');
                }
              }}
              className="px-2 py-1 rounded bg-[#1E293B] text-white text-[10px] font-semibold cursor-pointer"
            >
              {isAr ? 'ختم' : 'Stamp'}
            </button>
          </div>
        </div>

        {/* Reference Image Tracing Underlay (like ibisPaint X & Stitch Fiddle!) */}
        <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[#52637A] flex items-center gap-1">
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{isAr ? 'صورة شفافة للشف والتتبع' : 'Tracing Image Layer'}</span>
            </span>
            {referenceOverlay?.dataUrl && (
              <button
                onClick={() => updateReferenceOverlay({ visible: !referenceOverlay.visible })}
                className="text-[#2563EB] cursor-pointer"
              >
                {referenceOverlay.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>
          <input
            ref={refImgInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') {
                  updateReferenceOverlay({ dataUrl: reader.result, visible: true, opacity: 0.38 });
                }
              };
              reader.readAsDataURL(file);
              e.target.value = '';
            }}
          />
          <div className="flex gap-1">
            <button
              onClick={() => refImgInputRef.current?.click()}
              className="flex-1 py-1.5 px-2 rounded border border-[#CBD5E1] hover:bg-[#F3F6FA] text-[10px] font-medium text-[#334155] cursor-pointer"
            >
              {isAr ? (referenceOverlay?.dataUrl ? 'تغيير الصورة' : 'ارفع صورة للشف فوقها') : 'Upload Trace Photo'}
            </button>
            {referenceOverlay?.dataUrl && (
              <button
                onClick={() => updateReferenceOverlay({ dataUrl: null })}
                className="px-2 py-1 rounded border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
          {referenceOverlay?.dataUrl && (
            <div className="space-y-1 text-[10px] text-[#52637A]">
              <div className="flex justify-between">
                <span>{isAr ? 'شفافية الشف' : 'Trace Opacity'}</span>
                <span className="font-mono-num">{Math.round(referenceOverlay.opacity * 100)}%</span>
              </div>
              <input
                dir="ltr"
                type="range"
                min={0.1}
                max={0.85}
                step={0.05}
                value={referenceOverlay.opacity}
                onChange={(e) => updateReferenceOverlay({ opacity: Number(e.target.value) })}
                className="w-full accent-[#2563EB]"
              />
            </div>
          )}
        </div>

        {/* Bridge to Granny Blanket + Starter Templates */}
        <div className="space-y-1.5 pt-2 border-t border-[#E2E8F0]">
          <button
            onClick={convertPixelGridToGrannyBlanket}
            className="w-full py-2 px-2.5 rounded-md bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>{isAr ? 'تحويل الرسمة لبطانية جراني' : 'Convert to Granny Blanket'}</span>
          </button>

          <div className="text-[10px] font-semibold text-[#52637A] pt-1">
            {isAr ? 'قوالب باترونات جاهزة:' : 'Starter Templates:'}
          </div>
          <div className="grid grid-cols-2 gap-1">
            {(
              [
                ['kuromi', 'كورومي + خدود', 'Kuromi Blush'],
                ['cat', 'قطة كاواي', 'Kawaii Cat'],
                ['heart', 'قلب ألفا', 'Alpha Heart'],
                ['tatreez', 'تطريز هندسي', 'Tatreez Motif'],
              ] as [PixelTemplateId, string, string][]
            ).map(([tid, ar, en]) => (
              <button
                key={tid}
                onClick={() => loadPixelTemplate(tid)}
                className="py-1 px-1.5 rounded border border-[#CBD5E1] hover:border-[#2563EB] hover:bg-[#EFF6FF] text-[10px] font-medium text-[#334155] cursor-pointer"
              >
                {isAr ? ar : en}
              </button>
            ))}
          </div>

          <button
            onClick={clearPixelGrid}
            className="w-full py-1.5 px-2 rounded border border-[#FECACA] hover:bg-[#FEF2F2] text-[10px] font-medium text-[#B91C1C] flex items-center justify-center gap-1 cursor-pointer"
          >
            <Trash2 className="w-3 h-3" />
            <span>{isAr ? 'تفريغ اللوحة بالكامل' : 'Clear Canvas'}</span>
          </button>
        </div>
      </aside>

      {/* Main Drafting Canvas Area */}
      <div className="flex-1 flex flex-col min-w-0 relative drafting-surface">
        {/* Floating Copy / Paste Bar when Selection or Paste Mode is active */}
        {activeTool !== 'pan' && (selectionBox || pasteMode) && (
          <div
            data-testid="selection-action-bar"
            className="absolute top-2.5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-20 bg-[#1E293B]/95 text-white px-3 py-1.5 rounded-full shadow-lg flex items-center gap-2 text-[11px] whitespace-nowrap"
          >
            {selectionBox && (
              <>
                <button
                  data-testid="copy-selection-btn"
                  onClick={() => copySelectionToClipboard(false)}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] font-semibold cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>{isAr ? 'نسخ' : 'Copy'}</span>
                </button>
                <button
                  data-testid="cut-selection-btn"
                  onClick={() => copySelectionToClipboard(true)}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0F766E] hover:bg-[#115E59] font-semibold cursor-pointer"
                >
                  <Scissors className="w-3 h-3" />
                  <span>{isAr ? 'قص' : 'Cut'}</span>
                </button>
                <button
                  data-testid="flip-selection-h-btn"
                  onClick={() => transformSelectionOrClipboard('flipH')}
                  className="p-1 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                  title={isAr ? 'عكس التحديد أفقياً' : 'Flip Selection Horizontal'}
                >
                  <FlipHorizontal2 className="w-3 h-3" />
                </button>
                <button
                  data-testid="flip-selection-v-btn"
                  onClick={() => transformSelectionOrClipboard('flipV')}
                  className="p-1 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                  title={isAr ? 'عكس التحديد عمودياً' : 'Flip Selection Vertical'}
                >
                  <FlipVertical2 className="w-3 h-3" />
                </button>
                <button
                  data-testid="rotate-selection-90-btn"
                  onClick={() => transformSelectionOrClipboard('rotate90')}
                  className="p-1 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                  title={isAr ? 'تدوير التحديد 90°' : 'Rotate Selection 90°'}
                >
                  <RotateCw className="w-3 h-3" />
                </button>
                <button
                  data-testid="clear-selection-btn"
                  onClick={clearSelectionCells}
                  className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DC2626] hover:bg-[#B91C1C] font-semibold cursor-pointer"
                  title={isAr ? 'مسح الخلايا المحددة (Delete)' : 'Clear selected cells (Delete)'}
                >
                  <Trash2 className="w-3 h-3" />
                  <span>{isAr ? 'مسح' : 'Clear'}</span>
                </button>
              </>
            )}
            {pasteMode && clipboardRegion && (
              <>
                <span className="flex items-center gap-1 text-[#5EEAD4] font-semibold">
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>{isAr ? 'انقر للصق' : 'Click to paste'}</span>
                </span>
                <button
                  onClick={() => transformSelectionOrClipboard('flipH')}
                  className="p-1 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                  title={isAr ? 'عكس قبل اللصق' : 'Flip before paste'}
                >
                  <FlipHorizontal2 className="w-3 h-3" />
                </button>
                <button
                  onClick={() => transformSelectionOrClipboard('rotate90')}
                  className="p-1 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
                  title={isAr ? 'تدوير 90° قبل اللصق' : 'Rotate 90° before paste'}
                >
                  <RotateCw className="w-3 h-3" />
                </button>
              </>
            )}
            <button
              onClick={() => {
                setSelectionBox(null);
                setPasteMode(false);
              }}
              className="p-1 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
              aria-label="Clear selection"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Floating Safe Pan & Zoom Bar when Hand tool is active (zero accidental edits!) */}
        {activeTool === 'pan' && (
          <div
            data-testid="pan-mode-banner"
            className="absolute top-2.5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-20 bg-[#1E293B]/95 text-white px-3 py-1.5 rounded-full shadow-lg flex items-center gap-2 text-[11px] whitespace-nowrap"
          >
            <Hand className="w-3.5 h-3.5 text-[#38BDF8]" />
            <span className="font-medium hidden sm:inline">
              {isAr ? 'وضع التصفح والتقريب (الرسم مقفل)' : 'Pan & Zoom Mode (Drawing Locked)'}
            </span>
            <div className="flex items-center gap-1 border-s border-white/20 ps-2">
              <button
                data-testid="pan-zoom-out"
                onClick={() => setZoom((z) => Math.max(6, z - 4))}
                className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                title={isAr ? 'تصغير' : 'Zoom Out'}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono-num text-[11px] w-10 text-center">
                {Math.round((zoom / 22) * 100)}%
              </span>
              <button
                data-testid="pan-zoom-in"
                onClick={() => setZoom((z) => Math.min(56, z + 4))}
                className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
                title={isAr ? 'تكبير' : 'Zoom In'}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={fitCanvasToViewport}
                className="px-2 py-0.5 rounded-full bg-[#2563EB] hover:bg-[#1D4ED8] text-[10px] font-semibold cursor-pointer"
              >
                {isAr ? 'ملاءمة' : 'Fit'}
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Canvas Viewport: Safe m-auto centering + dir="ltr" so ALL 4 edges (Top/Right/Bottom/Left) are 100% reachable when zoomed!
            Wheel & 2-finger pinch zoom ONLY work when the dedicated Pan/Zoom tool is explicitly active! */}
        <div
          ref={containerRef}
          dir="ltr"
          data-testid="pixel-scroll-viewport"
          onWheel={(e) => {
            if (activeTool === 'pan') {
              e.preventDefault();
              setZoom((z) => Math.max(6, Math.min(56, z + (e.deltaY < 0 ? 3 : -3))));
            }
          }}
          onTouchStart={(e) => {
            if (activeTool === 'pan' && e.touches.length === 2) {
              e.preventDefault();
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              pinchDistRef.current = Math.hypot(dx, dy);
              pinchStartZoomRef.current = zoom;
            }
          }}
          onTouchMove={(e) => {
            if (activeTool === 'pan' && e.touches.length === 2 && pinchDistRef.current) {
              e.preventDefault();
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              const ratio = Math.hypot(dx, dy) / pinchDistRef.current;
              setZoom(Math.max(8, Math.min(56, Math.round(pinchStartZoomRef.current * ratio))));
            }
          }}
          onTouchEnd={() => {
            pinchDistRef.current = null;
          }}
          className={`flex-1 overflow-auto flex overscroll-contain ${
            activeTool === 'pan' || selectionBox || pasteMode
              ? 'pt-14 pb-4 px-3 sm:px-6'
              : 'p-3 sm:p-6'
          }`}
        >
          <div className="m-auto shrink-0">
            <canvas
              ref={canvasRef}
              data-testid="pixel-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onDoubleClick={() => {
                if (activeTool === 'pan') {
                  setZoom((z) => (z > 24 ? 14 : 32));
                }
              }}
              onPointerLeave={() => setHoverCell(null)}
              className={`block shadow-md border border-[#CBD5E1] touch-none bg-white ${
                activeTool === 'pan'
                  ? isPanning
                    ? 'cursor-grabbing'
                    : 'cursor-grab'
                  : 'cursor-crosshair'
              }`}
            />
          </div>
        </div>

        {/* Live 1:1 & Seamless Tile Repeat (2×2 / 3×3) Mini-Preview Floating Card */}
        {showMiniPreview && (
          <div className="hidden sm:flex flex-col items-center gap-1.5 absolute bottom-12 end-3 bg-white/95 p-2 rounded-lg border border-[#CBD5E1] shadow-md z-10">
            <div className="w-full flex items-center justify-between gap-2 text-[9px] font-semibold text-[#52637A]">
              <span>{isAr ? (tileRepeat === 1 ? 'معاينة 1:1' : `تكرار ${tileRepeat}×${tileRepeat}`) : tileRepeat === 1 ? 'Live 1:1' : `Tile ${tileRepeat}×${tileRepeat}`}</span>
              <div className="flex items-center gap-0.5" dir="ltr">
                {([1, 2, 3] as const).map((r) => (
                  <button
                    key={r}
                    data-testid={`tile-repeat-${r}`}
                    onClick={() => setTileRepeat(r)}
                    className={`px-1 py-0.2 rounded text-[8px] font-mono-num cursor-pointer ${
                      tileRepeat === r
                        ? 'bg-[#2563EB] text-white font-bold'
                        : 'bg-[#F1F5F9] text-[#475569] hover:bg-[#E2E8F0]'
                    }`}
                  >
                    {r}×
                  </button>
                ))}
                <button onClick={() => setShowMiniPreview(false)} className="hover:text-[#1E293B] ms-1 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              </div>
            </div>
            <canvas ref={miniCanvasRef} className="border border-[#E2E8F0] rounded-xs" />
          </div>
        )}
        {!showMiniPreview && (
          <button
            onClick={() => setShowMiniPreview(true)}
            className="hidden sm:flex items-center gap-1 absolute bottom-12 end-3 bg-white/95 px-2 py-1 rounded-md border border-[#CBD5E1] text-[10px] font-medium text-[#334155] shadow-xs cursor-pointer"
          >
            <Eye className="w-3 h-3" />
            <span>{isAr ? 'معاينة 1:1' : '1:1 Preview'}</span>
          </button>
        )}

        {/* Bottom Floating Status, Stitch Breakdown & Zoom Bar (hidden in Zen mode for pure canvas!) */}
        {!zenMode && (
          <div className="min-h-9 bg-white/95 border-t border-[#D5DCE4] px-3 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569] shrink-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono-num font-semibold text-[#1E293B]">
                {width} × {height}
              </span>
              {hoverCell &&
                hoverCell.x >= 0 &&
                hoverCell.x < width &&
                hoverCell.y >= 0 &&
                hoverCell.y < height && (
                  <span className="text-[#2563EB] font-semibold font-mono-num">
                    {isAr ? 'ع' : 'C'}:
                    {settings.leftHanded ? hoverCell.x + 1 : width - hoverCell.x}{' '}
                    {isAr ? 'س' : 'R'}:
                    {settings.bottomUpNumbers ? height - hoverCell.y : hoverCell.y + 1}
                  </span>
                )}
              <div className="hidden md:flex items-center gap-1.5 border-s border-[#CBD5E1] ps-2.5">
                {colorBreakdown.map(([hex, count]) => (
                  <button
                    key={hex}
                    onClick={() => setActiveColor(hex)}
                    title={`${hex}: ${count}`}
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] hover:border-[#2563EB] cursor-pointer"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-xs border border-black/20"
                      style={{ backgroundColor: hex }}
                    />
                    <span className="font-mono-num text-[10px]">{count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setZoom((z) => Math.max(8, z - 4))}
                className="p-1 rounded hover:bg-[#F1F5F9] cursor-pointer"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="w-12 text-center font-mono-num font-semibold">{Math.round((zoom / 22) * 100)}%</span>
              <button
                onClick={() => setZoom((z) => Math.min(48, z + 4))}
                className="p-1 rounded hover:bg-[#F1F5F9] cursor-pointer"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={fitCanvasToViewport}
                className="p-1 rounded hover:bg-[#F1F5F9] cursor-pointer ms-1"
                title={isAr ? 'ملاءمة الشاشة' : 'Fit to Screen'}
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Mobile Quick Color Dots + Thumb-Zone Quick Drawing Strip (hidden in Zen mode!) */}
        {!zenMode && (
          <div className="md:hidden bg-white border-t border-[#D5DCE4] shrink-0">
            {/* 1-Tap Quick Palette Dots on Phone so you don't even have to open the Color Sheet! */}
            <div className="px-2 pt-1.5 pb-1 flex items-center gap-1.5 overflow-x-auto border-b border-[#F1F5F9]">
              {userPalette.slice(0, 10).map((c) => {
                const isSelected = c.hex === activeColor;
                return (
                  <button
                    key={c.id}
                    onClick={() => setActiveColor(c.hex)}
                    aria-label={c.nameAr || c.name}
                    className={`w-6 h-6 rounded-full border shrink-0 transition-transform cursor-pointer ${
                      isSelected
                        ? 'ring-2 ring-[#2563EB] ring-offset-1 border-black/30 scale-110'
                        : 'border-black/20'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>

            <div
              data-testid="mobile-pixel-bar"
              className="px-2 py-1.5 flex items-center justify-between gap-1"
            >
              {/* Active Color Pill -> Opens Colors Bottom Sheet */}
              <button
                data-testid="mobile-open-colors-btn"
                onClick={() => setMobileColorDrawerOpen(true)}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] shrink-0 cursor-pointer"
                title={isAr ? 'الألوان والخيوط' : 'Colors & Yarns'}
              >
                <span
                  className="w-5 h-5 rounded-full border border-black/25 shadow-2xs"
                  style={{ backgroundColor: activeColor }}
                />
                <span className="text-[11px] font-semibold text-[#1E293B]">
                  {isAr ? 'الألوان' : 'Color'}
                </span>
              </button>

              {/* Core Quick Drawing Tools (with Hand/Pan right beside Pencil!) */}
              <div className="flex items-center gap-1 overflow-x-auto">
                {[
                  { id: 'pencil' as PixelTool, icon: <Pencil className="w-4 h-4" />, label: isAr ? 'قلم' : 'Pen' },
                  { id: 'pan' as PixelTool, icon: <Hand className="w-4 h-4" />, label: isAr ? 'تصفح وتقريب' : 'Pan & Zoom' },
                  { id: 'eraser' as PixelTool, icon: <Eraser className="w-4 h-4" />, label: isAr ? 'مسح' : 'Erase' },
                  { id: 'softBrush' as PixelTool, icon: <Sparkles className="w-4 h-4" />, label: isAr ? 'فرشاة' : 'Soft', pink: true },
                  { id: 'fill' as PixelTool, icon: <PaintBucket className="w-4 h-4" />, label: isAr ? 'تعبئة' : 'Fill' },
                ].map((qt) => {
                  const active = activeTool === qt.id;
                  return (
                    <button
                      key={qt.id}
                      data-testid={`mobile-tool-${qt.id}`}
                      onClick={() => setActiveTool(qt.id)}
                      className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer ${
                        active
                          ? qt.pink
                            ? 'bg-[#FDF2F8] border-[#EC4899] text-[#BE185D]'
                            : 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                          : 'bg-white border-[#E2E8F0] text-[#334155]'
                      }`}
                      title={qt.label}
                    >
                      {qt.icon}
                    </button>
                  );
                })}

                <button
                  onClick={() => updateGridSettings({ mirrorX: !settings.mirrorX })}
                  className={`p-2 rounded-lg border flex items-center justify-center cursor-pointer ${
                    settings.mirrorX
                      ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                      : 'bg-white border-[#E2E8F0] text-[#334155]'
                  }`}
                  title={isAr ? 'تماثل أفقي' : 'Mirror X'}
                >
                  <FlipHorizontal2 className="w-4 h-4" />
                </button>
              </div>

              {/* All Tools & Settings Bottom Sheet Trigger */}
              <button
                data-testid="mobile-open-tools-btn"
                onClick={() => setMobileToolsDrawerOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#1E293B] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{isAr ? 'الأدوات' : 'Tools'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
