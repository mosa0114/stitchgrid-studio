import React, { useEffect, useRef, useState } from 'react';
import { X, Download, Shirt, ShoppingBag, Square, Sparkles, Grid2X2 } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { PixelGridState } from '../types/studio';

export type MockupProduct = 'tote' | 'pillow' | 'sweater' | 'beanie' | 'blanket';
export type MockupRepeat = 'center' | 'tile2' | 'tile3' | 'band';
export type MockupTexture = 'crochet' | 'knit' | 'clean';

/**
 * Renders the user's PixelGrid (including soft blush strokes!) into an offscreen pattern canvas
 * with optional Knit V-Stitch or Crochet SC fabric texture overlay.
 */
function buildPatternTileCanvas(
  grid: PixelGridState,
  texture: MockupTexture,
  cellPx = 14
): HTMLCanvasElement {
  const { width, height, cells, backgroundColor, softStrokes, settings } = grid;
  const c = document.createElement('canvas');
  c.width = width * cellPx;
  c.height = height * cellPx;
  const ctx = c.getContext('2d')!;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const hex = cells[y * width + x] || backgroundColor;
      const px = x * cellPx;
      const py = y * cellPx;
      ctx.fillStyle = hex;
      ctx.fillRect(px, py, cellPx, cellPx);

      if (texture === 'knit') {
        // Interlocking V-stitch knit shading (like Fair Isle knitwear!)
        ctx.strokeStyle = 'rgba(0,0,0,0.16)';
        ctx.lineWidth = Math.max(1, cellPx * 0.11);
        ctx.beginPath();
        ctx.moveTo(px + cellPx * 0.16, py + cellPx * 0.12);
        ctx.lineTo(px + cellPx * 0.5, py + cellPx * 0.88);
        ctx.lineTo(px + cellPx * 0.84, py + cellPx * 0.12);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = Math.max(0.8, cellPx * 0.08);
        ctx.beginPath();
        ctx.moveTo(px + cellPx * 0.25, py + cellPx * 0.2);
        ctx.lineTo(px + cellPx * 0.5, py + cellPx * 0.72);
        ctx.stroke();
      } else if (texture === 'crochet') {
        // Tactile single-crochet (SC) woven knot & top loop ridge
        ctx.strokeStyle = 'rgba(0,0,0,0.15)';
        ctx.lineWidth = Math.max(1, cellPx * 0.1);
        ctx.strokeRect(px + 0.5, py + 0.5, cellPx - 1, cellPx - 1);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(px + cellPx * 0.18, py + cellPx * 0.18, cellPx * 0.64, cellPx * 0.22);
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        ctx.fillRect(px + cellPx * 0.24, py + cellPx * 0.56, cellPx * 0.52, cellPx * 0.2);
      }
    }
  }

  // Render soft blush / overlay strokes cleanly onto the fabric tile
  if (settings.showSoftLayer && softStrokes.length > 0) {
    for (const stroke of softStrokes) {
      if (stroke.points.length === 0) continue;
      ctx.save();
      ctx.globalAlpha = stroke.opacity;
      if (stroke.blur > 0) ctx.filter = `blur(${Math.max(1, (stroke.blur * cellPx) / 14)}px)`;
      ctx.fillStyle = stroke.color;
      ctx.strokeStyle = stroke.color;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = stroke.size * cellPx;
      ctx.beginPath();
      if (stroke.points.length === 1) {
        ctx.arc(
          stroke.points[0].x * cellPx,
          stroke.points[0].y * cellPx,
          (stroke.size * cellPx) / 2,
          0,
          Math.PI * 2
        );
        ctx.fill();
      } else {
        ctx.moveTo(stroke.points[0].x * cellPx, stroke.points[0].y * cellPx);
        for (let i = 1; i < stroke.points.length; i++) {
          ctx.lineTo(stroke.points[i].x * cellPx, stroke.points[i].y * cellPx);
        }
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  return c;
}

function drawPatternInBox(
  ctx: CanvasRenderingContext2D,
  tile: HTMLCanvasElement,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  repeat: MockupRepeat
) {
  const aspect = tile.width / Math.max(1, tile.height);
  ctx.imageSmoothingEnabled = true;

  if (repeat === 'center') {
    const pad = 0.08;
    const availW = bw * (1 - pad * 2);
    const availH = bh * (1 - pad * 2);
    let drawW = availW;
    let drawH = drawW / aspect;
    if (drawH > availH) {
      drawH = availH;
      drawW = drawH * aspect;
    }
    ctx.drawImage(tile, bx + (bw - drawW) / 2, by + (bh - drawH) / 2, drawW, drawH);
    return;
  }

  if (repeat === 'band') {
    const bandH = bh * 0.42;
    const tileW = bandH * aspect;
    const y0 = by + (bh - bandH) / 2;
    const startX = bx - tileW;
    for (let x = startX; x < bx + bw + tileW; x += tileW) {
      ctx.drawImage(tile, x, y0, tileW, bandH);
    }
    return;
  }

  const cols = repeat === 'tile2' ? 2 : 3;
  const tileW = bw / cols;
  const tileH = tileW / aspect;
  const rows = Math.ceil(bh / tileH) + 1;
  const offsetY = by + (bh - rows * tileH) / 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.drawImage(tile, bx + c * tileW, offsetY + r * tileH, tileW, tileH);
    }
  }
}

