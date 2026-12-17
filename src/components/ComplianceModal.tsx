import React, { useEffect } from 'react';
import { X, ShieldCheck, Scale, Lock, BookOpen } from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';

const OSS_LICENSES = [
  { name: 'React & ReactDOM', license: 'MIT', purposeAr: 'واجهة التطبيق التفاعلية', purposeEn: 'Interactive UI runtime' },
  { name: 'makebead/craft-color-codes', license: 'MIT / Open Data', purposeAr: 'قاعدة +2,500 لون خيوط وتطريز وخرز رسمية', purposeEn: 'Official 2,500+ craft/yarn/DMC/bead color codes' },
  { name: 'danburzo/culori', license: 'MIT', purposeAr: 'تحويل فضاءات الألوان ومطابقة CIEDE2000 (ΔE)', purposeEn: 'Color space conversions & CIEDE2000 ΔE matching' },
  { name: 'ibezkrovnyi/image-quantization (image-q)', license: 'MIT', purposeAr: 'تحويل الصور لباترونات عبر WuQuant وDithering', purposeEn: 'Image-to-grid WuQuant & dithering quantization' },
  { name: 'steveruizok/perfect-freehand', license: 'MIT', purposeAr: 'طبقة الفرشاة الناعمة الحساسة للضغط', purposeEn: 'Pressure-sensitive soft brush overlay' },
  { name: 'Dexie.js (IndexedDB)', license: 'Apache-2.0', purposeAr: 'قاعدة البيانات المحلية أوفلاين على الجهاز', purposeEn: 'Local-first offline IndexedDB storage' },
  { name: 'jsPDF', license: 'MIT', purposeAr: 'تصدير ملفات PDF قابلة للطباعة', purposeEn: 'Printable PDF pattern export' },
  { name: 'Zustand & Lucide Icons', license: 'MIT / ISC', purposeAr: 'إدارة الحالة والأيقونات', purposeEn: 'State management & vector UI icons' },
];

export const ComplianceModal: React.FC = () => {
  const { lang, complianceModalOpen, setComplianceModalOpen } = useStudioStore();
  const isAr = lang === 'ar';

  useEffect(() => {
    if (!complianceModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setComplianceModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [complianceModalOpen, setComplianceModalOpen]);

  if (!complianceModalOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compliance-modal-title"
      data-testid="compliance-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3"
      onClick={() => setComplianceModalOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl border border-[#D5DCE4] shadow-2xl overflow-hidden flex flex-col max-h-[85dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="compliance-modal-title" className="text-sm font-bold text-[#1E293B]">
                {isAr ? 'الخصوصية، المعايير، والتراخيص المفتوحة' : 'Privacy, Standards & Open-Source Licenses'}
              </h2>
              <p className="text-[11px] text-[#52637A]">
                {isAr ? 'غرزة وبكسل — متوافق مع معايير الخصوصية والويب وCYC' : 'StitchGrid Studio — Local-First Privacy, WCAG & CYC Compliant'}
              </p>
            </div>
          </div>
          <button
            aria-label={isAr ? 'إغلاق النافذة' : 'Close dialog'}
            onClick={() => setComplianceModalOpen(false)}
            className="p-1.5 rounded-full hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs text-[#334155] leading-relaxed">
          {/* Privacy Policy */}
          <section className="p-3 rounded-xl bg-[#F0FDFA] border border-[#99F6E4] space-y-1.5">
            <h3 className="font-bold text-[#0F766E] flex items-center gap-1.5">
              <Lock className="w-4 h-4" />
              <span>{isAr ? '1. سياسة الخصوصية وحماية البيانات (Local-First)' : '1. Privacy & Local-First Data Policy'}</span>
            </h3>
            <p>
              {isAr
                ? 'تعمل منصة غرزة وبكسل بالكامل محلياً داخل متصفحك وجهازك عبر قاعدة بيانات IndexedDB. لا يتم رفع صورك أو باتروناتك أو خيوطك إلى أي خادم خارجي، ولا نجمع أي بيانات شخصية أو ملفات تتبع إعلانية. لك كامل الملكية الفكرية لكل باترون أو صورة أو ملف PDF تُنشئه وتصدّره.'
                : 'StitchGrid Studio runs 100% locally inside your browser via IndexedDB. Your images, patterns, and yarn stashes are never uploaded to external servers, and zero personal tracking or ad telemetry is collected. You retain 100% ownership of all exported patterns.'}
            </p>
          </section>

          {/* Craft Standards & Disclaimers */}
          <section className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
            <h3 className="font-bold text-[#1E293B] flex items-center gap-1.5">
              <BookOpen className="w-4 h-4 text-[#2563EB]" />
              <span>{isAr ? '2. المعايير الحرفية والهندسية المعتمدة' : '2. Craft, Color & Mathematical Standards'}</span>
            </h3>
            <ul className="list-disc ps-5 space-y-1">
              <li>
                {isAr
                  ? 'رموز الكروشيه القياسية متوافقة مع معيار Craft Yarn Council (CYC) العالمي مع دعم عكس القراءة لليد اليسرى (Left-Handed).'
                  : 'Crochet symbols follow standard Craft Yarn Council (CYC) notation with full Right-Handed & Left-Handed orientation support.'}
              </li>
              <li>
                {isAr
                  ? 'مطابقة ألوان الخيوط والخرز تعتمد المعادلة العلمية القياسية CIE ΔE2000 (CIEDE2000)؛ وقد تختلف الدرجة الفعلية للخيط قليلاً حسب إضاءة الشاشة ودُفعة الصبغة (Dye Lot).'
                  : 'Yarn & craft matching uses the perceptual CIEDE2000 (ΔE) formula; physical yarn appearance may vary slightly by screen calibration and dye lot.'}
              </li>
              <li>
                {isAr
                  ? 'حاسبة استهلاك الخيوط تضيف هامش أمان تلقائي (+10%) وتقدّر الاستهلاك حسب محيط كل دور وسمك الخيط.'
                  : 'Yarn estimates scale proportionally by round perimeter and yarn weight, including an automatic +10% safety buffer.'}
              </li>
            </ul>
          </section>

          {/* Open-Source Attributions */}
          <section className="space-y-2">
            <h3 className="font-bold text-[#1E293B] flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-[#7C3AED]" />
              <span>{isAr ? '3. التراخيص القانونية والمصادر المفتوحة (MIT / Apache-2.0 / ISC)' : '3. Open-Source Licenses & Attributions'}</span>
            </h3>
            <p className="text-[11px] text-[#52637A]">
              {isAr
                ? 'جميع المكتبات المدمجة في التطبيق ذات تراخيص تجارية متساهلة (MIT / Apache-2.0 / ISC) وخالية تماماً من كود GPL المقيّد:'
                : 'All bundled dependencies use permissive commercial-friendly licenses (MIT / Apache-2.0 / ISC) with zero copyleft GPL code:'}
            </p>
            <div className="border border-[#E2E8F0] rounded-lg overflow-hidden divide-y divide-[#E2E8F0]">
              {OSS_LICENSES.map((item) => (
                <div key={item.name} className="px-3 py-2 flex items-center justify-between gap-2 bg-white">
                  <div className="min-w-0">
                    <div className="font-semibold text-[#1E293B] font-mono-num text-[11px]" dir="ltr">
                      {item.name}
                    </div>
                    <div className="text-[10px] text-[#52637A]">
                      {isAr ? item.purposeAr : item.purposeEn}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-mono-num font-semibold text-[#334155] shrink-0" dir="ltr">
                    {item.license}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
