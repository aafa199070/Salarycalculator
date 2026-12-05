import {
  AdvanceAlertItem,
  AutoDispatchLogEntry,
  DEFAULT_DELIVERY_PREFERENCES,
  DeliveryPreferences,
} from '../types/delivery';
import {
  CareerMilestoneStatus,
  PayrollSummary,
  SalaryBreakdown,
} from '../types/salary';
import { formatIQD, formatISODateDDMMYYYY, getTodayISODate } from './salary';

export const DELIVERY_PREFS_STORAGE_KEY = 'iraqi_payroll_delivery_prefs_v1';

export function loadDeliveryPreferences(): DeliveryPreferences {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_DELIVERY_PREFERENCES };
  }
  try {
    const raw = localStorage.getItem(DELIVERY_PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_DELIVERY_PREFERENCES };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_DELIVERY_PREFERENCES,
      ...parsed,
      monthlySendDay: Math.max(1, Math.min(28, Number(parsed.monthlySendDay) || 25)),
      advanceAlertMonths: Math.max(1, Math.min(6, Number(parsed.advanceAlertMonths) || 3)),
      sentCareerAlertKeys:
        parsed.sentCareerAlertKeys && typeof parsed.sentCareerAlertKeys === 'object'
          ? parsed.sentCareerAlertKeys
          : {},
      sentEmployeeMonthlyKeys:
        parsed.sentEmployeeMonthlyKeys && typeof parsed.sentEmployeeMonthlyKeys === 'object'
          ? parsed.sentEmployeeMonthlyKeys
          : {},
      dispatchLogs: Array.isArray(parsed.dispatchLogs) ? parsed.dispatchLogs.slice(0, 40) : [],
    };
  } catch {
    return { ...DEFAULT_DELIVERY_PREFERENCES };
  }
}

