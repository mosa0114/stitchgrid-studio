import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Database,
  FilePlus2,
  Download,
  Upload,
  Copy,
  Trash2,
  CheckCircle2,
  Save,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { exportFullDatabaseJSON, importFullDatabaseJSON } from '../db/projectDb';

const COLLECTIONS: { id: string; ar: string; en: string }[] = [
  { id: '', ar: 'الكل / عام', en: 'All / General' },
  { id: 'bags', ar: 'شنط', en: 'Bags' },
  { id: 'blankets', ar: 'بطاطين', en: 'Blankets' },
  { id: 'characters', ar: 'شخصيات', en: 'Characters' },
  { id: 'wearables', ar: 'ملابس', en: 'Wearables' },
  { id: 'embroidery', ar: 'تطريز وخرز', en: 'Embroidery' },
  { id: 'shared', ar: 'مُستَورد مشترك', en: 'Shared' },
];

export const DatabaseProjectsModal: React.FC = () => {
  const {
    lang,
    dbModalOpen,
    setDbModalOpen,
    setNewFileModalOpen,
    projectKey,
    projectTitle,
    setProjectTitle,
    projectCollection,
    setProjectCollection,
    savedProjects,
    trashedProjects,
    storageInfo,
    lastSavedAt,
    saveCurrentProject,
    loadSavedProject,
    duplicateSavedProject,
    deleteSavedProject,
    restoreTrashedProject,
    permanentlyDeleteTrashedProject,
    refreshSavedProjects,
  } = useStudioStore();

  const isAr = lang === 'ar';
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'trash'>('active');
  const [filterCollection, setFilterCollection] = useState<string>('');

  useEffect(() => {
    if (!dbModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDbModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dbModalOpen, setDbModalOpen]);

  if (!dbModalOpen) return null;

  const handleBackupAll = async () => {
    await saveCurrentProject();
    const json = await exportFullDatabaseJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stitchgrid-full-database-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg(isAr ? 'تم تنزيل نسخة احتياطية كاملة لقاعدة البيانات.' : 'Full database backup downloaded.');
    setTimeout(() => setStatusMsg(null), 3000);
  };

  const handleRestoreBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const count = await importFullDatabaseJSON(reader.result);
        await refreshSavedProjects();
        setStatusMsg(
          isAr
            ? `تمت استعادة ${count} مشروع بنجاح إلى قاعدة بياناتك الخاصة.`
            : `Restored ${count} project(s) into your private database.`
        );
        setTimeout(() => setStatusMsg(null), 3500);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isAr ? 'مشاريعي وقاعدة البيانات الخاصة' : 'My Private Projects Database'}
      data-testid="database-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3"
      onClick={() => setDbModalOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl border border-[#D5DCE4] shadow-2xl overflow-hidden flex flex-col max-h-[88dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#F0FDFA] text-[#0F766E] border border-[#99F6E4] flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#1E293B]">
                {isAr ? 'قاعدة بياناتك الخاصة (حفظ تلقائي دائم)' : 'Your Private Local Database (Auto-Saved)'}
              </h2>
              <p className="text-[11px] text-[#52637A]">
                {isAr
                  ? `محفوظة محلياً على جهازك فقط · ${savedProjects.length} مشروع نشط`
                  : `Stored privately on your device · ${savedProjects.length} active project(s)`}
                {lastSavedAt && (
                  <span className="ms-2 font-mono-num text-[#0F766E]">
                    ({new Date(lastSavedAt).toLocaleTimeString(isAr ? 'ar' : 'en', { hour: '2-digit', minute: '2-digit' })})
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            aria-label={isAr ? 'إغلاق' : 'Close'}
            onClick={() => setDbModalOpen(false)}
            className="p-1.5 rounded-full hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Private Persistent Storage Health Banner */}
        <div className="px-4 py-2 bg-[#F0FDFA] border-b border-[#CCFBF1] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#0F766E]">
          <div className="flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? 'حماية مزدوجة ضد الإغلاق المفاجئ: كل تعديل يُحفظ تلقائياً على جهازك الخاص ولا يختفي عند الخروج.'
                : 'Crash-safe dual persistence active: every edit auto-saves privately on your device.'}
            </span>
          </div>
          {storageInfo.quotaMB > 0 && (
            <span className="font-mono-num text-[10px] px-2 py-0.5 rounded bg-white border border-[#99F6E4]" dir="ltr">
              {storageInfo.usageMB} MB / {storageInfo.quotaMB} MB {storageInfo.persisted ? '· Protected' : ''}
            </span>
          )}
        </div>

        {/* Active Project Name + Database Actions */}
        <div className="p-3.5 border-b border-[#E2E8F0] space-y-2.5 bg-white">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              className="flex-1 min-w-44 px-3 py-1.5 text-xs font-semibold border border-[#CBD5E1] rounded-lg"
              placeholder={isAr ? 'اسم المشروع الحالي...' : 'Current project title...'}
            />
            <select
              data-testid="project-collection-select"
              value={projectCollection}
              onChange={(e) => setProjectCollection(e.target.value)}
              className="px-2 py-1.5 text-xs border border-[#CBD5E1] rounded-lg bg-white text-[#334155]"
              title={isAr ? 'تصنيف المشروع الحالي' : 'Current Project Collection'}
            >
              {COLLECTIONS.map((col) => (
                <option key={col.id} value={col.id}>
                  {isAr ? col.ar : col.en}
                </option>
              ))}
            </select>
            <button
              onClick={async () => {
                await saveCurrentProject();
                setStatusMsg(isAr ? 'تم الحفظ في قاعدة بياناتك الخاصة.' : 'Saved to your private database.');
                setTimeout(() => setStatusMsg(null), 2000);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isAr ? 'حفظ الآن' : 'Save Now'}</span>
            </button>
            <button
              onClick={() => {
                setDbModalOpen(false);
                setNewFileModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'ملف جديد فارغ' : 'New Blank File'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <button
                onClick={handleBackupAll}
                className="px-2.5 py-1 rounded-md border border-[#CBD5E1] hover:bg-[#F3F6FA] text-[#334155] font-medium flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>{isAr ? 'نسخ احتياطي كامل' : 'Backup Full DB'}</span>
              </button>
              <button
                onClick={() => backupInputRef.current?.click()}
                className="px-2.5 py-1 rounded-md border border-[#CBD5E1] hover:bg-[#F3F6FA] text-[#334155] font-medium flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>{isAr ? 'استعادة نسخة' : 'Restore DB'}</span>
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleRestoreBackup}
              />
            </div>

            {/* Tabs: Active Projects vs Safe Recycle Bin (Trash) */}
            <div className="flex bg-[#F1F5F9] p-0.5 rounded-lg border border-[#E2E8F0]">
              <button
                data-testid="db-tab-active"
                onClick={() => setActiveTab('active')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  activeTab === 'active' ? 'bg-white text-[#1E293B] shadow-2xs' : 'text-[#52637A]'
                }`}
              >
                {isAr ? `مشاريعي (${savedProjects.length})` : `Active (${savedProjects.length})`}
              </button>
              <button
                data-testid="db-tab-trash"
                onClick={() => setActiveTab('trash')}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer ${
                  activeTab === 'trash' ? 'bg-white text-[#B91C1C] shadow-2xs' : 'text-[#52637A]'
                }`}
              >
                {isAr ? `سلة المحذوفات (${trashedProjects.length})` : `Trash (${trashedProjects.length})`}
              </button>
            </div>
          </div>

          {/* Collection Filter Chips */}
          {activeTab === 'active' && (
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {COLLECTIONS.map((col) => (
                <button
                  key={col.id || 'all'}
                  data-testid={`filter-collection-${col.id || 'all'}`}
                  onClick={() => setFilterCollection(col.id)}
                  className={`px-2 py-0.5 rounded-full border text-[10px] font-semibold shrink-0 cursor-pointer ${
                    filterCollection === col.id
                      ? 'bg-[#991B1B] text-white border-[#991B1B]'
                      : 'bg-white text-[#475569] border-[#CBD5E1] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {isAr ? col.ar : col.en}
                </button>
              ))}
            </div>
          )}

          {statusMsg && (
            <div className="text-[11px] text-[#0F766E] font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{statusMsg}</span>
            </div>
          )}
        </div>

        {/* Saved Projects Gallery OR Safe Recycle Bin */}
        <div className="flex-1 overflow-y-auto p-3.5">
          {activeTab === 'active' ? (
            savedProjects.length === 0 ? (
              <div className="text-center py-10 text-xs text-[#64748B]">
                {isAr ? 'لا توجد مشاريع محفوظة بعد. اضغط "حفظ الآن" أو "ملف جديد فارغ".' : 'No saved projects yet.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {savedProjects
                  .filter((p) => !filterCollection || (p.collection || '') === filterCollection)
                  .map((p) => {
                  const isActive = p.projectKey === projectKey;
                  const colLabel = COLLECTIONS.find((c) => c.id && c.id === p.collection);
                  return (
                    <div
                      key={p.projectKey}
                      onClick={async () => {
                        await loadSavedProject(p.projectKey);
                        setDbModalOpen(false);
                      }}
                      className={`p-2.5 rounded-xl border flex items-center gap-3 transition-all cursor-pointer ${
                        isActive
                          ? 'bg-[#EFF6FF] border-[#2563EB] ring-1 ring-[#2563EB]'
                          : 'bg-white border-[#D5DCE4] hover:border-[#94A3B8]'
                      }`}
                    >
                      <div className="w-14 h-14 rounded-lg border border-[#CBD5E1] bg-white flex items-center justify-center overflow-hidden shrink-0">
                        {p.thumbnailDataUrl ? (
                          <img
                            src={p.thumbnailDataUrl}
                            alt={p.title}
                            className="w-full h-full object-contain"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        ) : (
                          <span className="text-[10px] font-mono-num text-[#94A3B8]">
                            {p.width}×{p.height}
                          </span>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-bold text-[#1E293B] truncate">{p.title}</div>
                        <div className="text-[10px] font-mono-num text-[#52637A] mt-0.5 flex items-center gap-1.5 flex-wrap">
                          <span>
                            {p.width} × {p.height} ·{' '}
                            {new Date(p.updatedAt).toLocaleDateString(isAr ? 'ar' : 'en')}
                          </span>
                          {colLabel && (
                            <span className="px-1.5 py-0.2 rounded bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA] text-[9px] font-sans font-semibold">
                              {isAr ? colLabel.ar : colLabel.en}
                            </span>
                          )}
                        </div>
                        {isActive && (
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            <span className="inline-block px-1.5 py-0.5 rounded bg-[#2563EB] text-white text-[9px] font-semibold">
                              {isAr ? 'المشروع المفتوح حالياً' : 'Currently Open'}
                            </span>
                            {savedProjects.length === 1 && (
                              <span className="inline-block px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#475569] text-[9px] font-medium">
                                {isAr ? 'محمي من الحذف (آخر مشروع)' : 'Protected (last project)'}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          onClick={async (e) => {
                            e.stopPropagation();
                            await duplicateSavedProject(p.projectKey);
                          }}
                          title={isAr ? 'نسخ المشروع' : 'Duplicate'}
                          className="p-1.5 rounded-md border border-[#E2E8F0] bg-white hover:border-[#2563EB] text-[#475569] hover:text-[#2563EB] cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {!isActive && (
                          <button
                            data-testid={`trash-project-${p.projectKey}`}
                            onClick={async (e) => {
                              e.stopPropagation();
                              await deleteSavedProject(p.projectKey);
                              setStatusMsg(
                                isAr
                                  ? 'نُقل المشروع بأمان إلى سلة المحذوفات ويمكنك استرجاعه بأي وقت.'
                                  : 'Moved safely to Trash — you can restore it anytime.'
                              );
                              setTimeout(() => setStatusMsg(null), 3000);
                            }}
                            title={isAr ? 'نقل إلى سلة المحذوفات (قابل للاسترجاع)' : 'Move to Trash'}
                            className="p-1.5 rounded-md border border-[#E2E8F0] bg-white hover:border-red-300 text-[#64748B] hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : trashedProjects.length === 0 ? (
            <div className="text-center py-10 text-xs text-[#64748B]">
              {isAr ? 'سلة المحذوفات فارغة — جميع مشاريعك بأمان.' : 'Trash is empty — all your projects are safe.'}
            </div>
          ) : (
            <div className="space-y-2">
              {trashedProjects.map((p) => (
                <div
                  key={p.projectKey}
                  className="p-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2]/50 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1E293B] truncate">{p.title}</div>
                    <div className="text-[10px] font-mono-num text-[#64748B]">
                      {p.width} × {p.height}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      data-testid={`restore-project-${p.projectKey}`}
                      onClick={async () => {
                        await restoreTrashedProject(p.projectKey);
                        setStatusMsg(isAr ? 'تم استرجاع المشروع بنجاح!' : 'Project restored!');
                        setTimeout(() => setStatusMsg(null), 2500);
                      }}
                      className="px-2.5 py-1 rounded-md bg-[#0F766E] hover:bg-[#115E59] text-white text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{isAr ? 'استرجاع' : 'Restore'}</span>
                    </button>
                    <button
                      onClick={async () => {
                        await permanentlyDeleteTrashedProject(p.projectKey);
                      }}
                      className="px-2 py-1 rounded-md border border-[#FCA5A5] text-[#B91C1C] hover:bg-red-100 text-[11px] font-medium cursor-pointer"
                    >
                      {isAr ? 'حذف نهائي' : 'Delete Forever'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
