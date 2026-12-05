import React from 'react';
import { User } from 'firebase/auth';
import { DeliveryPreferences } from '../types/delivery';
import { formatArabicMonthsLabel } from '../utils/salary';
import {
  Download,
  FileSpreadsheet,
  History,
  Mail,
  MessageCircle,
  Printer,
  SlidersHorizontal,
  Zap,
} from 'lucide-react';

interface ReportsWorkspaceProps {
  user: User | null;
  token: string | null;
  monthLabel: string;
  totalEmployees: number;
  careerAlertCount: number;
  deliveryPrefs: DeliveryPreferences;
  isDeliveryConfigured: boolean;
  customAlertEmployeeCount: number;
  concernedEmailCount: number;
  concernedWhatsAppCount: number;
  onOpenExportModal: () => void;
  onOpenDeliveryEmail: () => void;
  onOpenDeliveryWhatsApp: () => void;
  onOpenDeliveryLogs: () => void;
  onExportCSV: () => void;
  onPrintAll: () => void;
  onOpenAppSettings: () => void;
}

export const ReportsWorkspace: React.FC<ReportsWorkspaceProps> = ({
  user,
  token,
  monthLabel,
  totalEmployees,
  careerAlertCount,
  deliveryPrefs,
  isDeliveryConfigured,
  customAlertEmployeeCount,
  concernedEmailCount,
  concernedWhatsAppCount,
  onOpenExportModal,
  onOpenDeliveryEmail,
  onOpenDeliveryWhatsApp,
  onOpenDeliveryLogs,
  onExportCSV,
  onPrintAll,
  onOpenAppSettings,
}) => {
  const cards = [
    {
      title: 'تصدير ومزامنة Google Sheets',
      description:
        'إنشاء جدول بيانات منسق بالكامل بالعربية مع تجميد الأعمدة وحساب المجاميع الكلية مباشرة في حسابك.',
      meta: user && token ? `متصل: ${user.email}` : 'يتطلب تسجيل الدخول بحساب Google',
      icon: <FileSpreadsheet className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />,
      ctaLabel: 'فتح تصدير Google Sheets',
      onClick: onOpenExportModal,
      primary: true,
    },
    {
      title: 'الإرسال التلقائي بالبريد الإلكتروني (PDF)',
      description:
        'توليد ملفات PDF وإرسال التقارير الشهرية وتنبيهات العلاوة والترفيع تلقائياً للشخص المعني والإدارة عبر Gmail.',
      meta: deliveryPrefs.autoDispatchAuthorized
        ? `مفعّل تلقائياً • ${concernedEmailCount} موظف مسجل • يوم ${deliveryPrefs.monthlySendDay}`
        : isDeliveryConfigured && deliveryPrefs.recipientEmail
        ? `المستلم: ${deliveryPrefs.recipientEmail} · يوم ${deliveryPrefs.monthlySendDay}`
        : `لشهر ${monthLabel} · ${concernedEmailCount} موظف ببريد مسجل`,
      icon: <Mail className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />,
      ctaLabel: deliveryPrefs.autoDispatchAuthorized
        ? 'إدارة الإرسال التلقائي'
        : 'تفعيل وإعداد البريد التلقائي',
      onClick: onOpenDeliveryEmail,
    },
    {
      title: 'الواتساب والربط الآلي (Webhook)',
      description:
        'ربط أرقام الموظفين وإرسال تقاريرهم وتنبيهات الاستحقاق عبر واتساب مباشرة أو تلقائياً من خلال Webhook.',
      meta: deliveryPrefs.webhookEnabled && deliveryPrefs.webhookUrl
        ? `Webhook آلي مفعّل • ${concernedWhatsAppCount} موظف بواتساب`
        : `${concernedWhatsAppCount} موظف بواتساب مسجل • ${
            deliveryPrefs.whatsappNumber ? `الإدارة: ${deliveryPrefs.whatsappNumber}` : 'جاهز للربط'
          }`,
      icon: <MessageCircle className="w-5 h-5 text-green-700 dark:text-green-400" />,
      ctaLabel: 'إعداد الواتساب والربط الآلي',
      onClick: onOpenDeliveryWhatsApp,
    },
    {
      title: 'سجل الإرسال التلقائي والتدقيق',
      description:
        'استعراض كافة التقارير الشهرية وتنبيهات العلاوة والترفيع المرسلة تلقائياً للشخص المعني لمنع التكرار.',
      meta: `${deliveryPrefs.dispatchLogs.length} عملية مسجلة • ${
        deliveryPrefs.autoDispatchAuthorized ? 'التشغيل الآلي نشط' : 'بانتظار التفويض'
      }`,
      icon: <History className="w-5 h-5 text-indigo-700 dark:text-indigo-400" />,
      ctaLabel: 'عرض سجل الإرسال',
      onClick: onOpenDeliveryLogs,
    },
    {
      title: 'تنزيل جدول Excel / CSV محلي',
      description:
        'تحميل ملف جدول بيانات متوافق مع Microsoft Excel بالترميز العربي الكامل (UTF-8 BOM) شاملاً كافة الحقول.',
      meta: `${totalEmployees} سجل موظف · جاهز للفتح في Excel`,
      icon: <Download className="w-5 h-5 text-slate-700 dark:text-slate-300" />,
      ctaLabel: 'تحميل ملف CSV / Excel',
      onClick: onExportCSV,
    },
    {
      title: 'طباعة الكشف الرسمي الكامل',
      description:
        'طباعة كشف الرواتب الشهري بالكامل بصيغة A4 رسمية مع ترويسة الدائرة وحقول التواقيع والمصادقة.',
      meta: `كشف شهر ${monthLabel}`,
      icon: <Printer className="w-5 h-5 text-slate-700 dark:text-slate-300" />,
      ctaLabel: 'طباعة كشف الرواتب',
      onClick: onPrintAll,
    },
    {
      title: 'تخصيص مدة التنبيه المسبق',
      description:
        'تحديد نافذة التنبيه الافتراضية قبل موعد العلاوة والترفيع أو تخصيص مدة مستقلة لكل موظف على حدة.',
      meta: `الافتراضي: ${formatArabicMonthsLabel(deliveryPrefs.advanceAlertMonths)} · ${customAlertEmployeeCount} مخصص · ${careerAlertCount} تنبيه نشط`,
      icon: <SlidersHorizontal className="w-5 h-5 text-amber-700 dark:text-amber-400" />,
      ctaLabel: 'إدارة مدد التنبيه',
      onClick: onOpenAppSettings,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
            مركز التقارير والتصدير والإرسال التلقائي
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            إدارة موحدة للإرسال الآلي للشخص المعني والإدارة عبر البريد الإلكتروني والواتساب لكشف شهر {monthLabel}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border ${
              deliveryPrefs.autoDispatchAuthorized
                ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>
              {deliveryPrefs.autoDispatchAuthorized
                ? 'الإرسال التلقائي مُفعّل'
                : 'الإرسال التلقائي غير مُفعّل'}
            </span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {cards.map((card) => (
          <div
            key={card.title}
            className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-4"
          >
            <div className="space-y-2.5">
              <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                {card.icon}
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {card.title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {card.description}
                </p>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-100 dark:border-slate-800 tabular-nums">
                {card.meta}
              </div>
            </div>

            <button
              type="button"
              onClick={card.onClick}
              className={`w-full px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                card.primary
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              {card.ctaLabel}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