export function saveDeliveryPreferences(prefs: DeliveryPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(DELIVERY_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function appendDispatchLog(
  logs: AutoDispatchLogEntry[],
  entry: Omit<AutoDispatchLogEntry, 'id' | 'timestamp'>
): AutoDispatchLogEntry[] {
  const next: AutoDispatchLogEntry = {
    ...entry,
    id: `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  return [next, ...(logs || [])].slice(0, 40);
}

export function isMilestoneWithinAdvanceWindow(
  milestone: CareerMilestoneStatus,
  advanceMonths: number
): boolean {
  if (!milestone.dueDate) return false;
  if (milestone.isDueOrOverdue) return true;
  if (milestone.monthsRemaining === null) return false;
  const days = milestone.daysRemaining ?? 0;
  return (
    milestone.monthsRemaining < advanceMonths ||
    (milestone.monthsRemaining === advanceMonths && days === 0)
  );
}

export function filterAdvanceCareerAlerts(
  breakdowns: SalaryBreakdown[],
  advanceMonths: number
): AdvanceAlertItem[] {
  const defaultThreshold = Math.max(1, Math.min(12, advanceMonths || 3));
  const items: AdvanceAlertItem[] = [];

  for (const b of breakdowns) {
    const empThreshold = Math.max(
      1,
      Math.min(12, b.employee.customAlertMonths ?? defaultThreshold)
    );
    const incrementSoon = isMilestoneWithinAdvanceWindow(
      b.careerProgression.nextIncrement,
      empThreshold
    );
    const promotionSoon = isMilestoneWithinAdvanceWindow(
      b.careerProgression.nextPromotion,
      empThreshold
    );
    if (incrementSoon || promotionSoon) {
      items.push({
        breakdown: b,
        incrementSoon,
        promotionSoon,
      });
    }
  }

  return items;
}

export function isMonthlyScheduleDayReached(
  monthlySendDay: number,
  selectedMonth: string,
  referenceIsoDate: string = getTodayISODate()
): boolean {
  const currentMonth = referenceIsoDate.slice(0, 7);
  const currentDay = Number(referenceIsoDate.slice(8, 10)) || 1;

  if (selectedMonth < currentMonth) {
    return true;
  }
  if (selectedMonth === currentMonth && currentDay >= monthlySendDay) {
    return true;
  }
  return false;
}

export function isMonthlyAutoSummaryDue(
  prefs: DeliveryPreferences,
  selectedMonth: string,
  referenceIsoDate: string = getTodayISODate()
): boolean {
  if (!prefs.emailEnabled || !prefs.monthlyAutoPromptEnabled) return false;
  if (!isValidEmailAddress(prefs.recipientEmail)) return false;
  if (prefs.lastSentMonth === selectedMonth) return false;

  return isMonthlyScheduleDayReached(prefs.monthlySendDay, selectedMonth, referenceIsoDate);
}

export function isValidEmailAddress(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function isValidWebhookUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildEmployeeCareerAlertKey(
  employeeId: string,
  milestoneType: 'increment' | 'promotion' | 'both',
  incDueDate: string | null,
  promoDueDate: string | null
): string {
  return `${employeeId}:${milestoneType}:${incDueDate || 'none'}:${promoDueDate || 'none'}`;
}

export function buildEmployeeMonthlyKey(employeeId: string, selectedMonth: string): string {
  return `${employeeId}:${selectedMonth}`;
}

export interface PendingAutoDispatchPlan {
  isMonthlyDayReached: boolean;
  adminMonthlyEmailDue: boolean;
  adminMonthlyWebhookDue: boolean;
  employeeMonthlyEmailsDue: SalaryBreakdown[];
  employeeMonthlyWebhooksDue: SalaryBreakdown[];
  adminCareerAlertsDue: AdvanceAlertItem[];
  employeeCareerAlertEmailsDue: AdvanceAlertItem[];
  employeeCareerAlertWebhooksDue: AdvanceAlertItem[];
  employeeCareerAlertsDue: AdvanceAlertItem[];
  totalPendingEmailCount: number;
  totalPendingWebhookCount: number;
}

export function evaluatePendingAutoDispatches(params: {
  prefs: DeliveryPreferences;
  breakdowns: SalaryBreakdown[];
  selectedMonth: string;
  referenceIsoDate?: string;
}): PendingAutoDispatchPlan {
  const { prefs, breakdowns, selectedMonth, referenceIsoDate = getTodayISODate() } = params;
  const monthlyDayReached = isMonthlyScheduleDayReached(
    prefs.monthlySendDay,
    selectedMonth,
    referenceIsoDate
  );

  const alertItems = filterAdvanceCareerAlerts(breakdowns, prefs.advanceAlertMonths);
  const sentCareerKeys = prefs.sentCareerAlertKeys || {};
  const sentMonthlyKeys = prefs.sentEmployeeMonthlyKeys || {};
  const hasWebhook = prefs.webhookEnabled && isValidWebhookUrl(prefs.webhookUrl);

  const adminMonthlyEmailDue =
    prefs.autoSendMonthlyReport &&
    prefs.autoSendToAdmin &&
    prefs.emailEnabled &&
    isValidEmailAddress(prefs.recipientEmail) &&
    monthlyDayReached &&
    prefs.lastSentMonth !== selectedMonth;

  const adminMonthlyWebhookDue =
    prefs.autoSendMonthlyReport &&
    prefs.autoSendToAdmin &&
    hasWebhook &&
    monthlyDayReached &&
    prefs.sentWebhookMonthlyMonth !== selectedMonth;

  const employeeMonthlyEmailsDue =
    prefs.autoSendMonthlyReport && prefs.autoSendToEmployees && monthlyDayReached
      ? breakdowns.filter((b) => {
          if (b.employee.autoNotifyEnabled === false) return false;
          if (!isValidEmailAddress(b.employee.email || '')) return false;
          const key = buildEmployeeMonthlyKey(b.id, selectedMonth);
          return !sentMonthlyKeys[key] && !sentMonthlyKeys[`email:${key}`];
        })
      : [];

  const employeeMonthlyWebhooksDue =
    prefs.autoSendMonthlyReport && prefs.autoSendToEmployees && hasWebhook && monthlyDayReached
      ? breakdowns.filter((b) => {
          if (b.employee.autoNotifyEnabled === false) return false;
          if (!normalizeWhatsAppNumber(b.employee.whatsappNumber || '')) return false;
          const key = buildEmployeeMonthlyKey(b.id, selectedMonth);
          return !sentMonthlyKeys[`wh:${key}`];
        })
      : [];

  const adminCareerAlertsDue =
    prefs.autoSendCareerAlerts && prefs.autoSendToAdmin
      ? alertItems.filter((item) => {
          const cp = item.breakdown.careerProgression;
          const kind =
            item.incrementSoon && item.promotionSoon
              ? 'both'
              : item.incrementSoon
              ? 'increment'
              : 'promotion';
          const adminKey = `admin:${buildEmployeeCareerAlertKey(
            item.breakdown.id,
            kind,
            item.incrementSoon ? cp.nextIncrement.dueDate : null,
            item.promotionSoon ? cp.nextPromotion.dueDate : null
          )}`;
          return !sentCareerKeys[adminKey];
        })
      : [];

  const getEmpCareerKey = (item: AdvanceAlertItem) => {
    const cp = item.breakdown.careerProgression;
    const kind =
      item.incrementSoon && item.promotionSoon
        ? 'both'
        : item.incrementSoon
        ? 'increment'
        : 'promotion';
    return `emp:${buildEmployeeCareerAlertKey(
      item.breakdown.id,
      kind,
      item.incrementSoon ? cp.nextIncrement.dueDate : null,
      item.promotionSoon ? cp.nextPromotion.dueDate : null
    )}`;
  };

  const employeeCareerAlertEmailsDue =
    prefs.autoSendCareerAlerts && prefs.autoSendToEmployees
      ? alertItems.filter((item) => {
          const emp = item.breakdown.employee;
          if (emp.autoNotifyEnabled === false) return false;
          if (!isValidEmailAddress(emp.email || '')) return false;
          const empKey = getEmpCareerKey(item);
          return !sentCareerKeys[empKey] && !sentCareerKeys[`email:${empKey}`];
        })
      : [];

  const employeeCareerAlertWebhooksDue =
    prefs.autoSendCareerAlerts && prefs.autoSendToEmployees && hasWebhook
      ? alertItems.filter((item) => {
          const emp = item.breakdown.employee;
          if (emp.autoNotifyEnabled === false) return false;
          if (!normalizeWhatsAppNumber(emp.whatsappNumber || '')) return false;
          const empKey = getEmpCareerKey(item);
          return !sentCareerKeys[empKey] && !sentCareerKeys[`wh:${empKey}`];
        })
      : [];

  const combinedIds = new Set<string>();
  const employeeCareerAlertsDue: AdvanceAlertItem[] = [];
  for (const item of [...employeeCareerAlertEmailsDue, ...employeeCareerAlertWebhooksDue]) {
    if (!combinedIds.has(item.breakdown.id)) {
      combinedIds.add(item.breakdown.id);
      employeeCareerAlertsDue.push(item);
    }
  }

  const totalPendingEmailCount =
    (adminMonthlyEmailDue ? 1 : 0) +
    employeeMonthlyEmailsDue.length +
    (adminCareerAlertsDue.length > 0 && prefs.emailEnabled && isValidEmailAddress(prefs.recipientEmail)
      ? 1
      : 0) +
    employeeCareerAlertEmailsDue.length;

  const totalPendingWebhookCount =
    (adminMonthlyWebhookDue ? 1 : 0) +
    employeeMonthlyWebhooksDue.length +
    employeeCareerAlertWebhooksDue.length;

  return {
    isMonthlyDayReached: monthlyDayReached,
    adminMonthlyEmailDue,
    adminMonthlyWebhookDue,
    employeeMonthlyEmailsDue,
    employeeMonthlyWebhooksDue,
    adminCareerAlertsDue,
    employeeCareerAlertEmailsDue,
    employeeCareerAlertWebhooksDue,
    employeeCareerAlertsDue,
    totalPendingEmailCount,
    totalPendingWebhookCount,
  };
}

/**
 * تطبيع رقم الواتساب (دعم الأرقام العراقية 07xxxxxxxxx و +964 والرموز الدولية)
 * يرجع صيغة دولية رقمية فقط مناسبة لروابط wa.me مثل 9647701234567
 */
export function normalizeWhatsAppNumber(raw: string): string {
  const cleaned = raw.replace(/[^\d+]/g, '').trim();
  if (!cleaned) return '';

  let digits = cleaned.startsWith('+') ? cleaned.slice(1) : cleaned;
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  // صيغة عراقية محلية تبدأ بـ 07 (11 رقماً) -> 9647xxxxxxxxx
  if (digits.startsWith('07') && digits.length === 11) {
    digits = `964${digits.slice(1)}`;
  } else if (digits.startsWith('7') && digits.length === 10) {
    digits = `964${digits}`;
  }

  if (digits.length < 10 || digits.length > 15) {
    return '';
  }

  return digits;
}

export function formatWhatsAppDisplay(normalized: string): string {
  if (!normalized) return '';
  if (normalized.startsWith('964') && normalized.length === 13) {
    return `+964 ${normalized.slice(3, 6)} ${normalized.slice(6, 9)} ${normalized.slice(9)}`;
  }
  return `+${normalized}`;
}

export function buildWhatsAppPayrollMessage(
  summary: PayrollSummary,
  breakdowns: SalaryBreakdown[],
  monthLabel: string,
  alertItems: AdvanceAlertItem[],
  includeAlerts: boolean
): string {
  const lines: string[] = [
    `*ملخص كشف الرواتب الشهري (${monthLabel})*`,
    `• عدد الموظفين: ${summary.totalEmployees} موظف`,
    `• الراتب الاسمي الإجمالي: ${formatIQD(summary.totalBaseSalaries)}`,
    `• مجموع المخصصات: ${formatIQD(summary.totalAllowances)}`,
    `• إجمالي الراتب الكلي: ${formatIQD(summary.totalGrossSalaries)}`,
    `• إجمالي الاستقطاعات: ${formatIQD(summary.totalDeductions)}`,
    `• *صافي الرواتب المستحقة للصرف: ${formatIQD(summary.totalNetSalaries)}*`,
  ];

  if (includeAlerts && alertItems.length > 0) {
    lines.push('');
    lines.push(`*تنبيه مسبق للاستحقاقات الوظيفية (${alertItems.length}):*`);
    for (const item of alertItems.slice(0, 8)) {
      const { employee, careerProgression } = item.breakdown;
      const parts: string[] = [];
      if (item.incrementSoon) {
        parts.push(
          `علاوة (${formatISODateDDMMYYYY(careerProgression.nextIncrement.dueDate)} - ${careerProgression.nextIncrement.statusLabel})`
        );
      }
      if (item.promotionSoon) {
        parts.push(
          `ترفيع (${formatISODateDDMMYYYY(careerProgression.nextPromotion.dueDate)} - ${careerProgression.nextPromotion.statusLabel})`
        );
      }
      lines.push(`- ${employee.name}: ${parts.join(' | ')}`);
    }
    if (alertItems.length > 8) {
      lines.push(`... و ${alertItems.length - 8} موظفين آخرين في ملف PDF المرفق.`);
    }
  } else if (includeAlerts) {
    lines.push('');
    lines.push('لا توجد استحقاقات علاوة أو ترفيع قريبة ضمن نافذة التنبيه الحالية.');
  }

  if (breakdowns.length > 0) {
    lines.push('');
    lines.push('تم تجهيز التقرير المفصل بصيغة PDF عبر نظام كشف الرواتب العراقي.');
  }

  return lines.join('\n');
}

export function buildEmployeeCareerWhatsAppMessage(item: AdvanceAlertItem): string {
  const { breakdown, incrementSoon, promotionSoon } = item;
  const emp = breakdown.employee;
  const cp = breakdown.careerProgression;

  const lines: string[] = [
    `السلام عليكم *${emp.name}*،`,
    `إشعار بموعد الاستحقاق الوظيفي القادم (الدرجة ${breakdown.effectiveGrade} / المرحلة ${breakdown.effectiveStage}):`,
  ];

  if (incrementSoon && cp.nextIncrement.dueDate) {
    lines.push(
      `• *العلاوة السنوية القادمة:* ${formatISODateDDMMYYYY(cp.nextIncrement.dueDate)} (${cp.nextIncrement.statusLabel})`
    );
  }
  if (promotionSoon && cp.nextPromotion.dueDate) {
    lines.push(
      `• *الترفيع الوظيفي القادم:* ${formatISODateDDMMYYYY(cp.nextPromotion.dueDate)} (${cp.nextPromotion.statusLabel})`
    );
  }
  if (cp.totalThanksCreditMonths > 0) {
    lines.push(`• قِدَم كتب الشكر المحتسب: ${cp.totalThanksCreditMonths} شهر`);
  }
  if (cp.addedService.hasAddedService) {
    lines.push(`• ${cp.addedService.serviceType}: ${cp.addedService.formattedDuration}`);
  }
  lines.push('');
  lines.push('مع تحيات شعبة الرواتب والموارد البشرية.');
  return lines.join('\n');
}

export function buildEmployeeMonthlyWhatsAppMessage(
  breakdown: SalaryBreakdown,
  monthLabel: string
): string {
  const emp = breakdown.employee;
  return [
    `السلام عليكم *${emp.name}*،`,
    `*قسيمة راتب شهر ${monthLabel}*`,
    `• الدرجة / المرحلة: ${emp.employmentType === 'government' ? `د ${breakdown.effectiveGrade} / م ${breakdown.effectiveStage}` : 'قطاع خاص'}`,
    `• الراتب الاسمي: ${formatIQD(breakdown.effectiveBaseSalary)}`,
    `• إجمالي المخصصات: +${formatIQD(breakdown.totalAllowances)}`,
    `• إجمالي الاستقطاعات: -${formatIQD(breakdown.totalDeductions)}`,
    `• *صافي الراتب المستحق: ${formatIQD(breakdown.netSalary)}*`,
    `(${breakdown.netSalaryWords})`,
  ].join('\n');
}

export function buildWhatsAppDeepLink(normalizedPhone: string, message: string): string {
  if (!normalizedPhone) return '';
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
