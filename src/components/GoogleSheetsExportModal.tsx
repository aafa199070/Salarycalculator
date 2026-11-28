import React, { useState } from 'react';
import { User } from 'firebase/auth';
import { SalaryBreakdown, PayrollSummary } from '../types/salary';
import { createIraqiPayrollSpreadsheet, ExportResult } from '../services/googleSheets';
import { formatIQD } from '../utils/salary';
import {
  X,
  FileSpreadsheet,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Copy,
  Check,
  ShieldAlert,
} from 'lucide-react';

interface GoogleSheetsExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  token: string | null;
  onLogin: () => void;
  isLoggingIn: boolean;
  authNotice?: { type: 'info' | 'error'; message: string } | null;
  breakdowns: SalaryBreakdown[];
  summary: PayrollSummary;
  monthLabel: string;
}

export const GoogleSheetsExportModal: React.FC<GoogleSheetsExportModalProps> = ({
  isOpen,
  onClose,
  user,
  token,
  onLogin,
  isLoggingIn,
  authNotice,
  breakdowns,
  summary,
  monthLabel,
}) => {
  const [sheetTitle, setSheetTitle] = useState(
    `كشف_رواتب_الموظفين_بالدينار_العراقي_${monthLabel.replace(/\s+/g, '_')}`
  );
  const [isExporting, setIsExporting] = useState(false);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleExport = async () => {
    if (!token) {
      setExportError('يرجى تسجيل الدخول بحساب Google أولاً لتصدير البيانات');
      return;
    }

    setIsExporting(true);
    setExportError(null);

    try {
      const result = await createIraqiPayrollSpreadsheet(
        token,
        sheetTitle,
        breakdowns,
        monthLabel
      );
      setExportResult(result);
    } catch (err: any) {
      console.error('Export error:', err);
      setExportError(
        err.message || 'حدث خطأ أثناء الاتصال بخدمة Google Sheets. يرجى إعادة المحاولة.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleCopyLink = () => {
    if (exportResult?.spreadsheetUrl) {
      navigator.clipboard.writeText(exportResult.spreadsheetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleReset = () => {
    setExportResult(null);
    setExportError(null);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isExporting) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs overflow-y-auto no-print"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-emerald-800 dark:bg-emerald-900 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                تصدير ومزامنة كشف الرواتب إلى Google Sheets
              </h2>
              <p className="text-[11px] text-emerald-100">
                إنشاء جدول بيانات جديد بالدينار العراقي على حساب Google الخاص بك
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="إغلاق نافذة التصدير"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5">
          {/* Step 1: Authentication Check if Not Logged In */}
          {!user || !token ? (
            <div className="text-center py-6">
              <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto mb-3">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">
                الاتصال بحساب Google مطلوب
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4 leading-relaxed">
                لكي يتمكن التطبيق من إنشاء وتصدير جدول الرواتب مباشرة إلى Google Sheets الخاصة بك بإذن منك، يرجى تسجيل الدخول.
              </p>

              {authNotice && (
                <div
                  className={`max-w-md mx-auto mb-4 p-2.5 rounded-lg text-xs border text-right flex items-start gap-2 ${
                    authNotice.type === 'error'
                      ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-300'
                      : 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{authNotice.message}</span>
                </div>
              )}

              <button
                type="button"
                onClick={onLogin}
                disabled={isLoggingIn}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-600 shadow-sm transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
                aria-label="تسجيل الدخول باستخدام Google"
              >
                <svg className="w-4 h-4" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                </svg>
                <span>{isLoggingIn ? 'جاري الاتصال...' : 'تسجيل الدخول بحساب Google'}</span>
              </button>
            </div>
          ) : exportResult ? (
            /* Success State */
            <div className="text-center py-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto mb-3 ring-4 ring-emerald-50 dark:ring-emerald-900/50">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100 mb-1">
                تم إنشاء وتصدير جدول الرواتب بنجاح!
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-4">
                تم حفظ الجدول في Google Drive الخاص بك وجاهز للمعاينة والمشاركة والطباعة.
              </p>

              <div className="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border border-slate-200 dark:border-slate-700 mb-4 text-xs text-right">
                <div className="flex justify-between py-1">
                  <span className="text-slate-500 dark:text-slate-400">اسم الملف:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{exportResult.title}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500 dark:text-slate-400">عدد سجلات الموظفين:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{breakdowns.length} موظف</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500 dark:text-slate-400">إجمالي الرواتب الصافية:</span>
                  <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400" dir="ltr">
                    {formatIQD(summary.totalNetSalaries)}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2 justify-center">
                <a
                  href={exportResult.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm hover:shadow-md transition-all cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>فتح الجدول في Google Sheets</span>
                </a>

                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'تم النسخ!' : 'نسخ الرابط'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full sm:w-auto px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  تصدير كشف آخر
                </button>
              </div>
            </div>
          ) : (
            /* Confirmation Dialog (Mandatory user confirmation per skill instructions) */
            <div className="space-y-4">
              {/* Mandatory Confirmation Notice */}
              <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-xl p-3 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">تأكيد إنشاء وتصدير جدول البيانات</p>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed">
                    سيقوم هذا الإجراء بإنشاء جدول بيانات جديد ومفصل في حساب Google Drive الخاص بك بإذن منك يتضمن كافة بيانات الرواتب بالدينار العراقي لـ{' '}
                    <strong>{breakdowns.length}</strong> موظف.
                  </p>
                </div>
              </div>

              {/* Title input */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  عنوان ملف Google Sheets
                </label>
                <input
                  type="text"
                  value={sheetTitle}
                  onChange={(e) => setSheetTitle(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              {/* Summary of what will be written */}
              <div className="bg-slate-50 dark:bg-slate-800/70 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">حساب Google المتصل:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{user.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">عدد سجلات الموظفين:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-100">{breakdowns.length} موظف</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">إجمالي الرواتب الصافية:</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400" dir="ltr">
                    {formatIQD(summary.totalNetSalaries)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">أعمدة التقرير:</span>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    26 عمود (الاسمي، المخصصات، الاستقطاعات، الصافي، والتفقيط)
                  </span>
                </div>
              </div>

              {/* Error message if any */}
              {exportError && (
                <div className="bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-300 p-2.5 rounded-lg text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{exportError}</span>
                </div>
              )}

              {/* Dialog Action Buttons */}
              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isExporting}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                >
                  إلغاء
                </button>

                <button
                  type="button"
                  onClick={handleExport}
                  disabled={isExporting || breakdowns.length === 0}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm hover:shadow-md transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {isExporting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري التصدير والتنسيق...</span>
                    </>
                  ) : (
                    <>
                      <FileSpreadsheet className="w-4 h-4" />
                      <span>تأكيد التصدير إلى Google Sheets</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
