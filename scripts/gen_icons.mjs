import { chromium } from 'playwright';
import fs from 'node:fs';

fs.mkdirSync('public', { recursive: true });
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <rect width="512" height="512" rx="108" fill="#1E293B"/>
  <rect x="76" y="76" width="156" height="156" rx="26" fill="#2563EB"/>
  <rect x="280" y="76" width="156" height="156" rx="26" fill="none" stroke="#FFFFFF" stroke-width="26"/>
  <rect x="76" y="280" width="156" height="156" rx="26" fill="none" stroke="#FFFFFF" stroke-width="26"/>
  <circle cx="358" cy="358" r="74" fill="none" stroke="#38BDF8" stroke-width="28"/>
</svg>`;

const exec = 'C:/Users/rfgrt/AppData/Local/ms-playwright/chromium-1228/chrome-win64/chrome.exe';
const browser = await chromium.launch({
  headless: true,
  ...(fs.existsSync(exec) ? { executablePath: exec } : { channel: 'chrome' }),
});

for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<html><body style="margin:0;width:${size}px;height:${size}px;background:transparent">${svg}</body></html>`);
  await page.screenshot({ path: `public/icon-${size}.png`, omitBackground: true });
  await page.close();
}

await browser.close();
console.log('Generated public/icon-192.png and public/icon-512.png');