function renderMockupCanvas(
  canvas: HTMLCanvasElement,
  grid: PixelGridState,
  product: MockupProduct,
  repeat: MockupRepeat,
  texture: MockupTexture,
  baseColor: string,
  size = 640
) {
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const s = size / 640; // Scale factor so 640px preview & 1080px PNG export look identical!
  ctx.save();
  ctx.scale(s, s);

  // Soft studio backdrop gradient
  const bg = ctx.createRadialGradient(320, 260, 40, 320, 320, 440);
  bg.addColorStop(0, '#F8FAFC');
  bg.addColorStop(1, '#DCE4EE');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 640, 640);

  // Subtle soft floor drop shadow
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.filter = 'blur(18px)';
  ctx.beginPath();
  ctx.ellipse(320, 565, 190, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tile = buildPatternTileCanvas(grid, texture, 14);

  const applyFabricLighting = (cx: number, cy: number, rx: number, ry: number) => {
    const shade = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
    shade.addColorStop(0, 'rgba(255,255,255,0.20)');
    shade.addColorStop(0.45, 'rgba(255,255,255,0.0)');
    shade.addColorStop(0.85, 'rgba(15,23,42,0.14)');
    shade.addColorStop(1, 'rgba(15,23,42,0.28)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 640, 640);
  };

  if (product === 'tote') {
    // Handles behind top edge
    ctx.save();
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(225, 215);
    ctx.bezierCurveTo(220, 82, 420, 82, 415, 215);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(15,23,42,0.20)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // Tote bag body path
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(138, 200);
    ctx.lineTo(502, 200);
    ctx.quadraticCurveTo(516, 380, 488, 540);
    ctx.quadraticCurveTo(320, 558, 152, 540);
    ctx.quadraticCurveTo(124, 380, 138, 200);
    ctx.closePath();
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.clip();

    drawPatternInBox(ctx, tile, 150, 224, 340, 300, repeat);

    // Subtle top hem stitch & vertical side folds
    ctx.strokeStyle = 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(135, 224);
    ctx.lineTo(505, 224);
    ctx.stroke();
    ctx.setLineDash([]);

    applyFabricLighting(320, 370, 190, 180);
    ctx.restore();

    // Crisp outer contour
    ctx.strokeStyle = 'rgba(15,23,42,0.25)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(138, 200);
    ctx.lineTo(502, 200);
    ctx.quadraticCurveTo(516, 380, 488, 540);
    ctx.quadraticCurveTo(320, 558, 152, 540);
    ctx.quadraticCurveTo(124, 380, 138, 200);
    ctx.closePath();
    ctx.stroke();
  } else if (product === 'pillow') {
    // Plump curved cushion silhouette
    const drawPillowPath = () => {
      ctx.beginPath();
      ctx.moveTo(125, 130);
      ctx.quadraticCurveTo(320, 96, 515, 130);
      ctx.quadraticCurveTo(548, 320, 515, 510);
      ctx.quadraticCurveTo(320, 544, 125, 510);
      ctx.quadraticCurveTo(92, 320, 125, 130);
      ctx.closePath();
    };

    ctx.save();
    drawPillowPath();
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.clip();

    drawPatternInBox(ctx, tile, 128, 128, 384, 384, repeat);

    // 3D cushion puff lighting
    const puff = ctx.createRadialGradient(270, 250, 30, 320, 320, 275);
    puff.addColorStop(0, 'rgba(255,255,255,0.22)');
    puff.addColorStop(0.65, 'rgba(255,255,255,0)');
    puff.addColorStop(1, 'rgba(15,23,42,0.32)');
    ctx.fillStyle = puff;
    ctx.fillRect(80, 80, 480, 480);
    ctx.restore();

    // Seam outline
    ctx.strokeStyle = 'rgba(15,23,42,0.26)';
    ctx.lineWidth = 2.4;
    drawPillowPath();
    ctx.stroke();
  } else if (product === 'sweater') {
    // Classic crewneck knit sweater silhouette
    const drawSweaterPath = () => {
      ctx.beginPath();
      ctx.moveTo(255, 120);
      ctx.quadraticCurveTo(320, 152, 385, 120); // Neckline
      ctx.lineTo(465, 148);
      ctx.lineTo(568, 368);
      ctx.lineTo(506, 396);
      ctx.lineTo(454, 278);
      ctx.lineTo(454, 528);
      ctx.lineTo(186, 528);
      ctx.lineTo(186, 278);
      ctx.lineTo(134, 396);
      ctx.lineTo(72, 368);
      ctx.lineTo(175, 148);
      ctx.closePath();
    };

    ctx.save();
    drawSweaterPath();
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.clip();

    drawPatternInBox(ctx, tile, 186, 175, 268, 315, repeat);

    // Ribbed bottom hem & neckline collar detail
    ctx.fillStyle = 'rgba(15,23,42,0.14)';
    ctx.fillRect(184, 496, 272, 34);
    ctx.strokeStyle = 'rgba(15,23,42,0.22)';
    ctx.lineWidth = 2;
    for (let rx = 194; rx < 454; rx += 10) {
      ctx.beginPath();
      ctx.moveTo(rx, 496);
      ctx.lineTo(rx, 528);
      ctx.stroke();
    }

    // Neck collar rib
    ctx.strokeStyle = 'rgba(15,23,42,0.28)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(252, 122);
    ctx.quadraticCurveTo(320, 158, 388, 122);
    ctx.stroke();

    applyFabricLighting(320, 320, 250, 220);
    ctx.restore();

    ctx.strokeStyle = 'rgba(15,23,42,0.26)';
    ctx.lineWidth = 2.2;
    drawSweaterPath();
    ctx.stroke();
  } else if (product === 'beanie') {
    // Fluffy Pom-Pom on top
    ctx.save();
    ctx.fillStyle = baseColor;
    ctx.beginPath();
    ctx.arc(320, 126, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15,23,42,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Yarn texture radial wisps on pom-pom
    for (let a = 0; a < 24; a++) {
      const ang = (a * Math.PI * 2) / 24;
      ctx.beginPath();
      ctx.moveTo(320 + Math.cos(ang) * 16, 126 + Math.sin(ang) * 16);
      ctx.lineTo(320 + Math.cos(ang) * 44, 126 + Math.sin(ang) * 44);
      ctx.strokeStyle = a % 2 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(15,23,42,0.16)';
      ctx.stroke();
    }
    ctx.restore();

    // Beanie dome path
    const drawDome = () => {
      ctx.beginPath();
      ctx.moveTo(148, 435);
      ctx.bezierCurveTo(146, 200, 220, 152, 320, 152);
      ctx.bezierCurveTo(420, 152, 494, 200, 492, 435);
      ctx.closePath();
    };
    ctx.save();
    drawDome();
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.clip();

    drawPatternInBox(ctx, tile, 154, 184, 332, 240, repeat);
    applyFabricLighting(320, 300, 180, 150);
    ctx.restore();

    ctx.strokeStyle = 'rgba(15,23,42,0.26)';
    ctx.lineWidth = 2.2;
    drawDome();
    ctx.stroke();

    // Ribbed folded brim cuff
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(136, 424, 368, 92, 22);
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = 'rgba(15,23,42,0.08)';
    ctx.fillRect(136, 424, 368, 92);
    for (let x = 148; x < 498; x += 14) {
      ctx.strokeStyle = 'rgba(15,23,42,0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 424);
      ctx.lineTo(x, 516);
      ctx.stroke();
    }
    applyFabricLighting(320, 470, 190, 50);
    ctx.restore();
    ctx.strokeStyle = 'rgba(15,23,42,0.26)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(136, 424, 368, 92, 22);
    ctx.stroke();
  } else {
    // Cozy Draped Blanket / Scarf with Fringe Tassels
    // Side tassels
    ctx.save();
    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let y = 146; y <= 494; y += 16) {
      ctx.beginPath();
      ctx.moveTo(106, y);
      ctx.lineTo(74, y + (y % 32 === 0 ? 4 : -2));
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(534, y);
      ctx.lineTo(566, y + (y % 32 === 0 ? -2 : 4));
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(106, 130, 428, 380, 16);
    ctx.fillStyle = baseColor;
    ctx.fill();
    ctx.clip();

    drawPatternInBox(ctx, tile, 122, 146, 396, 348, repeat);

    // Subtle blanket fold creases
    const fold = ctx.createLinearGradient(106, 130, 534, 130);
    fold.addColorStop(0, 'rgba(15,23,42,0.12)');
    fold.addColorStop(0.28, 'rgba(255,255,255,0.10)');
    fold.addColorStop(0.5, 'rgba(15,23,42,0.08)');
    fold.addColorStop(0.75, 'rgba(255,255,255,0.12)');
    fold.addColorStop(1, 'rgba(15,23,42,0.16)');
    ctx.fillStyle = fold;
    ctx.fillRect(106, 130, 428, 380);
    ctx.restore();

    ctx.strokeStyle = 'rgba(15,23,42,0.24)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(106, 130, 428, 380, 16);
    ctx.stroke();
  }

  ctx.restore();
}

export const ProductMockupModal: React.FC = () => {
  const { lang, mockupModalOpen, setMockupModalOpen, pixelGrid, userPalette } = useStudioStore();
  const isAr = lang === 'ar';

  const [product, setProduct] = useState<MockupProduct>('tote');
  const [repeat, setRepeat] = useState<MockupRepeat>('center');
  const [texture, setTexture] = useState<MockupTexture>('crochet');
  const [baseColor, setBaseColor] = useState<string>(pixelGrid.backgroundColor || '#F8FAFC');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!mockupModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMockupModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mockupModalOpen, setMockupModalOpen]);

  useEffect(() => {
    if (!mockupModalOpen || !canvasRef.current) return;
    renderMockupCanvas(canvasRef.current, pixelGrid, product, repeat, texture, baseColor, 640);
  }, [mockupModalOpen, pixelGrid, product, repeat, texture, baseColor]);

  if (!mockupModalOpen) return null;

  const handleExportPNG = () => {
    const out = document.createElement('canvas');
    renderMockupCanvas(out, pixelGrid, product, repeat, texture, baseColor, 1080);
    const link = document.createElement('a');
    link.download = `eim-mockup-${product}.png`;
    link.href = out.toDataURL('image/png');
    link.click();
  };

  const products: { id: MockupProduct; ar: string; en: string; icon: React.ReactNode }[] = [
    { id: 'tote', ar: 'شنطة', en: 'Tote Bag', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
    { id: 'pillow', ar: 'وسادة', en: 'Pillow', icon: <Square className="w-3.5 h-3.5" /> },
    { id: 'sweater', ar: 'كنزة', en: 'Sweater', icon: <Shirt className="w-3.5 h-3.5" /> },
    { id: 'beanie', ar: 'قبعة', en: 'Beanie', icon: <Sparkles className="w-3.5 h-3.5" /> },
    { id: 'blanket', ar: 'بطانية', en: 'Blanket', icon: <Grid2X2 className="w-3.5 h-3.5" /> },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'معاينة الباترون على منتجات حقيقية' : 'Preview Pattern on Real Products'}
      data-testid="product-mockup-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3"
      onClick={() => setMockupModalOpen(false)}
    >
      <div
        className="w-full max-w-3xl bg-white rounded-2xl border border-[#D5DCE4] shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#1E293B]">
              {isAr ? 'شاهد تصميمك قبل الحياكة — معاينة على منتجات حقيقية' : 'See It Before You Make It — Product Mockups'}
            </h2>
            <p className="text-[11px] text-[#52637A]">
              {isAr
                ? 'جرّب نقشتك على شنطة أو وسادة أو كنزة أو قبعة مع نسيج الغرزة الحقيقي'
                : 'Preview your pattern mapped onto knit & crochet items with realistic stitch textures'}
            </p>
          </div>
          <button
            aria-label={isAr ? 'إغلاق' : 'Close'}
            onClick={() => setMockupModalOpen(false)}
            className="p-1.5 rounded-full hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 grid grid-cols-1 md:grid-cols-[1fr_240px] gap-4 items-start">
          {/* Live High-Res Mockup Canvas */}
          <div className="flex flex-col items-center gap-2">
            <canvas
              ref={canvasRef}
              data-testid="mockup-preview-canvas"
              className="w-full max-w-[420px] aspect-square rounded-xl border border-[#CBD5E1] shadow-sm bg-[#F1F5F9]"
            />
          </div>

          {/* Controls */}
          <div className="space-y-3.5 text-xs">
            {/* Product selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#334155]">
                {isAr ? '1. اختر المنتج' : '1. Choose Product'}
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-2 gap-1.5">
                {products.map((p) => (
                  <button
                    key={p.id}
                    data-testid={`mockup-product-${p.id}`}
                    onClick={() => setProduct(p.id)}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer ${
                      product === p.id
                        ? 'bg-[#FEF2F2] border-[#DC2626] text-[#991B1B]'
                        : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {p.icon}
                    <span>{isAr ? p.ar : p.en}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Repeat mode */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#334155]">
                {isAr ? '2. توزيع وتكرار النقشة' : '2. Pattern Repeat'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['center', 'مركزي 1×1', 'Centered 1×1'],
                    ['tile2', 'تكرار 2×2', 'Tile 2×2'],
                    ['tile3', 'تكرار 3×3', 'Tile 3×3'],
                    ['band', 'شريط أفقي', 'Horizontal Band'],
                  ] as [MockupRepeat, string, string][]
                ).map(([id, ar, en]) => (
                  <button
                    key={id}
                    data-testid={`mockup-repeat-${id}`}
                    onClick={() => setRepeat(id)}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      repeat === id
                        ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1D4ED8]'
                        : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {isAr ? ar : en}
                  </button>
                ))}
              </div>
            </div>

            {/* Fabric stitch texture */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-[#334155]">
                {isAr ? '3. نسيج الغرزة' : '3. Stitch Texture'}
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['crochet', 'كروشيه', 'Crochet'],
                    ['knit', 'تريكو V', 'Knit V'],
                    ['clean', 'صافي', 'Clean'],
                  ] as [MockupTexture, string, string][]
                ).map(([id, ar, en]) => (
                  <button
                    key={id}
                    data-testid={`mockup-texture-${id}`}
                    onClick={() => setTexture(id)}
                    className={`py-1.5 px-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                      texture === id
                        ? 'bg-[#F0FDFA] border-[#0F766E] text-[#0F766E]'
                        : 'bg-white border-[#CBD5E1] text-[#334155]'
                    }`}
                  >
                    {isAr ? ar : en}
                  </button>
                ))}
              </div>
            </div>

            {/* Base garment color */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#334155]">
                  {isAr ? '4. لون خلفية القطعة' : '4. Garment Base Color'}
                </span>
                <input
                  type="color"
                  value={baseColor}
                  onChange={(e) => setBaseColor(e.target.value)}
                  className="w-6 h-6 rounded border border-[#CBD5E1] cursor-pointer"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['#FFFFFF', '#F5EFE6', '#1E293B', '#991B1B', ...userPalette.slice(0, 6).map((c) => c.hex)]
                  .filter((v, i, arr) => arr.indexOf(v) === i)
                  .map((hex) => (
                    <button
                      key={hex}
                      onClick={() => setBaseColor(hex)}
                      className={`w-6 h-6 rounded-full border cursor-pointer ${
                        baseColor.toUpperCase() === hex.toUpperCase()
                          ? 'ring-2 ring-[#DC2626] ring-offset-1 border-black/30'
                          : 'border-black/20'
                      }`}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Footer Bar so Export PNG button is ALWAYS 1-tap visible on phones! */}
        <div className="px-4 py-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-end gap-2 shrink-0">
          <button
            onClick={() => setMockupModalOpen(false)}
            className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-semibold text-[#334155] cursor-pointer"
          >
            {isAr ? 'إغلاق' : 'Close'}
          </button>
          <button
            data-testid="export-mockup-png-btn"
            onClick={handleExportPNG}
            className="flex-1 sm:flex-none py-2 px-4 rounded-xl bg-[#991B1B] hover:bg-[#7F1D1D] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{isAr ? 'حفظ صورة المعاينة PNG (1080×1080)' : 'Download Mockup PNG (1080×1080)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
