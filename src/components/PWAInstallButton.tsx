import React, { useState } from 'react';
import {
  Smartphone,
  Download,
  X,
  Copy,
  Check,
  ExternalLink,
  Info,
  Share,
  Package,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [installing, setInstalling] = useState(false);

  if (isInstalled) {
    return null;
  }

  const currentUrl =
    typeof window !== 'undefined' ? window.location.origin : '';

  const handleDirectInstall = async () => {
    setInstalling(true);
    try {
      const accepted = await install();
      if (accepted) {
        setIsModalOpen(false);
      }
    } finally {
      setInstalling(false);
    }
  };

  const handleCopyUrl = async () => {
    if (!currentUrl) return;
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored silently if clipboard blocked in sandbox
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsModalOpen(true)}
        title="تثبيت التطبيق أو تصدير ملف APK للأندرويد"
        aria-label="تثبيت التطبيق أو الحصول على APK"
        className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/80 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Smartphone className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
        <span className="hidden lg:inline">تطبيق APK</span>
      </button>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs p-4 no-print"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-apk-modal-title"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-700 text-white flex items-center justify-center shrink-0">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2
                    id="pwa-apk-modal-title"
                    className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate"
                  >
                    تثبيت التطبيق وتصدير APK للأندرويد
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    جاهز للعمل كتطبيق مستقل ويدعم العمل دون إنترنت
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-right">
              {/* Direct PWA Install */}
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/30 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                    <Download className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <span>1. التثبيت الفوري على الهاتف (بدون ملف APK)</span>
                  </h3>
                </div>
                {isInstallable ? (
                  <>
                    <p className="text-xs text-emerald-900/90 dark:text-emerald-200/80 leading-relaxed">
                      يمكنك تثبيت التطبيق مباشرة الآن على جهازك مع أيقونة مستقلة على الشاشة الرئيسية ودعم كامل لحساب Google.
                    </p>
                    <button
                      type="button"
                      onClick={handleDirectInstall}
                      disabled={installing}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2.5 px-4 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>{installing ? 'جاري التثبيت...' : 'تثبيت التطبيق الآن'}</span>
                    </button>
                  </>
                ) : isIOS ? (
                  <p className="text-xs text-emerald-900/90 dark:text-emerald-200/80 leading-relaxed flex flex-col gap-1">
                    <span className="inline-flex items-center gap-1">
                      1. اضغط على زر <strong>المشاركة</strong> <Share className="w-3.5 h-3.5 inline" /> في متصفح Safari.
                    </span>
                    <span>
                      2. اختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                    </span>
                  </p>
                ) : (
                  <p className="text-xs text-emerald-900/90 dark:text-emerald-200/80 leading-relaxed">
                    افتح رابط التطبيق في متصفح <strong>Chrome</strong> على هاتف الأندرويد، ثم اضغط قائمة النقاط الثلاث واختر <strong>تثبيت التطبيق (Install App)</strong> ليظهر كتطبيق كامل على جهازك.
                  </p>
                )}
              </div>

              {/* Generate real APK via PWABuilder */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 p-4 space-y-2.5">
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>2. استخراج ملف APK جاهز عبر PWABuilder (الأسهل)</span>
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  تم تجهيز ملف التعريف (Manifest) وخدمة العمل دون إنترنت والأيقونات المطلوبة. انسخ رابط التطبيق التالي والصقه في موقع PWABuilder لتحميل ملف <span className="font-mono font-semibold">.apk</span> مباشر خلال دقيقة:
                </p>
                {currentUrl && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={currentUrl}
                      dir="ltr"
                      aria-label="رابط التطبيق"
                      className="flex-1 min-w-0 text-[11px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-2 text-slate-700 dark:text-slate-200 select-all"
                    />
                    <button
                      type="button"
                      onClick={handleCopyUrl}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-700 dark:hover:bg-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {copied ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>تم النسخ</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>نسخ الرابط</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
                <a
                  href={`https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(currentUrl)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline pt-0.5"
                >
                  <span>فتح رابط التطبيق في PWABuilder</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
              </div>

              {/* Build via Capacitor Android Project */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-1.5">
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                  3. بناء APK محلياً عبر مشروع Android (Capacitor)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  تم تجهيز مشروع الأندرويد الكامل وملف البناء التلقائي لـ GitHub Actions داخل المشروع. يمكنك فتحه في <strong>Android Studio</strong> أو تشغيل البناء التلقائي على GitHub لاستخراج ملف <span className="font-mono font-semibold">app-debug.apk</span>.
                </p>
              </div>

              {/* Google OAuth notice */}
              <div className="flex items-start gap-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 p-3 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  لضمان عمل تسجيل الدخول بحساب Google (التصدير إلى Sheets والإرسال عبر Gmail) دون قيود، يُنصح بالتثبيت المباشر من Chrome أو استخراج APK عبر PWABuilder (Trusted Web Activity).
                </span>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex justify-end">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 text-xs font-bold rounded-lg bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 hover:bg-slate-300/80 dark:hover:bg-slate-700 transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
