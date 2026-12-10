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
  Zap,
  History,
  Trash2,
  Users,
  Webhook,
  PauseCircle,
} from 'lucide-react';
import {
  AutoDispatchChannel,
  AutoDispatchKind,
  DeliveryPreferences,
  EmailDeliveryResult,
} from '../types/delivery';
import { EmployeeSalaryInput, PayrollSummary, SalaryBreakdown } from '../types/salary';
import { formatIQD, formatISODateDDMMYYYY } from '../utils/salary';
import {
  appendDispatchLog,
  buildEmployeeCareerWhatsAppMessage,
  buildEmployeeMonthlyWhatsAppMessage,
  buildWhatsAppDeepLink,
  buildWhatsAppPayrollMessage,
  filterAdvanceCareerAlerts,
  formatWhatsAppDisplay,
  isValidEmailAddress,
  isValidWebhookUrl,
  normalizeWhatsAppNumber,
} from '../utils/deliveryAlerts';
import { downloadPdfBlob, generatePayrollSummaryPdf } from '../services/payrollPdf';
import { dispatchAutomatedWebhook, sendPayrollSummaryEmail } from '../services/gmailDelivery';
import { getFirebaseIdToken } from '../services/firebaseAuth';

interface DeliverySettingsModalProps {
  isOpen: boolean;
  initialTab?: 'email' | 'whatsapp' | 'logs';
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
  onTriggerAutoDispatchNow?: () => void;
  isAutoDispatching?: boolean;
  onEditEmployee?: (emp: EmployeeSalaryInput) => void;
}

const CHANNEL_LABELS: Record<AutoDispatchChannel, string> = {
  gmail: 'Gmail تلقائي',
  webhook: 'Webhook آلي',
  whatsapp: 'واتساب',
};

