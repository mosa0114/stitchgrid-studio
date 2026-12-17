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
} from 'lucide-react';
import { useStudioStore } from '../store/useStudioStore';
import { exportFullDatabaseJSON, importFullDatabaseJSON } from '../db/projectDb';

export const DatabaseProjectsModal: React.FC = () => {
  const {
    lang,
    dbModalOpen,
    setDbModalOpen,
    setNewFileModalOpen,
    projectKey,
    projectTitle,
    setProjectTitle,
    savedProjects,
    lastSavedAt,
    saveCurrentProject,
    loadSavedProject,
    duplicateSavedProject,
    deleteSavedProject,
    refreshSavedProjects,
  } = useStudioStore();

  const isAr = lang === 'ar';
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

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
            ? `تمت استعادة ${count} مشروع بنجاح إلى قاعدة البيانات المحلية.`
            : `Restored ${count} project(s) into local database.`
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
      aria-label={isAr ? 'مشاريعي وقاعدة البيانات المحلية' : 'Projects and Local Database'}
      data-testid="database-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3"
      onClick={() => setDbModalOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl border border-[#D5DCE4] shadow-2xl overflow-hidden flex flex-col max-h-[86dvh]"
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
                {isAr ? 'مشاريعي وقاعدة البيانات المحلية (IndexedDB)' : 'Projects & Local Database (IndexedDB)'}
              </h2>
              <p className="text-[11px] text-[#52637A]">
                {isAr
                  ? `حفظ تلقائي أوفلاين · ${savedProjects.length} مشروع محفوظ`
                  : `Auto-saved offline · ${savedProjects.length} saved project(s)`}
                {lastSavedAt && (
                  <span className="ms-2 font-mono-num text-[#0F766E]">
                    ({new Date(lastSavedAt).toLocaleTimeString(isAr ? 'ar' : 'en', { hour: '2-digit', minute: '2-digit' })})
                  </span>
                )}
              </p>
            </div>
          </div>
          <button
            onClick={() => setDbModalOpen(false)}
            className="p-1.5 rounded-full hover:bg-[#E2E8F0] text-[#475569] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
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
            <button
              onClick={async () => {
                await saveCurrentProject();
                setStatusMsg(isAr ? 'تم الحفظ في قاعدة البيانات.' : 'Saved to database.');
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
                <span>{isAr ? 'نسخ احتياطي كامل للداتا بيس' : 'Backup Full DB'}</span>
              </button>
              <button
                onClick={() => backupInputRef.current?.click()}
                className="px-2.5 py-1 rounded-md border border-[#CBD5E1] hover:bg-[#F3F6FA] text-[#334155] font-medium flex items-center gap-1 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5 text-[#0F766E]" />
                <span>{isAr ? 'استعادة نسخة احتياطية' : 'Restore DB'}</span>
              </button>
              <input
                ref={backupInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleRestoreBackup}
              />
            </div>

            {statusMsg && (
              <span className="text-[#0F766E] font-semibold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{statusMsg}</span>
              </span>
            )}
          </div>
        </div>

        {/* Saved Projects Gallery */}
        <div className="flex-1 overflow-y-auto p-3.5">
          {savedProjects.length === 0 ? (
            <div className="text-center py-10 text-xs text-[#64748B]">
              {isAr ? 'لا توجد مشاريع محفوظة بعد. اضغط "حفظ الآن" أو "ملف جديد فارغ".' : 'No saved projects yet.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {savedProjects.map((p) => {
                const isActive = p.projectKey === projectKey;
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
                    {/* Thumbnail */}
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
                      <div className="text-[10px] font-mono-num text-[#52637A] mt-0.5">
                        {p.width} × {p.height} ·{' '}
                        {new Date(p.updatedAt).toLocaleDateString(isAr ? 'ar' : 'en')}
                      </div>
                      {isActive && (
                        <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-[#2563EB] text-white text-[9px] font-semibold">
                          {isAr ? 'المشروع المفتوح حالياً' : 'Currently Open'}
                        </span>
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
                          onClick={async (e) => {
                            e.stopPropagation();
                            await deleteSavedProject(p.projectKey);
                          }}
                          title={isAr ? 'حذف من قاعدة البيانات' : 'Delete'}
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
          )}
        </div>
      </div>
    </div>
  );
};
