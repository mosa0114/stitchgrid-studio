# غرزة وبكسل — StitchGrid Studio

منصة وتطبيق ويب متكامل (**PWA أوفلاين + موبايل + كمبيوتر**) لتصميم **باترونات الشبكة والبكسل بالفرشاة الناعمة**، **مخطط مربعات الجراني والبطاطين**، **مخطط رموز الكروشيه القياسية (CYC)**، و**المتابعة المباشرة أثناء الحياكة**.

## المصادر المفتوحة ومستودعات GitHub المعتمدة
- **[makebead/craft-color-codes](https://github.com/makebead/craft-color-codes)** — قاعدة بيانات رسمية تضم +2,500 لون خيوط وتطريز وخرز (`DMC Floss`, `Red Heart`, `Perler`, `Hama`, `Artkal`, `Miyuki Delica`, `Pixel Art 256`) إلى جانب ألوان `Alize Cotton Gold` و`YarnArt Jeans` و`Stylecraft Special DK`.
- **[danburzo/culori](https://github.com/danburzo/culori)** (MIT) — تحويل فضاءات الألوان (`RGB / HSL / OKLCH`) والمطابقة العلمية `CIEDE2000 (ΔE)` وتحويل بدائل الخيوط بين الماركات.
- **[ibezkrovnyi/image-quantization (`image-q`)](https://github.com/image-q/image-quantization)** (MIT) — تحويل الصور إلى باترونات شبكة بخوارزمية `WuQuant` و`Floyd-Steinberg / Atkinson / Stucki Dithering`.
- **[steveruizok/perfect-freehand](https://github.com/steveruizok/perfect-freehand)** (MIT) — طبقة الفرشاة الناعمة الحساسة للضغط (تورّد الخدود والتظليل فوق أو تحت خطوط الشبكة).
- **[dexie/Dexie.js](https://github.com/dexie/Dexie.js)** (Apache-2.0) — تخزين محلي أوفلاين متعدد المشاريع عبر `IndexedDB`.
- **[parallax/jsPDF](https://github.com/parallax/jsPDF)** (MIT) — تصدير ملفات PDF قابلة للطباعة بدعم كامل للنصوص العربية والإنجليزية.
- **[pmndrs/zustand](https://github.com/pmndrs/zustand)** (MIT) — إدارة الحالة وتاريخ التراجع/الإعادة (`Undo/Redo`).

## أوامر التشغيل والفحص
```bash
npm install        # تثبيت الحزم
npm run dev        # تشغيل خادم التطوير على http://localhost:5179
npm test           # تشغيل اختبارات الوحدات (Vitest)
npm run build      # فحص TypeScript وبناء حزمة الإنتاج + PWA
npm run qa         # تشغيل فحص Playwright الشامل (كمبيوتر + موبايل + التحقق من الأخطاء)
```