const KIND_LABELS: Record<AutoDispatchKind, string> = {
  monthly_admin_summary: 'التقرير الشهري للإدارة',
  monthly_employee_payslip: 'قسيمة راتب للموظف',
  career_admin_digest: 'تنبيهات استحقاق للإدارة',
  career_employee_alert: 'تنبيه استحقاق للموظف',
};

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
  onTriggerAutoDispatchNow,
  isAutoDispatching = false,
  onEditEmployee,
}) => {
  const [activeTab, setActiveTab] = useState<'email' | 'whatsapp' | 'logs'>(initialTab);
  const [copiedIdToken, setCopiedIdToken] = useState(false);
  const [isCopyingIdToken, setIsCopyingIdToken] = useState(false);
  const [isConfirmingSend, setIsConfirmingSend] = useState(false);
  const [isConfirmingAutomation, setIsConfirmingAutomation] = useState(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [isSendingEmail, setIsSendingEmail] = useState(false);
  const [isTestingWebhook, setIsTestingWebhook] = useState(false);
  const [emailResult, setEmailResult] = useState<EmailDeliveryResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [copiedWaText, setCopiedWaText] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setIsConfirmingSend(initialOpenConfirmSend);
      setIsConfirmingAutomation(false);
      setEmailResult(null);
      setErrorMessage(null);
      setStatusNotice(null);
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
      if (e.key === 'Escape' && !isSendingEmail && !isGeneratingPdf && !isTestingWebhook) {
        if (isConfirmingSend) {
          setIsConfirmingSend(false);
        } else if (isConfirmingAutomation) {
          setIsConfirmingAutomation(false);
        } else {
          onClose();
        }
      }
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isOpen,
    isConfirmingSend,
    isConfirmingAutomation,
    isSendingEmail,
    isGeneratingPdf,
    isTestingWebhook,
    onClose,
  ]);

  const alertItems = useMemo(
    () => filterAdvanceCareerAlerts(breakdowns, preferences.advanceAlertMonths),
    [breakdowns, preferences.advanceAlertMonths]
  );

  const alertMapByEmpId = useMemo(
    () => new Map(alertItems.map((item) => [item.breakdown.id, item])),
    [alertItems]
  );

  const contactStats = useMemo(() => {
    let emailCount = 0;
    let waCount = 0;
    for (const b of breakdowns) {
      if (b.employee.autoNotifyEnabled === false) continue;
      if (isValidEmailAddress(b.employee.email || '')) emailCount++;
      if (normalizeWhatsAppNumber(b.employee.whatsappNumber || '')) waCount++;
    }
    return { emailCount, waCount, total: breakdowns.length };
  }, [breakdowns]);

  const employeesWithWhatsApp = useMemo(
    () =>
      breakdowns.filter((b) =>
        Boolean(normalizeWhatsAppNumber(b.employee.whatsappNumber || ''))
      ),
    [breakdowns]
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
  const isWebhookValid = isValidWebhookUrl(preferences.webhookUrl);

  const handleDownloadPdf = async () => {
    setErrorMessage(null);
    setStatusNotice(null);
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
      setStatusNotice(`تم إنشاء وتحميل الملف: ${pdf.fileName} (${pdf.pageCount} صفحة).`);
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

      const nextLogs = appendDispatchLog(preferences.dispatchLogs, {
        kind: 'monthly_admin_summary',
        channel: 'gmail',
        recipientName: 'الإدارة / مسؤول الرواتب',
        recipientTarget: result.recipientEmail,
        status: 'sent',
        summary: `إرسال ملخص شهر ${monthLabel}${result.attachedPdfName ? ` (${result.attachedPdfName})` : ''}`,
      });

      onUpdatePreferences({
        ...preferences,
        emailEnabled: true,
        lastSentMonth: selectedMonth,
        lastSentAt: result.sentAt,
        dispatchLogs: nextLogs,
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

  const handleConfirmAuthorizeAutomation = () => {
    setErrorMessage(null);
    const hasAnyTarget =
      (preferences.autoSendToAdmin &&
        (isEmailValid || (preferences.webhookEnabled && isWebhookValid))) ||
      (preferences.autoSendToEmployees &&
        (contactStats.emailCount > 0 || (preferences.webhookEnabled && contactStats.waCount > 0)));

    if (!hasAnyTarget) {
      setErrorMessage(
        'يرجى تحديد بريد إلكتروني أو رابط Webhook للإدارة أو تسجيل بريد/واتساب لموظف واحد على الأقل قبل تفعيل الإرسال التلقائي.'
      );
      setIsConfirmingAutomation(false);
      return;
    }

    onUpdatePreferences({
      ...preferences,
      autoDispatchAuthorized: true,
      autoDispatchAuthorizedAt: new Date().toISOString(),
      emailEnabled: isEmailValid ? true : preferences.emailEnabled,
    });
    setIsConfirmingAutomation(false);
    setStatusNotice('تم تفعيل الإرسال التلقائي بنجاح. سيقوم النظام بفحص وإرسال التقارير والتنبيهات المستحقة تلقائياً.');
    if (onTriggerAutoDispatchNow) {
      setTimeout(() => onTriggerAutoDispatchNow(), 120);
    }
  };

  const handleDisableAutomation = () => {
    onUpdatePreferences({
      ...preferences,
      autoDispatchAuthorized: false,
    });
    setStatusNotice('تم إيقاف الإرسال التلقائي مؤقتاً.');
  };

  const handleTestWebhook = async () => {
    setErrorMessage(null);
    setStatusNotice(null);
    if (!isWebhookValid) {
      setErrorMessage('يرجى إدخال رابط Webhook صحيح يبدأ بـ https:// أو http://');
      return;
    }
    setIsTestingWebhook(true);
    try {
      let firebaseIdToken: string | null = null;
      if (preferences.webhookSendFirebaseToken) {
        firebaseIdToken = await getFirebaseIdToken();
        if (!firebaseIdToken) {
          throw new Error(
            'يرجى تسجيل الدخول بحساب Google أولاً لإرفاق رمز تحقق Firebase ID Token مع طلب Webhook.'
          );
        }
      }
      await dispatchAutomatedWebhook({
        webhookUrl: preferences.webhookUrl,
        firebaseIdToken,
        payload: {
          event: 'webhook_test',
          triggeredAt: new Date().toISOString(),
          month: selectedMonth,
          monthLabel,
          recipient: {
            role: 'admin',
            name: 'اختبار الربط الآلي',
            email: preferences.recipientEmail || undefined,
            whatsappNumber: normalizedWaPhone || undefined,
          },
          messageText: `اختبار ناجح للربط الآلي من نظام كشف الرواتب العراقي (${monthLabel}) — عدد الموظفين: ${summary.totalEmployees}`,
        },
      });
      onUpdatePreferences({
        ...preferences,
        webhookEnabled: true,
        dispatchLogs: appendDispatchLog(preferences.dispatchLogs, {
          kind: 'monthly_admin_summary',
          channel: 'webhook',
          recipientName: 'اختبار Webhook',
          recipientTarget: preferences.webhookUrl.trim(),
          status: 'sent',
          summary: `نجاح اختبار الربط الآلي لشهر ${monthLabel}`,
        }),
      });
      setStatusNotice('تم إرسال رسالة اختبار Webhook بنجاح (200 OK).');
    } catch (err: any) {
      onUpdatePreferences({
        ...preferences,
        dispatchLogs: appendDispatchLog(preferences.dispatchLogs, {
          kind: 'monthly_admin_summary',
          channel: 'webhook',
          recipientName: 'اختبار Webhook',
          recipientTarget: preferences.webhookUrl.trim(),
          status: 'failed',
          summary: err?.message || 'فشل اختبار Webhook',
        }),
      });
      setErrorMessage(err?.message || 'تعذر الاتصال برابط Webhook.');
    } finally {
      setIsTestingWebhook(false);
    }
  };

  const handleCopyWaMessage = () => {
    navigator.clipboard.writeText(waMessage);
    setCopiedWaText(true);
    setTimeout(() => setCopiedWaText(false), 2200);
  };

  const handleWhatsAppOpened = (
    recipientName = 'الواتساب الشخصي للإدارة',
    targetPhone = normalizedWaPhone,
    kind: AutoDispatchKind = 'monthly_admin_summary',
    summaryText = `فتح محادثة واتساب لإرسال ملخص شهر ${monthLabel}`
  ) => {
    onUpdatePreferences({
      ...preferences,
      whatsappEnabled: true,
      whatsappLastOpenedAt: new Date().toISOString(),
      dispatchLogs: appendDispatchLog(preferences.dispatchLogs, {
        kind,
        channel: 'whatsapp',
        recipientName,
        recipientTarget: targetPhone ? `+${targetPhone}` : 'WhatsApp',
        status: 'sent',
        summary: summaryText,
      }),
    });
  };

  return (
    <div
      onClick={(e) => {
        if (
          e.target === e.currentTarget &&
          !isSendingEmail &&
          !isGeneratingPdf &&
          !isTestingWebhook
        ) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs overflow-y-auto no-print"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-l from-emerald-800 to-teal-800 dark:from-emerald-900 dark:to-teal-950 text-white px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                الإرسال التلقائي للتقارير الشهرية وتنبيهات الاستحقاق
              </h2>
              <p className="text-[11px] text-emerald-100">
                توجيه التقارير PDF وتنبيهات العلاوة والترفيع تلقائياً للشخص المعني عبر Gmail وواتساب/Webhook
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSendingEmail || isGeneratingPdf || isTestingWebhook}
            className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="إغلاق نافذة تقارير البريد والواتساب"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 px-4 pt-2 gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('email');
              setIsConfirmingSend(false);
              setIsConfirmingAutomation(false);
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'email'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 rounded-t-lg'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>البريد التلقائي و PDF</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('whatsapp');
              setIsConfirmingSend(false);
              setIsConfirmingAutomation(false);
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'whatsapp'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 rounded-t-lg'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>الواتساب والربط الآلي (Webhook)</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('logs');
              setIsConfirmingSend(false);
              setIsConfirmingAutomation(false);
              setErrorMessage(null);
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'logs'
                ? 'border-emerald-600 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 rounded-t-lg'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>سجل الإرسال التلقائي</span>
            {preferences.dispatchLogs.length > 0 && (
              <span className="px-1.5 py-0.5 text-[10px] rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 tabular-nums">
                {preferences.dispatchLogs.length}
              </span>
            )}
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

          {statusNotice && (
            <div className="bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200 p-3 rounded-xl text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>{statusNotice}</span>
            </div>
          )}

          {/* TAB 1: EMAIL, PDF & HANDS-FREE AUTOMATION */}
          {activeTab === 'email' && (
            <>
              {isConfirmingAutomation ? (
                /* Explicit One-Time Confirmation for Unattended Automatic Gmail & Webhook Dispatch */
                <div className="space-y-4 py-1">
                  <div className="bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-950 dark:text-amber-200">
                    <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1.5">
                      <p className="font-extrabold text-sm">
                        تأكيد تفعيل الإرسال التلقائي بدون تدخل يدوي
                      </p>
                      <p className="text-xs text-amber-900 dark:text-amber-300 leading-relaxed">
                        بتأكيدك هذا، تفوّض التطبيق بإرسال الرسائل تلقائياً عبر حسابك في Gmail (وعبر Webhook الآلي إذا كان مفعّلاً) فور تحقق الشروط التالية دون الحاجة لموافقتك في كل مرة:
                      </p>
                      <ul className="list-disc pr-5 space-y-1 text-[11px] text-amber-900 dark:text-amber-200 pt-1">
                        {preferences.autoSendMonthlyReport && (
                          <li>
                            إرسال التقرير الشهري PDF عند حلول اليوم <strong>{preferences.monthlySendDay}</strong> من كل شهر.
                          </li>
                        )}
                        {preferences.autoSendCareerAlerts && (
                          <li>
                            إرسال تنبيه فوري بموعد العلاوة أو الترفيع القادم عند دخول نافذة التنبيه المسبق (<strong>{preferences.advanceAlertMonths}</strong> أشهر أو المدة المخصصة للموظف).
                          </li>
                        )}
                        {preferences.autoSendToEmployees && (
                          <li>
                            الإرسال المباشر إلى <strong>الشخص المعني</strong> (قسيمة الراتب + تنبيه الاستحقاق) لـ{' '}
                            <strong>{contactStats.emailCount}</strong> موظف ببريد إلكتروني مسجل.
                          </li>
                        )}
                        {preferences.autoSendToAdmin && isEmailValid && (
                          <li>
                            إرسال نسخة إدارية شاملة إلى <strong dir="ltr">{preferences.recipientEmail}</strong>.
                          </li>
                        )}
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="button"
                      onClick={() => setIsConfirmingAutomation(false)}
                      className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                    >
                      إلغاء والعودة
                    </button>

                    <button
                      type="button"
                      onClick={handleConfirmAuthorizeAutomation}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all active:scale-95 cursor-pointer"
                    >
                      <Zap className="w-4 h-4" />
                      <span>تأكيد وتفعيل الإرسال التلقائي الآن</span>
                    </button>
                  </div>
                </div>
              ) : isConfirmingSend ? (
                /* Explicit User Confirmation Dialog before single manual Gmail send */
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
                /* Email & Automation Configuration Form */
                <>
                  {/* Hands-Free Automation Authorization Card */}
                  <div
                    className={`rounded-xl border p-3.5 space-y-3 ${
                      preferences.autoDispatchAuthorized
                        ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800/70'
                        : 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/70'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-2.5">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            preferences.autoDispatchAuthorized
                              ? 'bg-emerald-600 text-white'
                              : 'bg-amber-500 text-white'
                          }`}
                        >
                          <Zap className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                            {preferences.autoDispatchAuthorized
                              ? 'الإرسال التلقائي بدون تدخل يدوي مُفعّل'
                              : 'تفعيل الإرسال التلقائي للشخص المعني والإدارة'}
                          </h3>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                            {preferences.autoDispatchAuthorized
                              ? 'يقوم النظام تلقائياً بإرسال التقارير الشهرية وتنبيهات العلاوة والترفيع عند استحقاقها دون تكرار في الإرسال.'
                              : 'اسمح للنظام بإرسال التقارير الشهرية وتنبيهات العلاوة والترفيع القادمة تلقائياً إلى الموظف المعني والمسؤول فور حلول موعدها.'}
                          </p>
                        </div>
                      </div>

                      {preferences.autoDispatchAuthorized ? (
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {onTriggerAutoDispatchNow && (
                            <button
                              type="button"
                              onClick={onTriggerAutoDispatchNow}
                              disabled={isAutoDispatching}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                            >
                              {isAutoDispatching ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>جاري الفحص والإرسال...</span>
                                </>
                              ) : (
                                <>
                                  <Send className="w-3.5 h-3.5" />
                                  <span>تشغيل الفحص والإرسال الآن</span>
                                </>
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={handleDisableAutomation}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                            <span>إيقاف مؤقت</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setIsConfirmingAutomation(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>تفعيل الإرسال التلقائي الآن</span>
                        </button>
                      )}
                    </div>

                    {/* Granular Automation Rules */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-black/10 dark:border-white/10 text-[11px]">
                      <label className="flex items-center gap-2 text-slate-800 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={preferences.autoSendMonthlyReport}
                          onChange={(e) =>
                            onUpdatePreferences({
                              ...preferences,
                              autoSendMonthlyReport: e.target.checked,
                            })
                          }
                          className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                        />
                        <span>إرسال التقرير الشهري تلقائياً (يوم {preferences.monthlySendDay})</span>
                      </label>

                      <label className="flex items-center gap-2 text-slate-800 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={preferences.autoSendCareerAlerts}
                          onChange={(e) =>
                            onUpdatePreferences({
                              ...preferences,
                              autoSendCareerAlerts: e.target.checked,
                            })
                          }
                          className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                        />
                        <span>إرسال تنبيه العلاوة والترفيع تلقائياً عند اقترابه</span>
                      </label>

                      <label className="flex items-center gap-2 text-slate-800 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={preferences.autoSendToEmployees}
                          onChange={(e) =>
                            onUpdatePreferences({
                              ...preferences,
                              autoSendToEmployees: e.target.checked,
                            })
                          }
                          className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                        />
                        <span>
                          إرسال مباشر للشخص المعني ({contactStats.emailCount} بريد / {contactStats.waCount} واتساب)
                        </span>
                      </label>

                      <label className="flex items-center gap-2 text-slate-800 dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={preferences.autoSendToAdmin}
                          onChange={(e) =>
                            onUpdatePreferences({
                              ...preferences,
                              autoSendToAdmin: e.target.checked,
                            })
                          }
                          className="w-3.5 h-3.5 accent-emerald-600 rounded cursor-pointer"
                        />
                        <span>إرسال نسخة مجمعة للإدارة / المحاسب</span>
                      </label>
                    </div>
                  </div>

                  {/* Google Account Connection Status */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                          حساب Google للإرسال التلقائي (Gmail)
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {user && token
                            ? `متصل بالحساب: ${user.email}`
                            : 'اربط حسابك في Google لإرسال التقارير PDF وتنبيهات الموظفين عبر Gmail.'}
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
                          البريد الإلكتروني للإدارة / مسؤول الرواتب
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
                        يوم الإرسال الشهري التلقائي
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
                        نافذة الإشعار المسبق الافتراضية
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

                  {/* PDF Toggle */}
                  <div className="space-y-2 pt-1">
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
                      <span>إرفاق ملف كشف الرواتب أو القسيمة بصيغة PDF داخل البريد الإلكتروني</span>
                    </label>
                  </div>

                  {/* Live Report Preview */}
                  <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>نطاق التقرير لشهر {monthLabel}</span>
                      </span>
                      <span className="text-[11px] font-bold text-red-700 dark:text-red-400 tabular-nums">
                        {alertItems.length} تنبيه استحقاق مسبق
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                      {summary.totalEmployees} موظف • {contactStats.emailCount} موظف لديه بريد مسجل • الصافي:{' '}
                      <strong dir="ltr">{formatIQD(summary.totalNetSalaries)}</strong>
                      {preferences.lastSentMonth === selectedMonth && (
                        <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                          {' '}
                          • (تم إرسال ملخص هذا الشهر)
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
                      <span>إرسال الملخص اليدوي عبر Gmail</span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}

          {/* TAB 2: WHATSAPP & WEBHOOK AUTOMATION */}
          {activeTab === 'whatsapp' && (
            <div className="space-y-4">
              {/* Automated Webhook Bridge */}
              <div className="bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Webhook className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                      الربط الآلي لإرسال الواتساب تلقائياً بدون تدخل (Webhook)
                    </h3>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                      أدخل رابط Webhook (مثل n8n أو Make أو Google Apps Script) المتصل بحساب الواتساب لديك؛ وسيقوم التطبيق بإرسال التقارير الشهرية وتنبيهات العلاوة والترفيع لكل شخص معني تلقائياً في الخلفية.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="delivery-webhook-url"
                      className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1"
                    >
                      رابط Webhook للتنفيذ التلقائي
                    </label>
                    <input
                      id="delivery-webhook-url"
                      type="url"
                      dir="ltr"
                      placeholder="https://hook.eu1.make.com/..."
                      value={preferences.webhookUrl}
                      onChange={(e) => {
                        const val = e.target.value;
                        onUpdatePreferences({
                          ...preferences,
                          webhookUrl: val,
                          webhookEnabled: isValidWebhookUrl(val)
                            ? true
                            : preferences.webhookEnabled && Boolean(val.trim()),
                        });
                      }}
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono text-left focus:outline-hidden focus:border-emerald-600"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleTestWebhook}
                    disabled={isTestingWebhook || !isWebhookValid}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {isTestingWebhook ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>جاري الاختبار...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>اختبار إرسال Webhook</span>
                      </>
                    )}
                  </button>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={preferences.webhookEnabled}
                    onChange={(e) =>
                      onUpdatePreferences({
                        ...preferences,
                        webhookEnabled: e.target.checked,
                      })
                    }
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                  <span>تفعيل الإرسال التلقائي عبر Webhook عند حلول التقارير أو التنبيهات</span>
                </label>

                {/* Private Server Firebase ID Token Option */}
                <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(preferences.webhookSendFirebaseToken)}
                      onChange={(e) =>
                        onUpdatePreferences({
                          ...preferences,
                          webhookSendFirebaseToken: e.target.checked,
                        })
                      }
                      className="w-4 h-4 mt-0.5 accent-emerald-600 rounded cursor-pointer shrink-0"
                    />
                    <span className="leading-relaxed">
                      <strong>إرفاق Firebase ID Token تلقائياً</strong> للخادم الخاص (يُرسل في ترويسة{' '}
                      <code dir="ltr" className="text-[11px] font-mono bg-slate-200/70 dark:bg-slate-700 px-1 py-0.5 rounded">
                        Authorization: Bearer
                      </code>{' '}
                      عبر HTTPS أو localhost فقط)
                    </span>
                  </label>

                  {preferences.webhookSendFirebaseToken && (
                    <div className="mr-6 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 p-2.5 text-[11px]">
                      {user ? (
                        <>
                          <span className="text-emerald-800 dark:text-emerald-300 font-semibold">
                            سيتم تجديد الرمز وإرفاقه تلقائياً مع كل طلب لخادمك.
                          </span>
                          <button
                            type="button"
                            disabled={isCopyingIdToken}
                            onClick={async () => {
                              setErrorMessage(null);
                              setIsCopyingIdToken(true);
                              try {
                                const freshToken = await getFirebaseIdToken(true);
                                if (!freshToken) {
                                  setErrorMessage('تعذر استخراج Firebase ID Token. يرجى إعادة تسجيل الدخول.');
                                  return;
                                }
                                await navigator.clipboard.writeText(freshToken);
                                setCopiedIdToken(true);
                                setTimeout(() => setCopiedIdToken(false), 2500);
                              } catch {
                                setErrorMessage('تعذر النسخ إلى الحافظة. تأكد من منح صلاحية النسخ للمتصفح.');
                              } finally {
                                setIsCopyingIdToken(false);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                          >
                            {copiedIdToken ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                <span>تم نسخ الرمز المؤقت</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>{isCopyingIdToken ? 'جاري التوليد...' : 'نسخ رمز مؤقت للاختبار'}</span>
                              </>
                            )}
                          </button>
                        </>
                      ) : (
                        <span className="text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>يجب ربط حساب Google أولاً ليتمكن التطبيق من توليد وإرفاق رمز التحقق.</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Per-Employee Concerned WhatsApp Cards */}
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>إرسال مباشر للشخص المعني عبر واتساب ({employeesWithWhatsApp.length} موظف)</span>
                  </h3>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    أرقام الموظفين المسجلة في بطاقة الموظف
                  </span>
                </div>

                {employeesWithWhatsApp.length === 0 ? (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 rounded-lg p-3">
                    لم يتم تسجيل أرقام واتساب للموظفين بعد. افتح تعديل أي موظف في الجدول وأضف بريده الإلكتروني ورقم الواتساب ليتم إرسال تقاريره وتنبيهاته إليه مباشرة.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {employeesWithWhatsApp.map((b) => {
                      const emp = b.employee;
                      const phone = normalizeWhatsAppNumber(emp.whatsappNumber || '');
                      const alertItem = alertMapByEmpId.get(b.id);
                      const monthlyLink = buildWhatsAppDeepLink(
                        phone,
                        buildEmployeeMonthlyWhatsAppMessage(b, monthLabel)
                      );
                      const alertLink = alertItem
                        ? buildWhatsAppDeepLink(phone, buildEmployeeCareerWhatsAppMessage(alertItem))
                        : '';

                      return (
                        <div
                          key={b.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                              {emp.name}
                            </div>
                            <div className="text-[10px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-2 mt-0.5">
                              <span dir="ltr">{formatWhatsAppDisplay(phone)}</span>
                              {alertItem ? (
                                <span className="text-red-700 dark:text-red-400 font-bold">
                                  • علاوة: {formatISODateDDMMYYYY(b.careerProgression.nextIncrement.dueDate)}
                                </span>
                              ) : (
                                <span>• صافي: {formatIQD(b.netSalary)}</span>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {alertLink && (
                              <a
                                href={alertLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() =>
                                  handleWhatsAppOpened(
                                    emp.name,
                                    phone,
                                    'career_employee_alert',
                                    `إرسال تنبيه الاستحقاق القادم للموظف عبر واتساب`
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-600 hover:bg-red-700 text-white text-[11px] font-bold whitespace-nowrap"
                              >
                                <BellRing className="w-3 h-3" />
                                <span>تنبيه الاستحقاق</span>
                              </a>
                            )}
                            <a
                              href={monthlyLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={() =>
                                handleWhatsAppOpened(
                                  emp.name,
                                  phone,
                                  'monthly_employee_payslip',
                                  `إرسال قسيمة شهر ${monthLabel} للموظف عبر واتساب`
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-green-600 hover:bg-green-700 text-white text-[11px] font-bold whitespace-nowrap"
                            >
                              <MessageCircle className="w-3 h-3" />
                              <span>قسيمة الراتب</span>
                            </a>
                            {onEditEmployee && (
                              <button
                                type="button"
                                onClick={() => onEditEmployee(emp)}
                                className="px-2 py-1 rounded-md text-[11px] text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                تعديل
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Admin Personal WhatsApp */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="whatsapp-phone-input"
                    className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1"
                  >
                    رقم واتساب الإدارة / المسؤول (07... أو +964)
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
                    <span>تضمين تنبيهات الاستحقاق المسبقة في ملخص الإدارة</span>
                  </label>
                </div>
              </div>

              {/* Message Preview */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    معاينة رسالة ملخص الإدارة الجاهزة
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
                <pre className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-[11px] text-slate-700 dark:text-slate-200 whitespace-pre-wrap font-sans leading-relaxed max-h-36 overflow-y-auto">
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
                    onClick={() => handleWhatsAppOpened()}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-lg shadow-sm transition-all active:scale-95"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>إرسال ملخص الإدارة عبر واتساب</span>
                    <ExternalLink className="w-3 h-3 opacity-80" />
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-bold rounded-lg cursor-not-allowed"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>أدخل رقم واتساب الإدارة للتفعيل</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: AUTOMATED DISPATCH AUDIT LOG */}
          {activeTab === 'logs' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                    سجل عمليات الإرسال التلقائي واليدوي
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    يحتفظ النظام بسجل آخر 40 عملية إرسال لمنع التكرار وتوثيق وصول التقارير والتنبيهات.
                  </p>
                </div>
                {preferences.dispatchLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({
                        ...preferences,
                        dispatchLogs: [],
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>مسح السجل</span>
                  </button>
                )}
              </div>

              {preferences.dispatchLogs.length === 0 ? (
                <div className="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  لا توجد عمليات إرسال مسجلة حتى الآن.
                </div>
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {preferences.dispatchLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                              log.status === 'sent'
                                ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                                : 'bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-300'
                            }`}
                          >
                            {log.status === 'sent' ? 'تم الإرسال' : 'تعذر الإرسال'}
                          </span>
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200">
                            {CHANNEL_LABELS[log.channel]}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-slate-100">
                            {KIND_LABELS[log.kind]} — {log.recipientName}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          {log.summary}
                        </p>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono" dir="ltr">
                          {log.recipientTarget}
                        </div>
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                        {new Date(log.timestamp).toLocaleString('ar-IQ')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
