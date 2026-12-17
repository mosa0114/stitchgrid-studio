import React, { useEffect } from 'react';
import {
  X,
  HelpCircle,
  Sparkles,
  Hand,
  LayoutGrid,
  Volume2,
  Database,
  ShieldCheck,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';

export const HelpGuideModal: React.FC = () => {
  const { lang, helpModalOpen, setHelpModalOpen, setComplianceModalOpen } = useStudioStore();
  const isAr = lang === 'ar';

  useEffect(() => {
    if (!helpModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setHelpModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [helpModalOpen, setHelpModalOpen]);

  if (!helpModalOpen) return null;

  const cards = [
    {
      icon: <Sparkles className="w-4 h-4 text-[#DB2777]" />,
      titleAr: '1. الرسم بالشبكة + الفرشاة الناعمة + التطريز/الخرز',
      titleEn: '1. Hybrid Grid + Soft Brush + Craft Modes',
      descAr:
        'ارسم مربعاً بمربع مع التماثل الأفقي، وأضف تورّد الخدود بالفرشاة الناعمة فوق الشبكة. يمكنك التبديل بين عرض الشبكة أو غرز التطريز ✕ أو الخرز الحراري ◉ أو عرض صافي بلا شبكة.',
      descEn:
        'Paint crisp pixels with live mirror symmetry, add soft brush cheek blush above the grid, and switch between Grid, Cross-Stitch ✕, Perler Beads ◉, or Clean Art.',
    },
    {
      icon: <Hand className="w-4 h-4 text-[#2563EB]" />,
      titleAr: '2. التصفح الآمن والتقريب ووضع ملء الشاشة',
      titleEn: '2. Safe Pan/Zoom & Full-Canvas Zen Mode',
      descAr:
        'استخدم أداة اليد ✋ بجانب القلم للتحريك والتكبير دون رسم أي نقطة بالخطأ، واضغط ⤢ (أو زر Tab) لإخفاء كل القوائم والتركيز على لوحتك بالكامل على الهاتف والكمبيوتر.',
      descEn:
        'Use the Hand ✋ tool next to Pencil to pan & zoom safely with zero accidental edits, and tap ⤢ (or Tab) to hide all UI bars for full-screen focus.',
    },
    {
      icon: <LayoutGrid className="w-4 h-4 text-[#0F766E]" />,
      titleAr: '3. مربعات الجراني والبطاطين + مخزون خيوطي',
      titleEn: '3. Granny Squares & Persistent Yarn Stash',
      descAr:
        'اقفل لون الدور الأخير (مثل الأبيض للتشبيك) واضغط «ولّد تشكيلات ألوان ذكية»، أو احفظ خيوطك في «مخزون خيوطي الدائم» وطبقها مباشرة على الجراني مع حاسبة الأمتار والغرامات والإطار الخارجي.',
      descEn:
        'Lock your joining border round and auto-generate balanced colorways, save your real yarns in My Yarn Stash, and calculate exact yarn meters including outer borders.',
    },
    {
      icon: <Volume2 className="w-4 h-4 text-[#7C3AED]" />,
      titleAr: '4. المتابعة المباشرة الصوتية والحفظ الخاص الآمن',
      titleEn: '4. Voice Live Tracker & Private Zero-Loss DB',
      descAr:
        'شغّل «قراءة صوتية» في تبويب المتابعة لسماع تعليمات السطر أثناء الحياكة. كل أعمالك تُحفظ تلقائياً في قاعدة بياناتك الخاصة على جهازك ولا تضيع عند الخروج، مع سلة محذوفات للاسترجاع.',
      descEn:
        'Use Voice Readout in Live Tracker while crocheting hands-free. Every edit auto-saves privately on your device with crash recovery and a Recycle Bin.',
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'دليل الاستخدام السريع' : 'Quick Start Guide'}
      data-testid="help-guide-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3"
      onClick={() => setHelpModalOpen(false)}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl border border-[#D5DCE4] shadow-2xl overflow-hidden flex flex-col max-h-[85dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
              <HelpCircle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#1E293B]">
                {isAr ? 'دليل الاستخدام السريع — غرزة وبكسل' : 'Quick Start Guide — StitchGrid Studio'}
              </h2>
              <p className="text-[11px] text-[#52637A]">
                {isAr ? 'كل ما تحتاجه للإبداع في 30 ثانية' : 'Master all 4 studios in 30 seconds'}
              </p>
            </div>
          </div>
          <button
            aria-label={isAr ? 'إغلاق' : 'Close'}
            onClick={() => setHelpModalOpen(false)}
            className="p-1.5 rounded-full hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {cards.map((c, i) => (
            <div key={i} className="p-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] space-y-1">
              <div className="text-xs font-bold text-[#1E293B] flex items-center gap-1.5">
                {c.icon}
                <span>{isAr ? c.titleAr : c.titleEn}</span>
              </div>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                {isAr ? c.descAr : c.descEn}
              </p>
            </div>
          ))}

          {/* Keyboard Shortcuts Summary */}
          <div className="p-2.5 rounded-xl bg-white border border-[#D5DCE4] text-[10px] text-[#475569] flex flex-wrap gap-x-3 gap-y-1">
            <span className="font-bold text-[#1E293B]">{isAr ? 'اختصارات الكمبيوتر:' : 'Shortcuts:'}</span>
            <span dir="ltr" className="font-mono-num">B=Pen · H=Pan · E=Eraser · G=Fill · S=Soft · M=Mirror · Tab=Fullscreen · Ctrl+Z/Y=Undo/Redo</span>
          </div>
        </div>

        <div className="px-4 py-2.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
          <button
            onClick={() => {
              setHelpModalOpen(false);
              setComplianceModalOpen(true);
            }}
            className="text-[11px] font-semibold text-[#0F766E] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isAr ? 'الخصوصية والتراخيص المفتوحة' : 'Privacy & Open-Source Licenses'}</span>
          </button>
          <button
            onClick={() => setHelpModalOpen(false)}
            className="px-4 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{isAr ? 'ابدأ التصميم' : 'Start Creating'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
