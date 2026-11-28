import React, { useState, useEffect, useMemo } from 'react';
import { User } from 'firebase/auth';
import {
  X,
  Mail,
  MessageCircle,
  FileDown,
  Send,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Calendar,
  BellRing,
  ShieldAlert,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import {
  DeliveryPreferences,
  EmailDeliveryResult,
} from '../types/delivery';
import { PayrollSummary, SalaryBreakdown } from '../types/salary';
import { formatIQD } from '../utils/salary';
import {
  buildWhatsAppDeepLink,
  buildWhatsAppPayrollMessage,
  filterAdvanceCareerAlerts,
  formatWhatsAppDisplay,
  isValidEmailAddress,
  normalizeWhatsAppNumber,
} from '../utils/deliveryAlerts';
import { downloadPdfBlob, generatePayrollSummaryPdf } from '../services/payrollPdf';
import { sendPayrollSummaryEmail } from '../services/gmailDelivery';

interface DeliverySettingsModalProps {
  isOpen: boolean;
  initialTab?: 'email' | 'whatsapp';
  initialOpenConfirmSend?: boolean;
  onClose: () => void;
  user: User | null;
  token: string | null;
  onLogin: () => void;
  isLoggingIn: boolean;
  authNotice?: { type: 'info' | 'error'; message: string } | null;
  preferences: DeliveryPreferences;
  onUpdatePreferences: (next: DeliveryPreferences) => void;
  breakdowns: SalaryBreakdown[];
  summary: PayrollSummary;
  monthLabel: string;
  selectedMonth: string;
}

export const DeliverySettingsModal: React.FC<DeliverySettingsModalProps> = ({
  isOpen,
  initialTab = 'email',
  initialOpenConfirmSend = false,
  onClose,
  user,
  token,
  onLogin,
  isLoggingIn,
  authNotice,
  preferences,
  onUpdatePreferences,
  breakdowns,
  summary,
  monthLabel,
  selectedMonth,
}) => {
  const [activeTab, setActiveTab] = useState<'email' | 'whatsapp'>(initialTab);
  const [isConfirmingSend, setIsConfirmingSend] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [emailResult, setEmailResult] = useState<EmailDeliveryResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pdfDownloadNotice, setPdfDownloadNotice] = useState<string | null>(null);
  const [copiedWaText, setCopiedWaText] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setIsConfirmingSend(initialOpenConfirmSend);
      setEmailResult(null);
      setErrorMessage(null);
      setPdfDownloadNotice(null);
    }
  }, [isOpen, initialTab, initialOpenConfirmSend]);

  // Auto-populate recipientEmail from signed-in Google account when empty
  useEffect(() => {
    if (isOpen && user?.email && !preferences.recipientEmail.trim()) {
      onUpdatePreferences({
        ...preferences,
        recipientEmail: user.email,
        emailEnabled: true,
      });
    }
  }, [isOpen, user?.email, preferences, onUpdatePreferences]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSendingEmail && !isGeneratingPdf) {
        if (isConfirmingSend) {
          setIsConfirmingSend(false);
        } else {
          onClose();
        }
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isConfirmingSend, isSendingEmail, isGeneratingPdf, onClose]);

  const alertItems = useMemo(
    () => filterAdvanceCareerAlerts(breakdowns, preferences.advanceAlertMonths),
    [breakdowns, preferences.advanceAlertMonths]
  );

  const normalizedWaPhone = useMemo(
    () => normalizeWhatsAppNumber(preferences.whatsappNumber),
    [preferences.whatsappNumber]
  );

  const waMessage = useMemo(
    () =>
      buildWhatsAppPayrollMessage(
        summary,
        breakdowns,
        monthLabel,
        alertItems,
        preferences.whatsappIncludeAlerts
      ),
    [summary, breakdowns, monthLabel, alertItems, preferences.whatsappIncludeAlerts]
  );

  const waDeepLink = useMemo(
    () => buildWhatsAppDeepLink(normalizedWaPhone, waMessage),
    [normalizedWaPhone, waMessage]
  );

  if (!isOpen) return null;

  const isEmailValid = isValidEmailAddress(preferences.recipientEmail);

  const handleDownloadPdf = async () => {
    setErrorMessage(null);
    setPdfDownloadNotice(null);
    setIsGeneratingPdf(true);
    try {
      const pdf = await generatePayrollSummaryPdf({
        breakdowns,
        summary,
        monthLabel,
        selectedMonth,
        alertItems,
        advanceAlertMonths: preferences.advanceAlertMonths,
      });
      downloadPdfBlob(pdf.blob, pdf.fileName);
      setPdfDownloadNotice(`تم إنشاء وتحميل الملف: ${pdf.fileName} (${pdf.pageCount} صفحة).`);
    } catch (err: any) {
      console.error('PDF generation error:', err);
      setErrorMessage(err?.message || 'حدث خطأ أثناء إنشاء ملف PDF.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleRequestEmailSend = () => {
    setErrorMessage(null);
    setEmailResult(null);

    if (!user || !token) {
      setErrorMessage('يرجى تسجيل الدخول بحساب Google أولاً لمنح صلاحية الإرسال عبر Gmail.');
      return;
    }
    if (!isEmailValid) {
      setErrorMessage('يرجى إدخال عنوان بريد إلكتروني صحيح للاستلام.');
      return;
    }
    setIsConfirmingSend(true);
  };

  const handleConfirmSendEmail = async () => {
    if (!token) {
      setErrorMessage('انتهت صلاحية جلسة Google. يرجى إعادة تسجيل الدخول.');
      setIsConfirmingSend(false);
      return;
    }
    setErrorMessage(null);
    setIsSendingEmail(true);
    try {
      let pdfAttachment = null;
      if (preferences.includePdfAttachment) {
        pdfAttachment = await generatePayrollSummaryPdf({
          breakdowns,
          summary,
          monthLabel,
          selectedMonth,
          alertItems,
          advanceAlertMonths: preferences.advanceAlertMonths,
        });
      }

      const result = await sendPayrollSummaryEmail({
        accessToken: token,
        recipientEmail: preferences.recipientEmail,
        summary,
        monthLabel,
        alertItems,
        advanceAlertMonths: preferences.advanceAlertMonths,
        pdfAttachment,
      });

      onUpdatePreferences({
        ...preferences,
        emailEnabled: true,
        lastSentMonth: selectedMonth,
        lastSentAt: result.sentAt,
      });
      setIsConfirmingSend(false);
      setEmailResult(result);
    } catch (err: any) {
      console.error('Gmail send error:', err);
      setErrorMessage(err?.message || 'تعذر إرسال الملخص الشهري عبر Gmail.');
      setIsConfirmingSend(false);
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleCopyWaMessage = () => {
    navigator.clipboard.writeText(waMessage);
    setCopiedWaText(true);
    setTimeout(() => setCopiedWaText(false), 2200);
  };

  const handleWhatsAppOpened = () => {
    onUpdatePreferences({
      ...preferences,
      whatsappEnabled: true,
      whatsappLastOpenedAt: new Date().toISOString(),
    });
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSendingEmail && !isGeneratingPdf) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs overflow-y-auto no-print"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-l from-emerald-800 to-teal-800 dark:from-emerald-900 dark:to-teal-950 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Mail className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                التقارير الشهرية PDF وإشعارات البريد والواتساب
              </h2>
              <p className="text-[11px] text-emerald-100">
                ربط البريد الإلكتروني لإرسال ملخص الرواتب PDF والتنبيهات الوظيفية المسبقة، والربط مع الواتساب الشخصي
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSendingEmail || isGeneratingPdf}
            className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="إغلاق نافذة تقارير البريد والواتساب"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 px-4 pt-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('email');
              setIsConfirmingSend(false);
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'email'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 rounded-t-lg'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>البريد الإلكتروني وملخص PDF</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('whatsapp');
              setIsConfirmingSend(false);
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold border-b-2 transition-colors cursor-pointer ${
              activeTab === 'whatsapp'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 rounded-t-lg'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>الواتساب الشخصي (WhatsApp)</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          {errorMessage && (
            <div className="bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-300 p-3 rounded-xl text-xs flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {pdfDownloadNotice && (
            <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200 p-3 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{pdfDownloadNotice}</span>
            </div>
          )}

          {/* TAB 1: EMAIL & PDF */}
          {activeTab === 'email' && (
            <>
              {isConfirmingSend ? (
                /* Explicit User Confirmation Dialog (Mandatory before sending email via Gmail API) */
                <div className="space-y-4 py-1">
                  <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-xl p-3.5 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                    <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold text-sm">
                        تأكيد إرسال التقرير الشهري عبر Gmail
                      </p>
                      <p className="text-xs text-amber-800 dark:text-amber-300 mt-1 leading-relaxed">
                        سيقوم التطبيق بإرسال رسالة بريد إلكتروني عبر حسابك في Gmail بإذن منك تتضمن ملخص الرواتب الشهري
                        {preferences.includePdfAttachment ? ' مع إرفاق ملف PDF المفصل' : ''} وتنبيهات الاستحقاقات الوظيفية المسبقة.
                      </p>
                    </div>
                  </div>

                  <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 text-xs space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">البريد المستلم:</span>
                      <span className="font-mono font-bold text-slate-900 dark:text-slate-100" dir="ltr">
                        {preferences.recipientEmail}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">الشهر المشمول:</span>
                      <span className="font-bold text-slate-800 dark:text-slate-100">{monthLabel}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">صافي الرواتب الإجمالي:</span>
                      <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400" dir="ltr">
                        {formatIQD(summary.totalNetSalaries)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">المرفق:</span>
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {preferences.includePdfAttachment
                          ? `ملخص_رواتب_الموظفين_${selectedMonth}.pdf (${breakdowns.length} موظف)`
                          : 'ملخص نصي بدون مرفق PDF'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500 dark:text-slate-400">تنبيهات الاستحقاق المسبقة:</span>
                      <span className="font-bold text-red-700 dark:text-red-400">
                        {alertItems.length > 0
                          ? `${alertItems.length} موظف (خلال ${preferences.advanceAlertMonths} أشهر)`
                          : 'لا توجد استحقاقات قريبة'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setIsConfirmingSend(false)}
                      disabled={isSendingEmail}
                      className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      إلغاء وتعديل
                    </button>

                    <button
                      type="button"
                      onClick={handleConfirmSendEmail}
                      disabled={isSendingEmail}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
                    >
                      {isSendingEmail ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>جاري إنشاء PDF والإرسال...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span>تأكيد الإرسال عبر Gmail</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : emailResult ? (
                /* Success View */
                <div className="text-center py-4 space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto ring-4 ring-emerald-50 dark:ring-emerald-900/40">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                    تم إرسال الملخص الشهري بنجاح!
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                    أُرسلت رسالة التقرير الشهري{emailResult.attachedPdfName ? ` مع ملف ${emailResult.attachedPdfName}` : ''} إلى{' '}
                    <strong dir="ltr">{emailResult.recipientEmail}</strong>.
                  </p>
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEmailResult(null)}
                      className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-lg cursor-pointer"
                    >
                      العودة للإعدادات
                    </button>
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              ) : (
                /* Email & PDF Configuration Form */
                <>
                  {/* Google Account Connection Status */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          حساب Google للإرسال (Gmail)
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {user && token
                            ? `متصل بالحساب: ${user.email}`
                            : 'اربط حسابك في Google لإرسال التقرير الشهري PDF مباشرة عبر Gmail بإذن منك.'}
                        </p>
                      </div>

                      {user && token ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>متصل وجاهز للإرسال</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={onLogin}
                          disabled={isLoggingIn}
                          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 shadow-xs cursor-pointer shrink-0"
                        >
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48">
                            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                          </svg>
                          <span>{isLoggingIn ? 'جاري الاتصال...' : 'ربط حساب Google'}</span>
                        </button>
                      )}
                    </div>

                    {authNotice && (
                      <div
                        className={`mt-2.5 p-2 rounded-lg text-[11px] border flex items-start gap-1.5 ${
                          authNotice.type === 'error'
                            ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800/70 text-red-700 dark:text-red-300'
                            : 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70 text-amber-800 dark:text-amber-200'
                        }`}
                      >
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{authNotice.message}</span>
                      </div>
                    )}
                  </div>

                  {/* Recipient & Schedule Preferences */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="delivery-recipient-email"
                          className="text-xs font-bold text-slate-700 dark:text-slate-200"
                        >
                          البريد الإلكتروني المستلم للملخص الشهري
                        </label>
                        {user?.email && preferences.recipientEmail !== user.email && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdatePreferences({
                                ...preferences,
                                recipientEmail: user.email || '',
                                emailEnabled: true,
                              })
                            }
                            className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                          >
                            استخدام بريدي ({user.email})
                          </button>
                        )}
                      </div>
                      <input
                        id="delivery-recipient-email"
                        type="email"
                        dir="ltr"
                        placeholder="name@example.com"
                        value={preferences.recipientEmail}
                        onChange={(e) =>
                          onUpdatePreferences({
                            ...preferences,
                            recipientEmail: e.target.value,
                            emailEnabled: isValidEmailAddress(e.target.value)
                              ? true
                              : preferences.emailEnabled,
                          })
                        }
                        className="w-full text-xs p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono text-left focus:outline-hidden focus:border-emerald-600"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="delivery-monthly-day"
                        className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        يوم التذكير والإرسال الشهري التلقائي
                      </label>
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                        <select
                          id="delivery-monthly-day"
                          value={preferences.monthlySendDay}
                          onChange={(e) =>
                            onUpdatePreferences({
                              ...preferences,
                              monthlySendDay: Number(e.target.value),
                            })
                          }
                          className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer"
                        >
                          <option value={1}>اليوم 1 من كل شهر</option>
                          <option value={15}>اليوم 15 من كل شهر</option>
                          <option value={20}>اليوم 20 من كل شهر</option>
                          <option value={25}>اليوم 25 من كل شهر (موصى به)</option>
                          <option value={28}>اليوم 28 (نهاية الشهر)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="delivery-advance-months"
                        className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1"
                      >
                        الإشعار المسبق للاستحقاقات الوظيفية
                      </label>
                      <div className="flex items-center gap-2">
                        <BellRing className="w-4 h-4 text-red-500 shrink-0" />
                        <select
                          id="delivery-advance-months"
                          value={preferences.advanceAlertMonths}
                          onChange={(e) =>
                            onUpdatePreferences({
                              ...preferences,
                              advanceAlertMonths: Number(e.target.value),
                            })
                          }
                          className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer"
                        >
                          <option value={1}>قبل موعد الاستحقاق بشهر واحد</option>
                          <option value={2}>قبل موعد الاستحقاق بشهرين</option>
                          <option value={3}>قبل موعد الاستحقاق بـ 3 أشهر (المعتمد)</option>
                          <option value={4}>قبل موعد الاستحقاق بـ 4 أشهر</option>
                          <option value={6}>قبل موعد الاستحقاق بـ 6 أشهر</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Toggles */}
                  <div className="space-y-2 pt-1">
                    <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preferences.emailEnabled && preferences.monthlyAutoPromptEnabled}
                        onChange={(e) =>
                          onUpdatePreferences({
                            ...preferences,
                            emailEnabled: e.target.checked,
                            monthlyAutoPromptEnabled: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                      <span>
                        تفعيل التجهيز الشهري التلقائي عند حلول يوم {preferences.monthlySendDay} من الشهر (مع تأكيد الإرسال)
                      </span>
                    </label>

                    <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={preferences.includePdfAttachment}
                        onChange={(e) =>
                          onUpdatePreferences({
                            ...preferences,
                            includePdfAttachment: e.target.checked,
                          })
                        }
                        className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                      />
                      <span>إرفاق ملف كشف الرواتب الشهري بصيغة PDF داخل البريد الإلكتروني</span>
                    </label>
                  </div>

                  {/* Live Career Alerts Preview inside Email Report */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>محتوى التقرير لشهر {monthLabel}</span>
                      </span>
                      <span className="text-[11px] font-bold text-red-700 dark:text-red-400">
                        {alertItems.length} تنبيه استحقاق مسبق
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300">
                      يشمل {summary.totalEmployees} موظف • الصافي:{' '}
                      <strong dir="ltr">{formatIQD(summary.totalNetSalaries)}</strong>
                      {preferences.lastSentMonth === selectedMonth && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          {' '}
                          • (تم إرسال تقرير هذا الشهر مسبقاً)
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={handleDownloadPdf}
                      disabled={isGeneratingPdf || breakdowns.length === 0}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {isGeneratingPdf ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>جاري تجهيز PDF...</span>
                        </>
                      ) : (
                        <>
                          <FileDown className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                          <span>تحميل ملخص PDF الآن</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleRequestEmailSend}
                      disabled={breakdowns.length === 0}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>إرسال الملخص PDF عبر Gmail</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}

          {/* TAB 2: WHATSAPP LINKING */}
          {activeTab === 'whatsapp' && (
            <div className="space-y-4">
              <div className="bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-3 text-[11px] text-emerald-900 dark:text-emerald-200 leading-relaxed">
                <strong>الربط مع الواتساب الشخصي:</strong> أدخل رقم هاتفك المرتبط بتطبيق الواتساب ليتم حفظه وتجهيز ملخص الرواتب الشهري مع تنبيهات العلاوة والترفيع المسبقة، وفتحه مباشرة في محادثتك على واتساب بضغطة واحدة.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="whatsapp-phone-input"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    رقم الواتساب الشخصي (مع الرمز الدولي أو 07...)
                  </label>
                  <input
                    id="whatsapp-phone-input"
                    type="tel"
                    dir="ltr"
                    placeholder="07701234567 أو +9647701234567"
                    value={preferences.whatsappNumber}
                    onChange={(e) => {
                      const val = e.target.value;
                      onUpdatePreferences({
                        ...preferences,
                        whatsappNumber: val,
                        whatsappEnabled: Boolean(normalizeWhatsAppNumber(val)),
                      });
                    }}
                    className="w-full text-xs p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono text-left focus:outline-hidden focus:border-emerald-600"
                  />
                  {preferences.whatsappNumber.trim() !== '' && (
                    <p
                      className={`text-[10px] mt-1 ${
                        normalizedWaPhone
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {normalizedWaPhone
                        ? `الرقم المعتمد: ${formatWhatsAppDisplay(normalizedWaPhone)}`
                        : 'يرجى إدخال رقم واتساب صحيح (مثال عراقي: 07701234567)'}
                    </p>
                  )}
                </div>

                <div className="flex flex-col justify-center gap-2 pt-1 sm:pt-5">
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferences.whatsappIncludeAlerts}
                      onChange={(e) =>
                        onUpdatePreferences({
                          ...preferences,
                          whatsappIncludeAlerts: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                    />
                    <span>تضمين تنبيهات الاستحقاق المسبقة في الرسالة</span>
                  </label>
                </div>
              </div>

              {/* Message Preview */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    معاينة رسالة الواتساب الجاهزة
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyWaMessage}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-700 dark:hover:text-emerald-400 cursor-pointer"
                  >
                    {copiedWaText ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>نسخ النص</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-[11px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap font-sans leading-relaxed max-h-44 overflow-y-auto">
                  {waMessage}
                </pre>
              </div>

              {/* WhatsApp Actions */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={isGeneratingPdf || breakdowns.length === 0}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isGeneratingPdf ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>جاري التجهيز...</span>
                    </>
                  ) : (
                    <>
                      <FileDown className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                      <span>تنزيل ملف PDF لإرفاقه</span>
                    </>
                  )}
                </button>

                {waDeepLink ? (
                  <a
                    href={waDeepLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={handleWhatsAppOpened}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all active:scale-95"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال الملخص عبر واتساب</span>
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-bold rounded-lg cursor-not-allowed"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>أدخل رقم الواتساب للتفعيل</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
