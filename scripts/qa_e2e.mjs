import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const OUT_DIR = 'C:/Users/rfgrt/.gemini/antigravity/brain/0ef5e7a6-321a-439f-a9cf-2b548be92d75/scratch';
fs.mkdirSync(OUT_DIR, { recursive: true });

const URL = 'http://localhost:5179/';

async function run() {
  const existingExec =
    'C:/Users/rfgrt/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe';
  const browser = await chromium.launch({
    headless: true,
    ...(fs.existsSync(existingExec) ? { executablePath: existingExec } : { channel: 'chrome' }),
  });

  const consoleErrors = [];
  const pageErrors = [];
  const checks = [];

  // --- PART A: DESKTOP 1440x900 ---
  const deskCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await deskCtx.newPage();
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  // 1. Test Hand / Pan & Zoom tool right next to Pencil (zero accidental edits!)
  await page.getByTestId('tool-pan').click();
  await page.waitForTimeout(200);
  if (!(await page.getByTestId('pan-mode-banner').isVisible())) {
    throw new Error('Pan mode banner did not appear');
  }
  const beforeCanvasData = await page.evaluate(() =>
    document.querySelector('[data-testid="pixel-canvas"]').toDataURL()
  );
  const box = await page.getByTestId('pixel-canvas').boundingBox();
  // Drag across canvas while in Pan mode — MUST NOT paint any pixel!
  await page.mouse.move(box.x + 120, box.y + 120);
  await page.mouse.down();
  await page.mouse.move(box.x + 220, box.y + 180);
  await page.mouse.up();
  await page.waitForTimeout(150);
  const afterPanCanvasData = await page.evaluate(() =>
    document.querySelector('[data-testid="pixel-canvas"]').toDataURL()
  );
  if (beforeCanvasData !== afterPanCanvasData) {
    throw new Error('Pan tool accidentally altered the canvas!');
  }
  await page.getByTestId('pan-zoom-in').click();
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_pan_mode.png') });
  checks.push('hand-pan-zoom-zero-edit:OK');

  // 2. Test New Blank White File Modal with Custom Dimensions (20x18)
  await page.getByTestId('new-file-btn').click();
  await page.waitForTimeout(200);
  if (!(await page.getByTestId('new-file-modal').isVisible())) {
    throw new Error('New File modal did not open');
  }
  await page.getByTestId('new-file-title-input').fill('لوحتي البيضاء');
  await page.getByTestId('new-file-width-input').fill('20');
  await page.getByTestId('new-file-height-input').fill('18');
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_new_file_modal.png') });
  await page.getByTestId('confirm-new-blank-file-btn').click();
  await page.waitForTimeout(400);

  // Confirm status bar shows 20 x 18 and single 360 white cells count!
  const mainText = await page.locator('main').innerText();
  if (!mainText.includes('20 × 18') || !mainText.includes('360')) {
    throw new Error(`Blank white 20x18 file did not render cleanly: ${mainText.slice(0, 200)}`);
  }
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_new_blank_white.png') });
  checks.push('new-blank-white-custom-20x18:OK');

  // 3. Test IndexedDB Persistence across full page reload!
  await page.waitForTimeout(1100);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const headerAfterReload = await page.locator('header').innerText();
  const mainAfterReload = await page.locator('main').innerText();
  if (!headerAfterReload.includes('لوحتي البيضاء') || !mainAfterReload.includes('20 × 18')) {
    throw new Error('Dexie IndexedDB did not restore last project after reload!');
  }
  checks.push('dexie-indexeddb-auto-restore-after-reload:OK');

  // 4. Test Database Projects Gallery Modal
  await page.getByTestId('open-db-modal-btn').click();
  await page.waitForTimeout(250);
  if (!(await page.getByTestId('database-modal').isVisible())) {
    throw new Error('Database modal did not open');
  }
  await page.screenshot({ path: path.join(OUT_DIR, 'qa_database_modal.png') });
  checks.push('database-projects-gallery-modal:OK');
  await deskCtx.close();

  // --- PART B: MOBILE 390x844 ---
  const mobCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const mPage = await mobCtx.newPage();
  mPage.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  mPage.on('pageerror', (err) => pageErrors.push(String(err)));

  await mPage.goto(URL, { waitUntil: 'networkidle' });
  await mPage.waitForTimeout(500);
  await mPage.getByTestId('mobile-tool-pan').click();
  await mPage.waitForTimeout(250);
  await mPage.screenshot({ path: path.join(OUT_DIR, 'qa_mob_pan_and_new.png') });

  const over390 = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  if (over390) throw new Error('Mobile 390px overflow');
  checks.push('mobile-390-hand-pan-and-new-btn:OK');

  await mobCtx.close();
  await browser.close();

  console.log(
    'FINAL VERIFICATION RESULT:',
    JSON.stringify({ passedChecks: checks, consoleErrors, pageErrors }, null, 2)
  );

  if (consoleErrors.length > 0 || pageErrors.length > 0) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
