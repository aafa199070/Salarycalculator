import {
  AdvanceAlertItem,
  DEFAULT_DELIVERY_PREFERENCES,
  DeliveryPreferences,
} from '../types/delivery';
import {
  CareerMilestoneStatus,
  PayrollSummary,
  SalaryBreakdown,
} from '../types/salary';
import { formatIQD, getTodayISODate } from './salary';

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

export function isMonthlyAutoSummaryDue(
  prefs: DeliveryPreferences,
  selectedMonth: string,
  referenceIsoDate: string = getTodayISODate()
): boolean {
  if (!prefs.emailEnabled || !prefs.monthlyAutoPromptEnabled) return false;
  if (!isValidEmailAddress(prefs.recipientEmail)) return false;
  if (prefs.lastSentMonth === selectedMonth) return false;

  const currentMonth = referenceIsoDate.slice(0, 7);
  const currentDay = Number(referenceIsoDate.slice(8, 10)) || 1;

  if (selectedMonth < currentMonth) {
    return true;
  }
  if (selectedMonth === currentMonth && currentDay >= prefs.monthlySendDay) {
    return true;
  }
  return false;
}

export function isValidEmailAddress(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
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
          `علاوة (${careerProgression.nextIncrement.dueDate || '—'} - ${careerProgression.nextIncrement.statusLabel})`
        );
      }
      if (item.promotionSoon) {
        parts.push(
          `ترفيع (${careerProgression.nextPromotion.dueDate || '—'} - ${careerProgression.nextPromotion.statusLabel})`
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

export function buildWhatsAppDeepLink(normalizedPhone: string, message: string): string {
  if (!normalizedPhone) return '';
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
