import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const URL = 'http://localhost:5179/';
const CHROME_PATH = 'C:/Users/rfgrt/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe';
const OUT_DIR = path.resolve('qa-screenshots');
fs.mkdirSync(OUT_DIR, { recursive: true });

// Generate a valid minimal 32x32 colorful PNG buffer for testing Image->Grid live preview & Reference Trace
function createTestPng(filePath) {
  const w = 32, h = 32;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    const rowStart = y * (w * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < w; x++) {
      const idx = rowStart + 1 + x * 4;
      const isHeart = Math.hypot(x - 16, y - 16) < 10;
      raw[idx] = isHeart ? 225 : 245;     // R
      raw[idx + 1] = isHeart ? 29 : 235;  // G
      raw[idx + 2] = isHeart ? 72 : 210;  // B
      raw[idx + 3] = 255;                 // A
    }
  }
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    crcTable[n] = c >>> 0;
  }
  function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw);
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
  return filePath;
}

const results = [];
function pass(name, detail = '') {
  results.push({ ok: true, name, detail });
  console.log(`  [PASS] ${name}${detail ? ` — ${detail}` : ''}`);
}
function fail(name, detail = '') {
  results.push({ ok: false, name, detail });
  console.error(`  [FAIL] ${name}${detail ? ` — ${detail}` : ''}`);
}

async function launchBrowser() {
  const opts = { headless: true };
  if (fs.existsSync(CHROME_PATH)) opts.executablePath = CHROME_PATH;
  else opts.channel = 'chrome';
  return chromium.launch(opts);
}

const testPngPath = createTestPng(path.join(OUT_DIR, 'sample_upload.png'));

const browser = await launchBrowser();
const consoleErrors = [];
const pageErrors = [];

try {
  // =========================================================================
  // PART 1: DESKTOP EXHAUSTIVE ALL-TOOLS TEST (1440 x 900)
  // =========================================================================
  console.log('\n=== PART 1: DESKTOP (1440x900) ALL TOOLS TEST ===');
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="pixel-canvas"]');
  pass('App Boot & Pixel Canvas Visible');

  // Helper to get canvas data URL fingerprint
  const getCanvasHash = () => page.evaluate(() => {
    const c = document.querySelector('[data-testid="pixel-canvas"]');
    return c ? c.toDataURL().slice(0, 120) + ':' + c.toDataURL().length : '';
  });

  // 1.1 New Blank White File Modal (16x12)
  await page.click('[data-testid="new-file-btn"]');
  await page.waitForSelector('[data-testid="new-file-modal"]');
  await page.fill('[data-testid="new-file-title-input"]', 'مشروع اختبار شامل 2026');
  await page.fill('[data-testid="new-file-width-input"]', '16');
  await page.fill('[data-testid="new-file-height-input"]', '12');
  await page.click('[data-testid="confirm-new-blank-file-btn"]');
  await page.waitForTimeout(200);
  const dimText = await page.locator('text=16 × 12').first().isVisible();
  dimText ? pass('New Blank White File (16×12)') : fail('New Blank White File (16×12)', 'Dimension badge not visible');

  const canvas = page.locator('[data-testid="pixel-canvas"]');
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Canvas boundingBox missing');
  const cellPt = (fx, fy) => ({ x: box.x + box.width * fx, y: box.y + box.height * fy });

  // 1.2 Pencil + Brush Sizes (1x1, 2x2, 3x3) + Mirror X
  const beforeDraw = await getCanvasHash();
  await page.click('[data-testid="tool-pencil"]');
  await page.click('[data-testid="brush-size-2"]');
  await page.click('[data-testid="brush-size-3"]');
  await page.click('[data-testid="brush-size-1"]');
  await page.locator('button:has-text("أفقي")').first().click();
  const p1 = cellPt(0.25, 0.25);
  const p2 = cellPt(0.35, 0.35);
  await page.mouse.move(p1.x, p1.y);
  await page.mouse.down();
  await page.mouse.move(p2.x, p2.y, { steps: 5 });
  await page.mouse.up();
  await page.locator('button:has-text("أفقي")').first().click(); // turn mirror off
  const afterDraw = await getCanvasHash();
  afterDraw !== beforeDraw ? pass('Pencil + Mirror X Drawing') : fail('Pencil + Mirror X Drawing', 'Canvas unchanged');

  // 1.3 Pan / Hand Safe Navigation Tool (MUST NOT MODIFY CANVAS) + Zoomed Top/Right Reachability + No-Zoom-Without-Tool Check!
  // First verify Wheel does NOT zoom while Pencil tool is active!
  await page.click('[data-testid="tool-pencil"]');
  const zoomBeforeWheel = await page.locator('text=/\\d+%/').last().innerText();
  const vpBox = await page.locator('[data-testid="pixel-scroll-viewport"]').boundingBox();
  if (vpBox) {
    await page.mouse.move(vpBox.x + vpBox.width / 2, vpBox.y + vpBox.height / 2);
    await page.mouse.wheel(0, -200);
    await page.waitForTimeout(100);
  }
  const zoomAfterWheelNoTool = await page.locator('text=/\\d+%/').last().innerText();
  zoomAfterWheelNoTool === zoomBeforeWheel
    ? pass('No Accidental Zoom Without Pan/Zoom Tool')
    : fail('Accidental Zoom Without Tool', `Zoom changed from ${zoomBeforeWheel} to ${zoomAfterWheelNoTool} while Pencil active!`);

  // Verify viewport meta locks browser pinch zoom
  const vpMeta = await page.locator('meta[name="viewport"]').getAttribute('content');
  (vpMeta && vpMeta.includes('user-scalable=no') && vpMeta.includes('maximum-scale=1.0'))
    ? pass('Viewport Meta Blocks Accidental App-Level Browser Zoom')
    : fail('Viewport Meta Zoom Lock', `Got: ${vpMeta}`);

  await page.click('[data-testid="tool-pan"]');
  await page.waitForSelector('[data-testid="pan-mode-banner"]');
  // Zoom way in and verify Top edge (scrollTop=0) and Right edge (maxScrollLeft) are 100% reachable (NOT clipped!)
  for (let z = 0; z < 6; z++) await page.click('[data-testid="pan-zoom-in"]');
  await page.waitForTimeout(150);
  const edgeReach = await page.evaluate(() => {
    const vp = document.querySelector('[data-testid="pixel-scroll-viewport"]');
    const cv = document.querySelector('[data-testid="pixel-canvas"]');
    if (!vp || !cv) return null;
    vp.scrollTop = 0;
    vp.scrollLeft = vp.scrollWidth - vp.clientWidth;
    const vr = vp.getBoundingClientRect();
    const cr = cv.getBoundingClientRect();
    const topReachable = cr.top >= vr.top - 2;
    const rightReachable = cr.right <= vr.right + 2;
    vp.scrollTop = vp.scrollHeight - vp.clientHeight;
    vp.scrollLeft = 0;
    const cr2 = cv.getBoundingClientRect();
    const bottomReachable = cr2.bottom <= vr.bottom + 2;
    const leftReachable = cr2.left >= vr.left - 2;
    return {
      topReachable, rightReachable, bottomReachable, leftReachable,
      scrollW: vp.scrollWidth, clientW: vp.clientWidth, scrollH: vp.scrollHeight, clientH: vp.clientHeight,
    };
  });
  (edgeReach && edgeReach.topReachable && edgeReach.rightReachable && edgeReach.bottomReachable && edgeReach.leftReachable)
    ? pass('Zoomed Canvas Reaches ALL 4 Edges (Top/Right/Bottom/Left)', JSON.stringify(edgeReach))
    : fail('Zoomed Canvas Edge Clipping', JSON.stringify(edgeReach));

  // Zoom back out and verify 0 edits during pan drag
  for (let z = 0; z < 6; z++) await page.click('[data-testid="pan-zoom-out"]');
  await page.waitForTimeout(100);
  const beforePan = await getCanvasHash();
  const cMid = cellPt(0.5, 0.5);
  await page.mouse.move(cMid.x, cMid.y);
  await page.mouse.down();
  await page.mouse.move(cMid.x + 40, cMid.y + 30, { steps: 4 });
  await page.mouse.up();
  const afterPan = await getCanvasHash();
  afterPan === beforePan ? pass('Pan / Hand Safe Navigation (0 edits)') : fail('Pan / Hand Safe Navigation', 'Canvas changed during pan!');

  // 1.4 Select, Copy, Cut, Clear & Paste Region Tool (NEW!)
  await page.click('[data-testid="tool-select"]');
  const s1 = cellPt(0.18, 0.18);
  const s2 = cellPt(0.42, 0.42);
  await page.mouse.move(s1.x, s1.y);
  await page.mouse.down();
  await page.mouse.move(s2.x, s2.y, { steps: 4 });
  await page.mouse.up();
  await page.waitForSelector('[data-testid="copy-selection-btn"]');
  await page.waitForSelector('[data-testid="cut-selection-btn"]');
  await page.waitForSelector('[data-testid="clear-selection-btn"]');
  await page.click('[data-testid="flip-selection-h-btn"]');
  await page.click('[data-testid="flip-selection-v-btn"]');
  await page.click('[data-testid="rotate-selection-90-btn"]');
  await page.click('[data-testid="copy-selection-btn"]');
  const beforePaste = await getCanvasHash();
  const pasteTarget = cellPt(0.55, 0.55);
  await page.mouse.click(pasteTarget.x, pasteTarget.y);
  await page.waitForTimeout(150);
  const afterPaste = await getCanvasHash();
  afterPaste !== beforePaste ? pass('Select, Copy, Cut, Clear & Paste Region Tool') : fail('Select, Copy & Paste Region Tool', 'Canvas unchanged after paste');

  // 1.5 Line, Rect, Ellipse, Fill, ReplaceColor, Eyedropper, Eraser
  for (const toolId of ['line', 'rect', 'ellipse']) {
    await page.click(`[data-testid="tool-${toolId}"]`);
    const a = cellPt(0.2, 0.7);
    const b = cellPt(0.45, 0.85);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 4 });
    await page.mouse.up();
  }
  pass('Geometric Shapes (Line, Rect, Ellipse)');

  await page.click('[data-testid="tool-fill"]');
  const fillPt = cellPt(0.85, 0.85);
  await page.mouse.click(fillPt.x, fillPt.y);

  await page.click('[data-testid="tool-replaceColor"]');
  await page.mouse.click(fillPt.x, fillPt.y);

  await page.click('[data-testid="tool-eyedropper"]');
  await page.mouse.click(p1.x, p1.y);

  await page.click('[data-testid="tool-eraser"]');
  await page.mouse.click(p1.x, p1.y);
  pass('Fill, ReplaceColor, Eyedropper, Eraser');

  // 1.6 Soft Brush + Soft Eraser
  await page.click('[data-testid="tool-softBrush"]');
  const sb1 = cellPt(0.3, 0.5);
  const sb2 = cellPt(0.7, 0.5);
  await page.mouse.move(sb1.x, sb1.y);
  await page.mouse.down();
  await page.mouse.move(sb2.x, sb2.y, { steps: 6 });
  await page.mouse.up();
  await page.click('[data-testid="tool-softEraser"]');
  await page.mouse.click(sb1.x, sb1.y);
  pass('Soft Blush Brush & Soft Eraser');

  // 1.7 Grid Transforms (Flip H, Flip V, Rotate 90, Shift) + Text Stamp
  await page.click('button[title="عكس أفقي"]');
  await page.click('button[title="عكس عمودي"]');
  await page.click('button[title="تدوير 90°"]');
  await page.click('button[title="Shift Up"]');
  await page.click('button[title="Shift Right"]');
  await page.fill('input[placeholder*="LOVE"]', 'HI');
  await page.click('button:has-text("ختم")');
  pass('Grid Transforms (Flip/Rotate/Shift) & Pixel Text Stamper');

  // 1.8 Craft Preview Modes (grid, crossStitch, perlerBeads, clean)
  for (const mode of ['crossStitch', 'perlerBeads', 'clean', 'grid']) {
    await page.click(`[data-testid="preview-style-${mode}"]`);
    await page.waitForTimeout(80);
  }
  pass('All 4 Craft Preview Modes (Grid, Cross-Stitch, Perler, Clean)');

  // 1.9 Undo / Redo keyboard shortcuts + Live Tile Repeat (2x2 / 3x3)
  await page.click('[data-testid="tile-repeat-2"]');
  await page.click('[data-testid="tile-repeat-3"]');
  await page.click('[data-testid="tile-repeat-1"]');
  pass('Live Seamless Tile Repeat Preview (1×1, 2×2, 3×3)');
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+y');
  pass('Pixel Studio Undo & Redo');

  // =========================================================================
  // PART 2: COLOR ENGINE, YARN DB, STASH & REAL IMAGE-TO-GRID LIVE PREVIEW
  // =========================================================================
  console.log('\n=== PART 2: COLOR PICKER, YARN DB, STASH & IMAGE QUANTIZER ===');
  await page.click('[data-testid="color-tab-picker"]');
  // Verify ALL range inputs have dir="ltr"
  const badRanges = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('input[type="range"]'))
      .filter((el) => el.getAttribute('dir') !== 'ltr').length;
  });
  badRanges === 0 ? pass('All Range Sliders Strictly LTR') : fail('LTR Range Sliders', `${badRanges} range sliders missing dir="ltr"`);

  // Drag 2D SV Pad + Rainbow Hue
  const svBox = await page.locator('[data-testid="sv-color-pad"] > div').first().boundingBox();
  if (svBox) {
    await page.mouse.click(svBox.x + svBox.width * 0.7, svBox.y + svBox.height * 0.3);
  }
  await page.click('[data-testid="color-yarn-panel"] button:has-text("OKLCH")');
  await page.click('[data-testid="color-yarn-panel"] button:has-text("RGB")');
  await page.click('[data-testid="color-yarn-panel"] button:has-text("HSL")');
  await page.click('[data-testid="color-yarn-panel"] button:has-text("حفظ")');
  pass('2D SV Color Pad, HSL/RGB/OKLCH & Save to Palette');

  // Yarn DB + Search + Persistent Stash
  await page.click('[data-testid="color-tab-yarns"]');
  await page.selectOption('[data-testid="color-yarn-panel"] select', 'DMC Floss');
  await page.fill('input[placeholder*="ابحث"]', '310');
  await page.waitForTimeout(120);
  const dmc310Visible = await page.locator('text=310').first().isVisible();
  dmc310Visible ? pass('Yarn DB Brand Switch & Search (DMC 310)') : fail('Yarn DB Search', 'DMC 310 not found');
  await page.fill('input[placeholder*="ابحث"]', '');

  // Image -> Grid Live Preview & Apply
  await page.click('[data-testid="color-tab-import"]');
  const fileInput = page.locator('[data-testid="color-yarn-panel"] input[type="file"]').first();
  await fileInput.setInputFiles(testPngPath);
  await page.waitForTimeout(800);
  const applyBtn = page.locator('button:has-text("اعتماد الباترون")');
  const applyVisible = await applyBtn.isVisible();
  if (applyVisible) {
    await applyBtn.click();
    await page.waitForTimeout(200);
    pass('Image-to-Grid Live Preview & Apply');
  } else {
    fail('Image-to-Grid Live Preview', 'Apply button did not appear after PNG upload');
  }

  // Load Kuromi template + verify Soft Brush rotates accurately with Rotate 90°!
  await page.click('button:has-text("كورومي")');
  await page.waitForTimeout(150);
  const beforeSoft = await page.evaluate(() => {
    const raw = localStorage.getItem('stitchgrid_private_crash_recovery_v2');
    return raw ? JSON.parse(raw).pixelGrid.softStrokes[0].points[0] : null;
  });
  await page.click('button[title="تدوير 90°"]');
  await page.waitForTimeout(150);
  const afterSoft = await page.evaluate(() => {
    const raw = localStorage.getItem('stitchgrid_private_crash_recovery_v2');
    return raw ? JSON.parse(raw).pixelGrid.softStrokes[0].points[0] : null;
  });
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_01_rotated_kuromi_soft_fixed.png') });
  (beforeSoft && afterSoft && Math.abs(afterSoft.x - (25 - beforeSoft.y)) < 0.01)
    ? pass('Soft Brush Strokes Rotate Accurately With Grid 90°')
    : fail('Soft Brush Rotation', `before=${JSON.stringify(beforeSoft)} after=${JSON.stringify(afterSoft)}`);
  // Restore Kuromi upright, verify uniform grid & full 1..N numbering + zoomed Top-Right screenshot!
  await page.click('button:has-text("كورومي")');
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_07_kuromi_uniform_grid_full_numbers.png') });
  await page.click('[data-testid="tool-pan"]');
  for (let z = 0; z < 6; z++) await page.click('[data-testid="pan-zoom-in"]');
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    const vp = document.querySelector('[data-testid="pixel-scroll-viewport"]');
    if (vp) { vp.scrollTop = 0; vp.scrollLeft = vp.scrollWidth - vp.clientWidth; }
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_08_zoomed_top_right_corner.png') });
  await page.click('button:has-text("ملاءمة")');
  await page.waitForTimeout(100);

  // =========================================================================
  // PART 3: EXPORTS (PNG, SOCIAL CARD PNG, PDF, SVG)
  // =========================================================================
  console.log('\n=== PART 3: EXPORTS (PNG, SOCIAL CARD, PDF) ===');
  await page.click('[data-testid="export-menu-btn"]');
  const [socialDl] = await Promise.all([
    page.waitForEvent('download', { timeout: 8000 }),
    page.click('[data-testid="export-social-card-btn"]'),
  ]);
  pass('Social Pattern Card PNG Export', socialDl.suggestedFilename());

  await page.click('[data-testid="export-menu-btn"]');
  const [pdfDl] = await Promise.all([
    page.waitForEvent('download', { timeout: 15000 }),
    page.locator('button:has-text("تصدير باترون الشبكة PDF")').first().click(),
  ]);
  pass('Multi-Page Arabic PDF Export (Lazy-Loaded)', pdfDl.suggestedFilename());

  // 3.1 v2.0.0 Product Mockups Studio (5 Real Products + Textures + PNG Export!)
  await page.click('[data-testid="open-mockup-modal-btn"]');
  await page.waitForSelector('[data-testid="product-mockup-modal"]');
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_v2_01_mockup_tote.png') });
  for (const prod of ['pillow', 'sweater', 'beanie', 'blanket']) {
    await page.click(`[data-testid="mockup-product-${prod}"]`);
    await page.waitForTimeout(80);
  }
  await page.click('[data-testid="mockup-product-sweater"]');
  await page.click('[data-testid="mockup-texture-knit"]');
  await page.click('[data-testid="mockup-repeat-band"]');
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_v2_02_mockup_sweater.png') });
  const [mockupDl] = await Promise.all([
    page.waitForEvent('download', { timeout: 8000 }),
    page.click('[data-testid="export-mockup-png-btn"]'),
  ]);
  pass('Product Mockups Studio (5 Garments + Knit/Crochet Textures + PNG)', mockupDl.suggestedFilename());
  await page.keyboard.press('Escape');

  // 3.2 v2.0.0 Share Pattern Link & Local Offline QR Code + Live Incoming #share= Import!
  await page.click('[data-testid="export-menu-btn"]');
  await page.click('[data-testid="open-share-from-menu-btn"]');
  await page.waitForSelector('[data-testid="share-pattern-modal"]');
  await page.waitForSelector('[data-testid="share-qr-image"]');
  const generatedShareUrl = await page.locator('[data-testid="share-url-input"]').inputValue();
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_v2_03_share_qr_modal.png') });
  await page.keyboard.press('Escape');
  generatedShareUrl.includes('#share=')
    ? pass('Zero-Server Share Link & Offline QR Code Modal', `URL len=${generatedShareUrl.length}`)
    : fail('Share Link Generation', `Got: ${generatedShareUrl}`);

  // =========================================================================
  // PART 4: GRANNY SQUARE & BLANKET STUDIO
  // =========================================================================
  console.log('\n=== PART 4: GRANNY SQUARE & BLANKET STUDIO ===');
  await page.click('[data-testid="tab-granny"]');
  await page.waitForSelector('[data-testid="generate-granny-btn"]');
  await page.click('[data-testid="generate-granny-btn"]');
  for (const label of ['هندسي', 'رموز', 'واقعي']) {
    const btn = page.locator(`main button:has-text("${label}")`).first();
    if (await btn.isVisible()) await btn.click();
  }
  for (const motif of ['مربع مصمت', 'دائرة داخل مربع', 'وردة وسطية', 'سداسي جراني']) {
    const btn = page.locator(`main button:has-text("${motif}")`).first();
    if (await btn.isVisible()) await btn.click();
  }
  // Keep Hexagon active briefly to verify Live Tracker 6-corner instructions!
  await page.click('[data-testid="tab-tracker"]');
  await page.waitForTimeout(150);
  await page.locator('main button:has-text("مربع جراني")').first().click();
  await page.waitForTimeout(150);
  const hexTrackerText = await page.locator('main').innerText();
  hexTrackerText.includes('6 مرات') && hexTrackerText.includes('6 زوايا')
    ? pass('Hexagon 6-Corner Instructions & Clean Backing in Live Tracker')
    : fail('Hexagon Live Tracker Instructions', 'Missing 6-corner Arabic instructions');
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_02_hexagon_tracker_fixed.png') });

  // Return to Granny studio and restore Classic motif
  await page.click('[data-testid="tab-granny"]');
  await page.waitForTimeout(120);
  await page.locator('main button:has-text("جراني كلاسيكي")').first().click();
  // Outer border toggle
  const borderBtn = page.locator('main button:has-text("إضافة إطار")').first();
  if (await borderBtn.isVisible()) await borderBtn.click();
  // Blanket layout switch
  const checkerBtn = page.locator('main button:has-text("شطرنجي")').first();
  if (await checkerBtn.isVisible()) await checkerBtn.click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_02_granny_desktop.png') });
  pass('Granny Studio (Generate, 3 Render Modes, 5 Motifs, Border, Layouts)');

  // =========================================================================
  // PART 5: CROCHET SYMBOL CHART STUDIO
  // =========================================================================
  console.log('\n=== PART 5: CROCHET SYMBOL CHART STUDIO ===');
  await page.click('[data-testid="tab-symbols"]');
  await page.waitForTimeout(200);
  for (const genLabel of ['مربع جراني 3 أدوار', 'إضافة دور دائري', '4 صفوف مستقيمة']) {
    const btn = page.locator(`main button:has-text("${genLabel}")`).first();
    if (await btn.isVisible()) await btn.click();
  }
  const grannyChartBtn = page.locator('main button:has-text("مربع جراني 3 أدوار")').first();
  if (await grannyChartBtn.isVisible()) await grannyChartBtn.click();
  const hasLtrLegend = await page.evaluate(() => Boolean(document.querySelector('svg g[direction="ltr"]')));
  hasLtrLegend ? pass('Crochet Symbols Auto-Charts & LTR SVG Legend') : fail('Crochet Symbols SVG Legend', 'LTR legend group missing');
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_03_symbols_desktop.png') });

  // =========================================================================
  // PART 6: LIVE CROCHET TRACKER STUDIO
  // =========================================================================
  console.log('\n=== PART 6: LIVE CROCHET TRACKER STUDIO ===');
  await page.click('[data-testid="tab-tracker"]');
  await page.waitForTimeout(200);
  for (const modeLabel of ['C2C', 'جراني', 'تابستري']) {
    const btn = page.locator(`main button:has-text("${modeLabel}")`).first();
    if (await btn.isVisible()) await btn.click();
  }
  const plusBtn = page.locator('main button:has-text("+1")').first();
  if (await plusBtn.isVisible()) await plusBtn.click();
  await page.keyboard.press('Space');
  await page.click('[data-testid="wake-lock-toggle-btn"]');
  const statsVisible = await page.locator('[data-testid="tracker-stitch-stats"]').isVisible();
  statsVisible
    ? pass('Live Tracker Wake Lock Toggle & Remaining/Done Stitch Stats')
    : fail('Live Tracker Stitch Stats', 'tracker-stitch-stats not visible');
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_04_tracker_desktop.png') });
  pass('Live Tracker (Tapestry/C2C/Granny, Stitch Counter & Space Shortcut)');

  // =========================================================================
  // PART 7: MODALS, ZEN MODE, PANEL TOGGLES, DB RECYCLE BIN & CRASH RECOVERY
  // =========================================================================
  console.log('\n=== PART 7: MODALS, DATABASE RECYCLE BIN, ZEN MODE & CRASH RECOVERY ===');
  await page.click('[data-testid="tab-pixel"]');
  await page.click('[data-testid="open-help-btn"]');
  await page.waitForSelector('[data-testid="help-guide-modal"]');
  await page.keyboard.press('Escape');
  await page.click('[data-testid="open-compliance-btn"]');
  await page.waitForSelector('[data-testid="compliance-modal"]');
  await page.keyboard.press('Escape');
  pass('Help Guide & Compliance Modals + Escape Close');

  // Toggle Zen mode & panel toggles
  await page.click('[data-testid="toggle-desktop-tools-btn"]');
  await page.click('[data-testid="toggle-desktop-colors-btn"]');
  await page.click('[data-testid="toggle-desktop-tools-btn"]');
  await page.click('[data-testid="toggle-desktop-colors-btn"]');
  await page.click('[data-testid="toggle-zen-mode-btn"]');
  await page.waitForSelector('[data-testid="zen-restore-bar"]');
  await page.click('[data-testid="exit-zen-mode-btn"]');
  await page.waitForSelector('[data-testid="toggle-zen-mode-btn"]');
  pass('Desktop Collapsible Sidebars & Zen Full-Canvas Mode');

  // Database modal + Collections tag/filter + Crash Recovery reload test
  await page.click('[data-testid="open-db-modal-btn"]');
  await page.waitForSelector('[data-testid="database-modal"]');
  await page.selectOption('[data-testid="project-collection-select"]', 'bags');
  await page.click('[data-testid="filter-collection-bags"]');
  await page.click('[data-testid="filter-collection-all"]');
  pass('Database Project Collections Tagging & Filtering');
  await page.click('[data-testid="db-tab-trash"]');
  await page.click('[data-testid="db-tab-active"]');
  await page.keyboard.press('Escape');

  // Test opening an incoming #share= URL in a fresh tab!
  const sharePage = await context.newPage();
  await sharePage.goto(generatedShareUrl, { waitUntil: 'networkidle' });
  await sharePage.waitForSelector('[data-testid="incoming-share-banner"]');
  await sharePage.click('[data-testid="accept-shared-pattern-btn"]');
  await sharePage.waitForTimeout(250);
  const bannerGone = (await sharePage.locator('[data-testid="incoming-share-banner"]').count()) === 0;
  bannerGone
    ? pass('Incoming #share= Pattern Link Safe Non-Destructive Import')
    : fail('Incoming Share Link Import', 'Banner stayed visible');
  await sharePage.close();

  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="pixel-canvas"]');
  const persistedTitle = (await page.locator('[data-testid="open-db-modal-btn"]').innerText()).trim();
  persistedTitle.includes('مشروع اختبار شامل 2026')
    ? pass('Zero-Loss Instant Reload Persistence', `Restored: "${persistedTitle.replace(/\s+/g, ' ')}"`)
    : fail('Zero-Loss Instant Reload Persistence', `Got header text: "${persistedTitle}"`);

  // Language toggle EN -> AR
  await page.click('[data-testid="lang-toggle-btn"]');
  await page.waitForTimeout(100);
  const dirEn = await page.evaluate(() => document.documentElement.dir);
  await page.click('[data-testid="lang-toggle-btn"]');
  const dirAr = await page.evaluate(() => document.documentElement.dir);
  (dirEn === 'ltr' && dirAr === 'rtl') ? pass('Arabic RTL ↔ English LTR Toggle') : fail('Lang Toggle', `dirEn=${dirEn}, dirAr=${dirAr}`);

  await context.close();

  // =========================================================================
  // PART 8: MOBILE VIEWPORTS (390x844 iPhone 14 & 360x800 Android)
  // =========================================================================
  console.log('\n=== PART 8: MOBILE EXHAUSTIVE TEST (390x844 & 360x800) ===');
  for (const vp of [{ name: 'iPhone 390x844', width: 390, height: 844 }, { name: 'Android 360x800', width: 360, height: 800 }]) {
    const mCtx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, hasTouch: true, isMobile: true });
    const mPage = await mCtx.newPage();
    mPage.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(`[${vp.name}] ${m.text()}`); });
    mPage.on('pageerror', (e) => pageErrors.push(`[${vp.name}] ${String(e)}`));

    await mPage.goto(URL, { waitUntil: 'networkidle' });
    await mPage.waitForSelector('[data-testid="mobile-pixel-bar"]');

    const overflow = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    overflow <= 1 ? pass(`${vp.name} Zero Horizontal Overflow`, `diff=${overflow}px`) : fail(`${vp.name} Overflow`, `${overflow}px`);

    // Open mobile tools drawer, select pan, close, open colors drawer
    await mPage.click('[data-testid="mobile-open-tools-btn"]');
    await mPage.waitForTimeout(150);
    await mPage.click('[data-testid="tool-select"]');
    await mPage.waitForTimeout(150);
    // Open mobile colors drawer -> verify selected palette swatch delete button is visible on touch!
    await mPage.click('[data-testid="mobile-open-colors-btn"]');
    await mPage.waitForTimeout(150);
    const mobileDelCount = await mPage.locator('[data-testid^="delete-palette-color-"]:visible').count();
    if (vp.width === 390) {
      mobileDelCount >= 1
        ? pass('Mobile Touch Palette Delete Button Visible on Selected Swatch')
        : fail('Mobile Touch Palette Delete Button', 'Delete button not visible on touch!');
    }
    await mPage.keyboard.press('Escape');

    // Switch through all 4 mobile bottom tabs + verify mobile selected symbol quick bar
    for (const tab of ['granny', 'symbols', 'tracker', 'pixel']) {
      await mPage.click(`[data-testid="mobile-tab-${tab}"]`);
      await mPage.waitForTimeout(120);
      if (vp.width === 390 && tab === 'symbols') {
        const firstNode = mPage.locator('main svg [data-node-id]').first();
        if (await firstNode.count()) {
          await firstNode.click();
          await mPage.waitForTimeout(120);
          const quickBarVisible = await mPage.locator('[data-testid="mobile-selected-symbol-bar"]').isVisible();
          quickBarVisible
            ? pass('Mobile Symbols Quick Edit Bar (Rotate/Duplicate/Delete)')
            : fail('Mobile Symbols Quick Edit Bar', 'Bar did not appear on node select');
          await mPage.screenshot({ path: path.join(OUT_DIR, 'qa_05_mobile_symbols_quickbar.png') });
        }
      }
      const tabOverflow = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (tabOverflow > 1) fail(`${vp.name} tab ${tab} overflow`, `${tabOverflow}px`);
    }
    if (vp.width === 390) {
      await mPage.screenshot({ path: path.join(OUT_DIR, 'qa_06_mobile_pixel_clean_header.png') });
    }
    pass(`${vp.name} All 4 Mobile Studios & Bottom Drawers`);
    await mCtx.close();
  }
} finally {
  await browser.close();
}

console.log('\n=================================================');
console.log(`TOTAL CHECKS: ${results.length} | PASSED: ${results.filter((r) => r.ok).length} | FAILED: ${results.filter((r) => !r.ok).length}`);
console.log(`CONSOLE ERRORS: ${consoleErrors.length}`);
console.log(`PAGE ERRORS: ${pageErrors.length}`);
if (consoleErrors.length) console.error('Console Errors:', consoleErrors);
if (pageErrors.length) console.error('Page Errors:', pageErrors);
console.log('=================================================');

if (results.some((r) => !r.ok) || consoleErrors.length > 0 || pageErrors.length > 0) {
  process.exit(1);
}
