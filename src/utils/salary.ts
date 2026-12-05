/**
 * Iraqi Salary Calculation Logic & Rules
 * قوانين وجداول حساب الرواتب وفق النظام العراقي
 */

import {
  AddedServiceDirection,
  AddedServiceScope,
  AddedServiceSummary,
  AutoAdvancementInfo,
  AutoCareerEvent,
  CareerMilestoneStatus,
  CareerProgressionInfo,
  EducationDegree,
  EmployeeSalaryInput,
  IraqiSalaryGrade,
  MaritalStatus,
  PayrollSummary,
  SalaryBreakdown,
  TaxCalculationMode,
  ThanksLetterSuggestion,
} from '../types/salary';

/**
 * سلم رواتب موظفي الدولة والقطاع العام المعتمد رسمياً والنافذ في جمهورية العراق
 * (الملحق بقانون رقم 22 لسنة 2008 وتعديلاته الرسمية النافذة)
 */
export const IRAQI_SALARY_GRADES: Record<number, IraqiSalaryGrade> = {
  1: { grade: 1, gradeName: 'الدرجة الأولى (مدير عام / رئيس مهندسين أقدم / خبير)', baseSalary: 910000, increment: 20000, maxStage: 11, promotionYears: null },
  2: { grade: 2, gradeName: 'الدرجة الثانية (معاون مدير عام / رئيس مهندسين / مدير قسم أقدم)', baseSalary: 723000, increment: 17000, maxStage: 11, promotionYears: 5 },
  3: { grade: 3, gradeName: 'الدرجة الثالثة (رئيس قسم / مهندس أقدم / رئيس ملاحظين أقدم)', baseSalary: 600000, increment: 10000, maxStage: 11, promotionYears: 5 },
  4: { grade: 4, gradeName: 'الدرجة الرابعة (معاون رئيس قسم / مهندس / رئيس ملاحظين)', baseSalary: 509000, increment: 8000, maxStage: 11, promotionYears: 5 },
  5: { grade: 5, gradeName: 'الدرجة الخامسة (مسؤول شعبة / مهندس ممارس / ملاحظ أول)', baseSalary: 429000, increment: 6000, maxStage: 11, promotionYears: 5 },
  6: { grade: 6, gradeName: 'الدرجة السادسة (ملاحظ / مهندس معاون / اختصاص 5 سنوات)', baseSalary: 362000, increment: 6000, maxStage: 11, promotionYears: 4 },
  7: { grade: 7, gradeName: 'الدرجة السابعة (معاون ملاحظ / فني أقدم / بكالوريوس 4 سنوات)', baseSalary: 296000, increment: 6000, maxStage: 11, promotionYears: 4 },
  8: { grade: 8, gradeName: 'الدرجة الثامنة (كاتب أقدم / فني / دبلوم معهد وإعدادية)', baseSalary: 260000, increment: 3000, maxStage: 11, promotionYears: 4 },
  9: { grade: 9, gradeName: 'الدرجة التاسعة (كاتب / معاون فني / متوسطة)', baseSalary: 210000, increment: 3000, maxStage: 11, promotionYears: 4 },
  10: { grade: 10, gradeName: 'الدرجة العاشرة (خدمات عامة / حارس / ابتدائية وبدون شهادة)', baseSalary: 170000, increment: 3000, maxStage: 11, promotionYears: 4 },
};

/**
 * نسب مخصصات الشهادة الدراسية الرسمية
 */
export const DEGREE_PERCENTAGES: Record<EducationDegree, number> = {
  none: 0,
  intermediate: 15,
  preparatory: 25,
  diploma: 35,
  bachelor: 45,
  higher_diploma: 65,
  master: 75,
  doctorate: 100,
};

export const DEGREE_LABELS: Record<EducationDegree, string> = {
  none: 'بدون شهادة / ابتدائية (0%)',
  intermediate: 'متوسطة (15%)',
  preparatory: 'إعدادية (25%)',
  diploma: 'دبلوم معهد فني (35%)',
  bachelor: 'بكالوريوس جامعي (45%)',
  higher_diploma: 'دبلوم عالي (65%)',
  master: 'ماجستير (75%)',
  doctorate: 'دكتوراه (100%)',
};

/**
 * حساب الراتب الاسمي لموظف حكومي بناءً على الدرجة والمرحلة
 */
export function getGovernmentBaseSalary(grade: number, stage: number): number {
  const gradeInfo = IRAQI_SALARY_GRADES[grade] || IRAQI_SALARY_GRADES[7];
  const safeStage = Math.max(1, Math.min(stage, gradeInfo.maxStage));
  return gradeInfo.baseSalary + (safeStage - 1) * gradeInfo.increment;
}

/**
 * تنسيق الأرقام بالدينار العراقي
 */
export function formatIQD(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) return '0 د.ع';
  const rounded = Math.round(amount);
  return `${new Intl.NumberFormat('en-US').format(rounded)} د.ع`;
}

/**
 * تفقيط المبالغ المالية باللغة العربية للدينار العراقي
 */
export function tafqeetIraqiDinar(amount: number): string {
  const val = Math.round(Math.abs(amount));
  if (val === 0) return 'صفر دينار عراقي';

  const units = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];
  const teens = ['', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
  const tens = ['', 'عشرة', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
  const hundreds = ['', 'مائة', 'مئتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];

  function convertGroup(num: number): string {
    let result = '';
    const h = Math.floor(num / 100);
    const remainder = num % 100;
    const t = Math.floor(remainder / 10);
    const u = remainder % 10;

    if (h > 0) {
      result += hundreds[h];
    }

    if (remainder > 0) {
      if (h > 0) result += ' و ';
      if (remainder <= 10) {
        result += units[remainder];
      } else if (remainder < 20) {
        result += teens[remainder - 10];
      } else {
        if (u > 0) {
          result += units[u] + ' و ' + tens[t];
        } else {
          result += tens[t];
        }
      }
    }

    return result;
  }

  const billions = Math.floor(val / 1000000000);
  const millions = Math.floor((val % 1000000000) / 1000000);
  const thousands = Math.floor((val % 1000000) / 1000);
  const remaining = val % 1000;

  const parts: string[] = [];

  if (billions > 0) {
    if (billions === 1) parts.push('مليار');
    else if (billions === 2) parts.push('ملياران');
    else if (billions >= 3 && billions <= 10) parts.push(`${convertGroup(billions)} مليارات`);
    else parts.push(`${convertGroup(billions)} مليار`);
  }

  if (millions > 0) {
    if (millions === 1) parts.push('مليون');
    else if (millions === 2) parts.push('مليونان');
    else if (millions >= 3 && millions <= 10) parts.push(`${convertGroup(millions)} ملايين`);
    else parts.push(`${convertGroup(millions)} مليون`);
  }

  if (thousands > 0) {
    if (thousands === 1) parts.push('ألف');
    else if (thousands === 2) parts.push('ألفان');
    else if (thousands >= 3 && thousands <= 10) parts.push(`${convertGroup(thousands)} آلاف`);
    else parts.push(`${convertGroup(thousands)} ألف`);
  }

  if (remaining > 0) {
    parts.push(convertGroup(remaining));
  }

  const wording = parts.join(' و ');
  return `فقط ${wording} دينار عراقي لا غير`;
}

/**
 * حساب السماح القانوني السنوي لضريبة الدخل وفق قانون ضريبة الدخل العراقي رقم 113 لسنة 1982
 * المعدل بأمر سلطة الائتلاف 49 لسنة 2004:
 * - أعزب أو متزوج والزوج موظف: 2,500,000 د.ع سنوياً
 * - متزوج (الزوجة ربة بيت / غير موظفة): 4,500,000 د.ع سنوياً (2,500,000 + 2,000,000)
 * - عن كل طفل: +200,000 د.ع سنوياً
 */
export function getAnnualLegalTaxAllowance(
  maritalStatus: MaritalStatus,
  childrenCount = 0
): number {
  const baseAllowance = maritalStatus === 'married' ? 4500000 : 2500000;
  const safeChildren = Math.max(0, childrenCount || 0);
  return baseAllowance + safeChildren * 200000;
}

/**
 * حساب ضريبة الدخل السنوية وفق الشرائح التصاعدية العراقية المعتمدة:
 * - حتى 250,000 د.ع: 3%
 * - من 250,001 إلى 500,000 د.ع: 5%
 * - من 500,001 إلى 1,000,000 د.ع: 10%
 * - ما زاد على 1,000,000 د.ع: 15%
 */
export function calculateAnnualIraqiProgressiveTax(annualTaxableIncome: number): number {
  const taxable = Math.max(0, annualTaxableIncome);
  if (taxable === 0) return 0;
  if (taxable <= 250000) {
    return taxable * 0.03;
  }
  if (taxable <= 500000) {
    return 250000 * 0.03 + (taxable - 250000) * 0.05;
  }
  if (taxable <= 1000000) {
    return 250000 * 0.03 + 250000 * 0.05 + (taxable - 500000) * 0.1;
  }
  return (
    250000 * 0.03 +
    250000 * 0.05 +
    500000 * 0.1 +
    (taxable - 1000000) * 0.15
  );
}

/**
 * تاريخ اليوم بصيغة YYYY-MM-DD
 */
export function getTodayISODate(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * إضافة أو طرح عدد أشهر على تاريخ YYYY-MM-DD بدون مشاكل المناطق الزمنية
 */
export function addMonthsToISODate(isoDate: string, monthsToAdd: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const [year, month, day] = parts;
  const totalMonths = year * 12 + (month - 1) + monthsToAdd;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonthIndex = ((totalMonths % 12) + 12) % 12;
  const maxDayInMonth = new Date(Date.UTC(targetYear, targetMonthIndex + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, maxDayInMonth);
  const mm = String(targetMonthIndex + 1).padStart(2, '0');
  const dd = String(clampedDay).padStart(2, '0');
  return `${targetYear}-${mm}-${dd}`;
}

/**
 * إضافة أو طرح عدد أيام على تاريخ YYYY-MM-DD بتوقيت UTC
 */
export function addDaysToISODate(isoDate: string, daysToAdd: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
  const [year, month, day] = parts;
  const d = new Date(Date.UTC(year, month - 1, day + Math.trunc(daysToAdd)));
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * تنسيق مدة الخدمة المضافة بالسنوات والأشهر والأيام بالعربية
 */
export function formatArabicServiceDuration(years: number, months: number, days: number): string {
  const parts: string[] = [];
  if (years > 0) {
    parts.push(
      years === 1
        ? 'سنة واحدة'
        : years === 2
        ? 'سنتان'
        : years <= 10
        ? `${years} سنوات`
        : `${years} سنة`
    );
  }
  if (months > 0) {
    parts.push(
      months === 1
        ? 'شهر واحد'
        : months === 2
        ? 'شهران'
        : months <= 10
        ? `${months} أشهر`
        : `${months} شهراً`
    );
  }
  if (days > 0) {
    parts.push(
      days === 1
        ? 'يوم واحد'
        : days === 2
        ? 'يومان'
        : days <= 10
        ? `${days} أيام`
        : `${days} يوماً`
    );
  }
  return parts.length > 0 ? parts.join(' و') : 'لا توجد مدة مضافة';
}

/**
 * تطبيق مدة الخدمة المضافة (سنوات / أشهر / أيام) على تاريخ استحقاق YYYY-MM-DD
 * - 'advance': تقديم الموعد (طرح المدة المضافة لاحتساب الخدمة العقدية أو المضافة)
 * - 'delay': تأخير / تمديد الموعد (إضافة المدة في حالات الإجازة بدون راتب أو التأخير)
 */
export function applyAddedServiceAdjustment(
  isoDate: string,
  years: number,
  months: number,
  days: number,
  direction: AddedServiceDirection = 'advance'
): string {
  const sign = direction === 'delay' ? 1 : -1;
  const totalMonths = (Math.max(0, Math.trunc(years)) * 12 + Math.max(0, Math.trunc(months))) * sign;
  const afterMonths = totalMonths !== 0 ? addMonthsToISODate(isoDate, totalMonths) : isoDate;
  const safeDays = Math.max(0, Math.trunc(days)) * sign;
  return safeDays !== 0 ? addDaysToISODate(afterMonths, safeDays) : afterMonths;
}

function formatArabicMonthsRemaining(months: number, days: number): string {
  if (months <= 0) {
    return `متبقي ${days} ${days === 1 ? 'يوم واحد' : days === 2 ? 'يومان' : days <= 10 ? 'أيام' : 'يوماً'}`;
  }
  const monthText =
    months === 1
      ? 'شهر واحد'
      : months === 2
      ? 'شهران'
      : months <= 10
      ? `${months} أشهر`
      : `${months} شهراً`;

  if (days > 0 && months < 6) {
    const dayText =
      days === 1 ? 'يوم' : days === 2 ? 'يومان' : days <= 10 ? `${days} أيام` : `${days} يوماً`;
    return `متبقي ${monthText} و${dayText}`;
  }
  return `متبقي ${monthText}`;
}

export function formatArabicMonthsLabel(months: number): string {
  if (months === 1) return 'شهر واحد';
  if (months === 2) return 'شهران';
  if (months <= 10) return `${months} أشهر`;
  return `${months} شهراً`;
}

/**
 * تنسيق التاريخ القياسي (YYYY-MM-DD) إلى صيغة يوم/شهر/سنة (DD/MM/YYYY)
 */
export function formatISODateDDMMYYYY(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [year, month, day] = parts;
  if (!year || !month || !day) return isoDate;
  return `${day.padStart(2, '0')}/${month.padStart(2, '0')}/${year}`;
}

export function evaluateMilestoneStatus(
  dueDate: string | null,
  referenceIsoDate: string,
  emptyLabel = 'غير محدد',
  alertThresholdMonths = 3
): CareerMilestoneStatus {
  if (!dueDate) {
    return {
      dueDate: null,
      monthsRemaining: null,
      daysRemaining: null,
      totalDaysRemaining: null,
      statusLabel: emptyLabel,
      isAlert: false,
      isDueOrOverdue: false,
    };
  }

  const targetParts = dueDate.split('-').map(Number);
  const refParts = referenceIsoDate.split('-').map(Number);
  if (targetParts.length !== 3 || refParts.length !== 3) {
    return {
      dueDate,
      monthsRemaining: null,
      daysRemaining: null,
      totalDaysRemaining: null,
      statusLabel: emptyLabel,
      isAlert: false,
      isDueOrOverdue: false,
    };
  }

  const [ty, tm, td] = targetParts;
  const [ry, rm, rd] = refParts;
  const targetUTC = Date.UTC(ty, tm - 1, td);
  const refUTC = Date.UTC(ry, rm - 1, rd);
  const totalDaysRemaining = Math.round((targetUTC - refUTC) / 86400000);

  if (totalDaysRemaining <= 0) {
    const overdueDays = Math.abs(totalDaysRemaining);
    const overdueMonths = Math.floor(overdueDays / 30);
    const statusLabel =
      totalDaysRemaining === 0
        ? 'مستحق اليوم'
        : overdueMonths >= 1
        ? `مستحق ومتأخر (${overdueMonths} ${overdueMonths === 1 ? 'شهر' : overdueMonths === 2 ? 'شهران' : overdueMonths <= 10 ? 'أشهر' : 'شهراً'})`
        : 'مستحق الآن';
    return {
      dueDate,
      monthsRemaining: 0,
      daysRemaining: 0,
      totalDaysRemaining,
      statusLabel,
      isAlert: true,
      isDueOrOverdue: true,
    };
  }

  let monthsRemaining = (ty - ry) * 12 + (tm - rm);
  let daysRemaining = td - rd;
  if (daysRemaining < 0) {
    monthsRemaining -= 1;
    const prevMonthDays = new Date(Date.UTC(ty, tm - 1, 0)).getUTCDate();
    daysRemaining = prevMonthDays - rd + td;
  }

  // تنبيه مسبق باللون الأحمر حسب المدة المخصصة (الافتراضي 3 أشهر فأقل)
  const safeAlertMonths = Math.max(1, Math.min(12, Math.round(alertThresholdMonths || 3)));
  const isAlert =
    monthsRemaining < safeAlertMonths ||
    (monthsRemaining === safeAlertMonths && daysRemaining === 0);

  return {
    dueDate,
    monthsRemaining,
    daysRemaining,
    totalDaysRemaining,
    statusLabel: formatArabicMonthsRemaining(monthsRemaining, daysRemaining),
    isAlert,
    isDueOrOverdue: false,
  };
}

/**
 * تقييم ما إذا مرّت أكثر من سنة على آخر إضافة لكتب الشكر لاقتراح إضافة كتب شكر جديدة
 */
export function evaluateThanksLetterSuggestion(
  input: EmployeeSalaryInput,
  referenceIsoDate: string = getTodayISODate()
): ThanksLetterSuggestion {
  const normalThanks = Math.max(0, input.thanksLettersCount || 0);
  const pmThanks = Math.max(0, input.pmThanksLettersCount || 0);
  const hasThanksLetters = normalThanks > 0 || pmThanks > 0;

  let lastAddedDate: string | null = input.lastThanksLetterDate?.trim() || null;
  if (!lastAddedDate && hasThanksLetters) {
    // في حال عدم تسجيل تاريخ كتاب الشكر لبيانات سابقة، نتحقق من أحدث تاريخ علاوة أو ترفيع مسجل
    const candidates = [input.lastIncrementDate, input.lastPromotionDate].filter(
      (d): d is string => Boolean(d && d.trim())
    );
    if (candidates.length > 0) {
      candidates.sort();
      lastAddedDate = candidates[candidates.length - 1];
    }
  }

  if (!lastAddedDate) {
    return {
      lastAddedDate: null,
      daysSinceLastAdded: null,
      monthsSinceLastAdded: null,
      shouldSuggestNewThanks: false,
      reason: 'سجّل تاريخ آخر كتاب شكر ليتم تذكيرك تلقائياً بعد مرور سنة بإضافة كتب شكر جديدة.',
    };
  }

  const lastParts = lastAddedDate.split('-').map(Number);
  const refParts = referenceIsoDate.split('-').map(Number);
  if (
    lastParts.length !== 3 ||
    refParts.length !== 3 ||
    lastParts.some(isNaN) ||
    refParts.some(isNaN)
  ) {
    return {
      lastAddedDate: null,
      daysSinceLastAdded: null,
      monthsSinceLastAdded: null,
      shouldSuggestNewThanks: false,
      reason: '',
    };
  }

  const [ly, lm, ld] = lastParts;
  const [ry, rm, rd] = refParts;
  const lastUTC = Date.UTC(ly, lm - 1, ld);
  const refUTC = Date.UTC(ry, rm - 1, rd);
  const daysSinceLastAdded = Math.max(0, Math.round((refUTC - lastUTC) / 86400000));

  let monthsSinceLastAdded = (ry - ly) * 12 + (rm - lm);
  if (rd < ld) {
    monthsSinceLastAdded -= 1;
  }
  monthsSinceLastAdded = Math.max(0, monthsSinceLastAdded);

  const oneYearAnniversary = addMonthsToISODate(lastAddedDate, 12);
  const shouldSuggestNewThanks = referenceIsoDate > oneYearAnniversary;

  let reason = '';
  if (shouldSuggestNewThanks) {
    const years = Math.floor(monthsSinceLastAdded / 12);
    const remMonths = monthsSinceLastAdded % 12;
    const durationText =
      years >= 1 && remMonths > 0
        ? `${years === 1 ? 'سنة' : years === 2 ? 'سنتين' : `${years} سنوات`} و${remMonths === 1 ? 'شهر واحد' : remMonths === 2 ? 'شهران' : remMonths <= 10 ? `${remMonths} أشهر` : `${remMonths} شهراً`}`
        : years >= 1
        ? `${years === 1 ? 'سنة كاملة' : years === 2 ? 'سنتان' : `${years} سنوات`}`
        : `${monthsSinceLastAdded} شهراً`;
    reason = `مرت أكثر من سنة (${durationText}) على آخر إضافة لكتب الشكر بتاريخ ${lastAddedDate} — يُقترح مراجعة وإضافة كتب شكر جديدة إن وُجدت.`;
  } else {
    reason = `آخر كتاب شكر مضاف بتاريخ ${lastAddedDate} (لم تمر سنة كاملة بعد).`;
  }

  return {
    lastAddedDate,
    daysSinceLastAdded,
    monthsSinceLastAdded,
    shouldSuggestNewThanks,
    reason,
  };
}

function getMonthsDifference(fromIsoDate: string, toIsoDate: string): number | null {
  const fromParts = fromIsoDate.split('-').map(Number);
  const toParts = toIsoDate.split('-').map(Number);
  if (
    fromParts.length !== 3 ||
    toParts.length !== 3 ||
    fromParts.some(isNaN) ||
    toParts.some(isNaN)
  ) {
    return null;
  }
  const [fy, fm, fd] = fromParts;
  const [ty, tm, td] = toParts;
  let months = (ty - fy) * 12 + (tm - fm);
  if (td < fd) months -= 1;
  return months;
}

/**
 * احتساب موعد العلاوة والترفيع القادم مع خصم قِدَم كتب الشكر والتنبيه المسبق باللون الأحمر
 * وفق قانون الخدمة المدنية والرواتب العراقي (كل كتاب شكر اعتيادي = شهر قدم، وكتاب رئاسة الوزراء = 6 أشهر)
 */
export function calculateCareerProgression(
  input: EmployeeSalaryInput,
  referenceIsoDate: string = getTodayISODate(),
  defaultAlertMonths: number = 3,
  options?: { skipIncrementCredits?: boolean }
): CareerProgressionInfo {
  const hasCustomAlert =
    typeof input.customAlertMonths === 'number' &&
    !Number.isNaN(input.customAlertMonths) &&
    input.customAlertMonths >= 1;
  const alertThresholdMonths = Math.max(
    1,
    Math.min(12, Math.round(hasCustomAlert ? input.customAlertMonths! : defaultAlertMonths || 3))
  );

  const normalThanks = Math.max(0, input.thanksLettersCount || 0);
  const pmThanks = Math.max(0, input.pmThanksLettersCount || 0);
  const totalThanksCreditMonths = normalThanks + pmThanks * 6;

  // الخدمة المضافة (خدمة عقدية / أجر يومي / سنوات وأشهر وأيام مضافة أو تمديد)
  const serviceYears = Math.max(0, Math.floor(input.addedServiceYears || 0));
  const serviceMonths = Math.max(0, Math.floor(input.addedServiceMonths || 0));
  const serviceDays = Math.max(0, Math.floor(input.addedServiceDays || 0));
  const serviceScope: AddedServiceScope = input.addedServiceScope || 'both';
  const serviceDirection: AddedServiceDirection = input.addedServiceDirection || 'advance';
  const serviceType = input.addedServiceType?.trim() || 'خدمة عقدية / مضافة';
  const hasAddedService = serviceYears > 0 || serviceMonths > 0 || serviceDays > 0;
  const addedService: AddedServiceSummary = {
    years: serviceYears,
    months: serviceMonths,
    days: serviceDays,
    scope: serviceScope,
    direction: serviceDirection,
    serviceType,
    hasAddedService,
    formattedDuration: formatArabicServiceDuration(serviceYears, serviceMonths, serviceDays),
  };

  const skipIncCredits = Boolean(options?.skipIncrementCredits);
  const effectiveThanksForIncrement = skipIncCredits ? 0 : totalThanksCreditMonths;
  const appliesToIncrement =
    !skipIncCredits &&
    hasAddedService &&
    (serviceScope === 'both' || serviceScope === 'increment_only');
  const appliesToPromotion =
    hasAddedService && (serviceScope === 'both' || serviceScope === 'promotion_only');

  // موعد العلاوة السنوية القادمة = تاريخ آخر علاوة + 12 شهراً - أشهر كتب الشكر (± الخدمة المضافة)
  let nextIncrementDate = input.lastIncrementDate
    ? addMonthsToISODate(input.lastIncrementDate, 12 - effectiveThanksForIncrement)
    : null;
  if (nextIncrementDate && appliesToIncrement) {
    nextIncrementDate = applyAddedServiceAdjustment(
      nextIncrementDate,
      serviceYears,
      serviceMonths,
      serviceDays,
      serviceDirection
    );
  }
  const nextIncrement = evaluateMilestoneStatus(
    nextIncrementDate,
    referenceIsoDate,
    'لم يُحدد التاريخ',
    alertThresholdMonths
  );

  // موعد الترفيع القادم = تاريخ آخر ترفيع + (سنوات الترفيع للدرجة × 12) - أشهر كتب الشكر (± الخدمة المضافة)
  // مع مراعاة المرحلة الحالية (كل مرحلة بعد الأولى تمثل سنة خدمة سابقة في نفس الدرجة)
  let nextPromotion: CareerMilestoneStatus;
  let isPromotionEstimatedFromStage = false;
  let promotionCalculationNote: string | undefined;

  if (input.employmentType === 'government') {
    const gradeInfo = IRAQI_SALARY_GRADES[input.grade || 7] || IRAQI_SALARY_GRADES[7];
    const currentStage = Math.max(1, Math.min(input.stage || 1, gradeInfo.maxStage));
    const priorStageMonths = (currentStage - 1) * 12;

    if (gradeInfo.promotionYears === null) {
      nextPromotion = evaluateMilestoneStatus(
        null,
        referenceIsoDate,
        'أعلى درجة (لا يوجد ترفيع)',
        alertThresholdMonths
      );
    } else if (input.lastPromotionDate) {
      const elapsedMonthsSinceLastPromo = getMonthsDifference(
        input.lastPromotionDate,
        referenceIsoDate
      );

      // إذا أدخل المستخدم تاريخاً في خانة "تاريخ آخر ترفيع" مساوياً لتاريخ آخر علاوة أو أحدث منه أو لا يتناسب مع مرحلته الحالية (مثلاً المرحلة 2 تعني سنة خدمة سابقة على الأقل في الدرجة)
      const isPromoDateEqualOrAfterIncrement =
        currentStage > 1 &&
        Boolean(input.lastIncrementDate) &&
        input.lastPromotionDate >= input.lastIncrementDate!;

      let promoDueDate: string;
      if (
        currentStage > 1 &&
        (isPromoDateEqualOrAfterIncrement ||
          (elapsedMonthsSinceLastPromo !== null &&
            elapsedMonthsSinceLastPromo < priorStageMonths - 12))
      ) {
        const estimatedStartFromIncrement = input.lastIncrementDate
          ? addMonthsToISODate(input.lastIncrementDate, -priorStageMonths)
          : null;
        const estimatedGradeStart =
          estimatedStartFromIncrement ??
          addMonthsToISODate(input.lastPromotionDate, -priorStageMonths);

        promoDueDate = addMonthsToISODate(
          estimatedGradeStart,
          gradeInfo.promotionYears * 12 - totalThanksCreditMonths
        );
        isPromotionEstimatedFromStage = true;
        promotionCalculationNote = isPromoDateEqualOrAfterIncrement
          ? `تاريخ آخر ترفيع (${input.lastPromotionDate}) لا يمكن أن يكون مساوياً لتاريخ آخر علاوة أو أحدث منه في المرحلة ${currentStage}؛ تم احتساب ${currentStage - 1} ${currentStage - 1 === 1 ? 'سنة خدمة سابقة' : currentStage - 1 === 2 ? 'سنتي خدمة سابقتين' : 'سنوات خدمة سابقة'} تلقائياً، ولأدق حساب أدخل تاريخ دخولك الدرجة ${gradeInfo.grade} (المرحلة 1).`
          : `التاريخ المدخل (${input.lastPromotionDate}) حديث مقارنة بالمرحلة ${currentStage}؛ تم احتساب ${currentStage - 1} سنوات خدمة سابقة تلقائياً. للحصول على أدق نتيجة أدخل تاريخ دخولك الدرجة ${gradeInfo.grade} (المرحلة 1).`;
      } else {
        promoDueDate = addMonthsToISODate(
          input.lastPromotionDate,
          gradeInfo.promotionYears * 12 - totalThanksCreditMonths
        );
      }

      if (appliesToPromotion) {
        promoDueDate = applyAddedServiceAdjustment(
          promoDueDate,
          serviceYears,
          serviceMonths,
          serviceDays,
          serviceDirection
        );
      }

      nextPromotion = evaluateMilestoneStatus(
        promoDueDate,
        referenceIsoDate,
        'غير محدد',
        alertThresholdMonths
      );
    } else if (input.lastIncrementDate) {
      // تقدير تاريخ دخول الدرجة من تاريخ آخر علاوة مطروحاً منه عدد سنوات المراحل السابقة
      const estimatedGradeStart = addMonthsToISODate(input.lastIncrementDate, -priorStageMonths);
      let promoDueDate = addMonthsToISODate(
        estimatedGradeStart,
        gradeInfo.promotionYears * 12 - totalThanksCreditMonths
      );
      if (appliesToPromotion) {
        promoDueDate = applyAddedServiceAdjustment(
          promoDueDate,
          serviceYears,
          serviceMonths,
          serviceDays,
          serviceDirection
        );
      }
      nextPromotion = evaluateMilestoneStatus(
        promoDueDate,
        referenceIsoDate,
        'غير محدد',
        alertThresholdMonths
      );
      isPromotionEstimatedFromStage = true;
      promotionCalculationNote = `تم تقدير موعد الترفيع تلقائياً بناءً على المرحلة ${currentStage} وتاريخ آخر علاوة (${input.lastIncrementDate}).`;
    } else {
      nextPromotion = evaluateMilestoneStatus(
        null,
        referenceIsoDate,
        'لم يُحدد التاريخ',
        alertThresholdMonths
      );
    }
  } else {
    let promoDueDate = input.lastPromotionDate
      ? addMonthsToISODate(input.lastPromotionDate, 48 - totalThanksCreditMonths)
      : null;
    if (promoDueDate && appliesToPromotion) {
      promoDueDate = applyAddedServiceAdjustment(
        promoDueDate,
        serviceYears,
        serviceMonths,
        serviceDays,
        serviceDirection
      );
    }
    nextPromotion = evaluateMilestoneStatus(
      promoDueDate,
      referenceIsoDate,
      'قطاع خاص',
      alertThresholdMonths
    );
  }

  const thanksSuggestion = evaluateThanksLetterSuggestion(input, referenceIsoDate);

  return {
    totalThanksCreditMonths,
    addedService,
    nextIncrement,
    nextPromotion,
    thanksSuggestion,
    hasAnyRedAlert: nextIncrement.isAlert || nextPromotion.isAlert,
    alertThresholdMonths,
    isCustomAlertThreshold: hasCustomAlert,
    isPromotionEstimatedFromStage,
    promotionCalculationNote,
  };
}

/**
 * احتساب الترقية والعلاوة التلقائية عند حلول أو تجاوز تاريخ الاستحقاق:
 * - عند بلوغ أو تجاوز موعد العلاوة: تنتقل المرحلة (+1 حتى المرحلة 11) ويتغير الراتب الاسمي تلقائياً.
 * - عند بلوغ أو تجاوز موعد الترفيع: تنتقل الدرجة للأعلى (-1 حتى الدرجة الأولى) وتُصفّر المرحلة إلى (1) ويتغير الراتب الاسمي تلقائياً.
 */
export function resolveAutomaticCareerAdvancement(
  input: EmployeeSalaryInput,
  referenceIsoDate: string = getTodayISODate(),
  defaultAlertMonths: number = 3
): {
  autoAdvancement: AutoAdvancementInfo;
  careerProgression: CareerProgressionInfo;
} {
  const initialProgression = calculateCareerProgression(
    input,
    referenceIsoDate,
    defaultAlertMonths
  );

  if (input.employmentType !== 'government') {
    const customBase = input.customBaseSalary || 500000;
    const autoAdvancement: AutoAdvancementInfo = {
      originalGrade: input.grade || 7,
      originalStage: input.stage || 1,
      effectiveGrade: input.grade || 7,
      effectiveStage: input.stage || 1,
      originalBaseSalary: customBase,
      effectiveBaseSalary: customBase,
      effectiveLastIncrementDate: input.lastIncrementDate || null,
      effectiveLastPromotionDate: input.lastPromotionDate || null,
      appliedIncrementsCount: 0,
      appliedPromotionsCount: 0,
      hasAutoAdvanced: false,
      events: [],
      summaryLabel: '',
    };
    return {
      autoAdvancement,
      careerProgression: { ...initialProgression, autoAdvancement },
    };
  }

  const originalGrade = Math.max(1, Math.min(10, Math.round(input.grade || 7)));
  const originalGradeInfo = IRAQI_SALARY_GRADES[originalGrade] || IRAQI_SALARY_GRADES[7];
  const originalStage = Math.max(
    1,
    Math.min(originalGradeInfo.maxStage, Math.round(input.stage || 1))
  );
  const originalBaseSalary = getGovernmentBaseSalary(originalGrade, originalStage);

  let currentGrade = originalGrade;
  let currentStage = originalStage;
  let currentIncDueDate: string | null = initialProgression.nextIncrement.dueDate;
  let currentPromoDueDate: string | null = initialProgression.nextPromotion.dueDate;
  let effectiveLastIncrementDate: string | null = input.lastIncrementDate || null;
  let effectiveLastPromotionDate: string | null = input.lastPromotionDate || null;

  const events: AutoCareerEvent[] = [];
  let appliedIncrementsCount = 0;
  let appliedPromotionsCount = 0;

  const MAX_ADVANCE_STEPS = 40;
  for (let step = 0; step < MAX_ADVANCE_STEPS; step++) {
    const gradeInfo = IRAQI_SALARY_GRADES[currentGrade] || IRAQI_SALARY_GRADES[7];

    const promoDue =
      currentGrade > 1 &&
      gradeInfo.promotionYears !== null &&
      currentPromoDueDate &&
      currentPromoDueDate <= referenceIsoDate
        ? currentPromoDueDate
        : null;

    const incDue =
      currentStage < gradeInfo.maxStage &&
      currentIncDueDate &&
      currentIncDueDate <= referenceIsoDate
        ? currentIncDueDate
        : null;

    if (!promoDue && !incDue) {
      break;
    }

    // في حال تزامن موعد الترفيع والعلاوة أو حلول الترفيع أولاً، يُمنح الترفيع إلى الدرجة الأعلى (المرحلة 1)
    const shouldPromote = Boolean(promoDue) && (!incDue || promoDue! <= incDue);

    if (shouldPromote && promoDue) {
      const nextGrade = Math.max(1, currentGrade - 1);
      const nextStage = 1;
      const nextGradeInfo = IRAQI_SALARY_GRADES[nextGrade] || IRAQI_SALARY_GRADES[1];
      const fromBase = getGovernmentBaseSalary(currentGrade, currentStage);
      const toBase = getGovernmentBaseSalary(nextGrade, nextStage);

      events.push({
        type: 'promotion',
        date: promoDue,
        fromGrade: currentGrade,
        fromStage: currentStage,
        toGrade: nextGrade,
        toStage: nextStage,
        fromBaseSalary: fromBase,
        toBaseSalary: toBase,
      });

      appliedPromotionsCount += 1;
      currentGrade = nextGrade;
      currentStage = nextStage;
      effectiveLastPromotionDate = promoDue;
      effectiveLastIncrementDate = promoDue;
      currentIncDueDate = addMonthsToISODate(promoDue, 12);
      currentPromoDueDate =
        nextGradeInfo.promotionYears !== null
          ? addMonthsToISODate(promoDue, nextGradeInfo.promotionYears * 12)
          : null;
    } else if (incDue) {
      const nextStage = Math.min(gradeInfo.maxStage, currentStage + 1);
      if (nextStage === currentStage) {
        break;
      }
      const fromBase = getGovernmentBaseSalary(currentGrade, currentStage);
      const toBase = getGovernmentBaseSalary(currentGrade, nextStage);

      events.push({
        type: 'increment',
        date: incDue,
        fromGrade: currentGrade,
        fromStage: currentStage,
        toGrade: currentGrade,
        toStage: nextStage,
        fromBaseSalary: fromBase,
        toBaseSalary: toBase,
      });

      appliedIncrementsCount += 1;
      currentStage = nextStage;
      effectiveLastIncrementDate = incDue;
      currentIncDueDate = addMonthsToISODate(incDue, 12);
    } else {
      break;
    }
  }

  const effectiveGrade = currentGrade;
  const effectiveStage = currentStage;
  const effectiveBaseSalary = getGovernmentBaseSalary(effectiveGrade, effectiveStage);
  const hasAutoAdvanced = appliedIncrementsCount > 0 || appliedPromotionsCount > 0;

  let summaryLabel = '';
  if (hasAutoAdvanced) {
    if (appliedPromotionsCount > 0) {
      summaryLabel = `ترفيع تلقائي من د ${originalGrade}/م ${originalStage} إلى د ${effectiveGrade}/م ${effectiveStage}`;
    } else {
      summaryLabel = `علاوة تلقائية من م ${originalStage} إلى م ${effectiveStage} (الدرجة ${effectiveGrade})`;
    }
  }

  const autoAdvancement: AutoAdvancementInfo = {
    originalGrade,
    originalStage,
    effectiveGrade,
    effectiveStage,
    originalBaseSalary,
    effectiveBaseSalary,
    effectiveLastIncrementDate,
    effectiveLastPromotionDate,
    appliedIncrementsCount,
    appliedPromotionsCount,
    hasAutoAdvanced,
    events,
    summaryLabel,
  };

  if (!hasAutoAdvanced) {
    return {
      autoAdvancement,
      careerProgression: {
        ...initialProgression,
        autoAdvancement,
      },
    };
  }

  const alertThresholdMonths = initialProgression.alertThresholdMonths || 3;
  const effectiveGradeInfo = IRAQI_SALARY_GRADES[effectiveGrade] || IRAQI_SALARY_GRADES[7];

  const nextIncrement = evaluateMilestoneStatus(
    effectiveStage >= effectiveGradeInfo.maxStage ? null : currentIncDueDate,
    referenceIsoDate,
    effectiveStage >= effectiveGradeInfo.maxStage ? 'أعلى مرحلة (11)' : 'لم يُحدد التاريخ',
    alertThresholdMonths
  );

  const nextPromotion = evaluateMilestoneStatus(
    effectiveGradeInfo.promotionYears === null ? null : currentPromoDueDate,
    referenceIsoDate,
    effectiveGradeInfo.promotionYears === null ? 'أعلى درجة (لا يوجد ترفيع)' : 'غير محدد',
    alertThresholdMonths
  );

  const emptyAddedService: AddedServiceSummary = {
    years: 0,
    months: 0,
    days: 0,
    scope: initialProgression.addedService.scope,
    direction: initialProgression.addedService.direction,
    serviceType: initialProgression.addedService.serviceType,
    hasAddedService: false,
    formattedDuration: 'لا توجد مدة مضافة',
  };

  const finalCareerProgression: CareerProgressionInfo = {
    ...initialProgression,
    totalThanksCreditMonths:
      appliedPromotionsCount > 0 ? 0 : initialProgression.totalThanksCreditMonths,
    addedService:
      appliedPromotionsCount > 0 ? emptyAddedService : initialProgression.addedService,
    nextIncrement,
    nextPromotion,
    hasAnyRedAlert: nextIncrement.isAlert || nextPromotion.isAlert,
    isPromotionEstimatedFromStage:
      appliedPromotionsCount > 0 ? false : initialProgression.isPromotionEstimatedFromStage,
    promotionCalculationNote:
      appliedPromotionsCount > 0 ? undefined : initialProgression.promotionCalculationNote,
    autoAdvancement,
  };

  return {
    autoAdvancement,
    careerProgression: finalCareerProgression,
  };
}

/**
 * تثبيت التحديث التلقائي للدرجة والمرحلة وتواريخ الاستحقاق داخل سجل الموظف مباشرة
 */
export function applyAutoAdvancementToEmployee(
  input: EmployeeSalaryInput,
  referenceIsoDate: string = getTodayISODate()
): EmployeeSalaryInput {
  const { autoAdvancement } = resolveAutomaticCareerAdvancement(input, referenceIsoDate);
  if (!autoAdvancement.hasAutoAdvanced || input.employmentType !== 'government') {
    return input;
  }

  const next: EmployeeSalaryInput = {
    ...input,
    grade: autoAdvancement.effectiveGrade,
    stage: autoAdvancement.effectiveStage,
    lastIncrementDate: autoAdvancement.effectiveLastIncrementDate || input.lastIncrementDate,
    lastPromotionDate: autoAdvancement.effectiveLastPromotionDate || input.lastPromotionDate,
  };

  if (autoAdvancement.appliedPromotionsCount > 0) {
    next.thanksLettersCount = 0;
    next.pmThanksLettersCount = 0;
    next.addedServiceYears = 0;
    next.addedServiceMonths = 0;
    next.addedServiceDays = 0;
  }

  return next;
}

export function resolveEmployeeTaxMode(input: EmployeeSalaryInput): TaxCalculationMode {
  if (input.taxExemptionDeduction === false || input.taxCalculationMode === 'exempt') {
    return 'exempt';
  }
  if (input.taxCalculationMode) {
    return input.taxCalculationMode;
  }
  if (
    (input.customTaxAmount !== undefined && input.customTaxAmount > 0) ||
    (input.taxRate && input.taxRate > 0)
  ) {
    return 'custom';
  }
  return input.employmentType === 'government' ? 'iraqi_brackets_base' : 'iraqi_brackets_gross';
}

/**
 * حساب تفاصيل الراتب كاملة للموظف الواحد (مع التحديث التلقائي للدرجة والمرحلة والراتب عند بلوغ الاستحقاق)
 */
export function calculateEmployeeSalary(
  input: EmployeeSalaryInput,
  referenceDate: string = getTodayISODate(),
  defaultAlertMonths: number = 3
): SalaryBreakdown {
  // 0. احتساب الترقية والعلاوة التلقائية عند حلول أو تجاوز تاريخ الاستحقاق
  const { autoAdvancement, careerProgression } = resolveAutomaticCareerAdvancement(
    input,
    referenceDate,
    defaultAlertMonths
  );

  // 1. تحديد الراتب الاسمي الفعلي بناءً على الدرجة والمرحلة الفعليين بعد التحديث التلقائي
  const effectiveGrade = autoAdvancement.effectiveGrade;
  const effectiveStage = autoAdvancement.effectiveStage;
  let effectiveBaseSalary = 0;
  if (input.employmentType === 'government') {
    if (input.grade !== undefined && input.stage !== undefined) {
      effectiveBaseSalary = getGovernmentBaseSalary(effectiveGrade, effectiveStage);
    } else if (input.customBaseSalary) {
      effectiveBaseSalary = input.customBaseSalary;
    } else {
      effectiveBaseSalary = IRAQI_SALARY_GRADES[7].baseSalary;
    }
  } else {
    // قطاع خاص أو مخصص
    effectiveBaseSalary = input.customBaseSalary || 500000;
  }

  // 2. مخصصات الشهادة (نسبة من الراتب الاسمي أو نسبة مخصصة)
  const degreeRate = input.customDegreePercentage !== undefined
    ? input.customDegreePercentage
    : (DEGREE_PERCENTAGES[input.educationDegree] ?? 0);
  const degreeAllowanceAmount = Math.round((effectiveBaseSalary * degreeRate) / 100);

  // 3. مخصصات الزوجية والأطفال (وفق القانون العراقي: 50,000 للزوجة، 10,000 لكل طفل حتى 4)
  let maritalAllowanceAmount = 0;
  if (input.maritalStatus === 'married') {
    maritalAllowanceAmount = 50000; // الزوجة غير الموظفة
  }

  const safeChildren = Math.max(0, Math.min(input.childrenCount || 0, 4));
  const childrenAllowanceAmount = safeChildren * 10000;

  // 4. مخصصات المنصب والمسؤولية
  let positionAllowanceAmount = 0;
  if (input.customPositionAmount !== undefined && input.customPositionAmount > 0) {
    positionAllowanceAmount = input.customPositionAmount;
  } else if (input.positionPercentage && input.positionPercentage > 0) {
    positionAllowanceAmount = Math.round((effectiveBaseSalary * input.positionPercentage) / 100);
  }

  // 5. مخصصات الخطورة والمهنة
  let hazardAllowanceAmount = 0;
  if (input.customHazardAmount !== undefined && input.customHazardAmount > 0) {
    hazardAllowanceAmount = input.customHazardAmount;
  } else if (input.hazardPercentage && input.hazardPercentage > 0) {
    hazardAllowanceAmount = Math.round((effectiveBaseSalary * input.hazardPercentage) / 100);
  }

  // 6. مخصصات النقل والموقع
  const transportAllowanceAmount = input.transportAllowance || 0;

  // 7. مخصصات تميز وحرفية وأخرى
  const specialBonusAmount = input.specialBonusAllowance || 0;
  const otherAllowancesAmount = input.otherAllowances || 0;

  // مجموع المخصصات
  const totalAllowances =
    degreeAllowanceAmount +
    maritalAllowanceAmount +
    childrenAllowanceAmount +
    positionAllowanceAmount +
    hazardAllowanceAmount +
    transportAllowanceAmount +
    specialBonusAmount +
    otherAllowancesAmount;

  // الراتب الإجمالي / الكلي (الاسمي + المخصصات)
  const grossSalary = effectiveBaseSalary + totalAllowances;

  // 8. الاستقطاعات:
  // أ) التوقيفات التقاعدية (10% من الراتب الاسمي أو الاسمي + الشهادة وفق قانون التقاعد الموحد، أو 5% للقطاع الخاص)
  let retirementDeductionAmount = 0;
  if (input.customRetirementAmount !== undefined && input.customRetirementAmount >= 0) {
    retirementDeductionAmount = input.customRetirementAmount;
  } else {
    const retirementRate = input.retirementRate !== undefined ? input.retirementRate : 10;
    // يتم حساب التوقيفات التقاعدية على الراتب الاسمي
    retirementDeductionAmount = Math.round((effectiveBaseSalary * retirementRate) / 100);
  }

  // ب) استقطاع الحماية الاجتماعية (0.25% من الراتب الاسمي لموظفي الدولة وفق قانون الحماية الاجتماعية)
  let socialProtectionDeductionAmount = 0;
  if (input.customSocialProtectionAmount !== undefined && input.customSocialProtectionAmount > 0) {
    socialProtectionDeductionAmount = input.customSocialProtectionAmount;
  } else {
    const defaultSocialRate = input.employmentType === 'government' ? 0.25 : 0;
    const socialProtectionRate =
      input.socialProtectionRate !== undefined ? input.socialProtectionRate : defaultSocialRate;
    socialProtectionDeductionAmount = Math.round((effectiveBaseSalary * socialProtectionRate) / 100);
  }

  // ج) ضريبة الدخل العراقية (الشرائح التصاعدية الرسمية أو المخصصة)
  const annualLegalTaxAllowance = getAnnualLegalTaxAllowance(
    input.maritalStatus,
    input.childrenCount
  );
  let annualTaxableIncome = 0;
  let incomeTaxAmount = 0;

  const resolvedTaxMode = resolveEmployeeTaxMode(input);

  if (resolvedTaxMode === 'exempt') {
    incomeTaxAmount = 0;
  } else if (resolvedTaxMode === 'custom') {
    if (input.customTaxAmount !== undefined && input.customTaxAmount >= 0) {
      incomeTaxAmount = input.customTaxAmount;
    } else if (input.taxRate && input.taxRate > 0) {
      incomeTaxAmount = Math.round((grossSalary * input.taxRate) / 100);
    } else {
      incomeTaxAmount = 0;
    }
  } else if (resolvedTaxMode === 'simplified_3_percent') {
    const taxableBase = Math.max(
      0,
      grossSalary - retirementDeductionAmount - socialProtectionDeductionAmount - 500000
    );
    annualTaxableIncome = taxableBase * 12;
    incomeTaxAmount = taxableBase > 0 ? Math.round(taxableBase * 0.03) : 0;
  } else if (resolvedTaxMode === 'iraqi_brackets_gross') {
    const netMonthlyBeforeAllowance = Math.max(
      0,
      grossSalary - retirementDeductionAmount - socialProtectionDeductionAmount
    );
    annualTaxableIncome = Math.max(0, netMonthlyBeforeAllowance * 12 - annualLegalTaxAllowance);
    incomeTaxAmount = Math.round(calculateAnnualIraqiProgressiveTax(annualTaxableIncome) / 12);
  } else {
    // 'iraqi_brackets_base': الوعاء الضريبي على الراتب الاسمي بعد تنزيل التقاعد والحماية الاجتماعية (مع إعفاء المخصصات)
    const netMonthlyBaseBeforeAllowance = Math.max(
      0,
      effectiveBaseSalary - retirementDeductionAmount - socialProtectionDeductionAmount
    );
    annualTaxableIncome = Math.max(0, netMonthlyBaseBeforeAllowance * 12 - annualLegalTaxAllowance);
    incomeTaxAmount = Math.round(calculateAnnualIraqiProgressiveTax(annualTaxableIncome) / 12);
  }

  // د) استقطاع أيام الغياب (اليوم = الراتب الاسمي أو الإجمالي / 30 يوم)
  const dailyRate = Math.round(effectiveBaseSalary / 30);
  const absenceDeductionAmount = Math.max(0, input.absenceDays || 0) * dailyRate;

  // هـ) السلف والقروض
  const loansAndInstallmentsAmount = input.loansAndInstallments || 0;

  // و) العقوبات والجزاءات
  const punishmentDeductionAmount = input.punishmentDeductions || 0;

  // ز) اشتراكات النقابة وصندوق التكافل
  const syndicateDeductionAmount = input.syndicateOrClubDeductions || 0;

  // ح) استقطاعات أخرى
  const otherDeductionsAmount = input.otherDeductions || 0;

  // إجمالي الاستقطاعات
  const totalDeductions =
    retirementDeductionAmount +
    socialProtectionDeductionAmount +
    incomeTaxAmount +
    absenceDeductionAmount +
    loansAndInstallmentsAmount +
    punishmentDeductionAmount +
    syndicateDeductionAmount +
    otherDeductionsAmount;

  // صافي الراتب المستحق للصرف
  const netSalary = Math.max(0, grossSalary - totalDeductions);

  return {
    id: input.id,
    employee: input,
    effectiveGrade,
    effectiveStage,
    autoAdvancement,
    effectiveBaseSalary,
    degreeAllowanceAmount,
    maritalAllowanceAmount,
    childrenAllowanceAmount,
    positionAllowanceAmount,
    hazardAllowanceAmount,
    transportAllowanceAmount,
    specialBonusAmount,
    otherAllowancesAmount,
    totalAllowances,
    grossSalary,
    retirementDeductionAmount,
    socialProtectionDeductionAmount,
    incomeTaxAmount,
    annualLegalTaxAllowance,
    annualTaxableIncome,
    loansAndInstallmentsAmount,
    absenceDeductionAmount,
    punishmentDeductionAmount,
    syndicateDeductionAmount,
    otherDeductionsAmount,
    totalDeductions,
    netSalary,
    netSalaryWords: tafqeetIraqiDinar(netSalary),
    careerProgression,
  };
}

/**
 * حساب الملخص الإجمالي لكافة موظفي الكشف
 */
export function calculatePayrollSummary(
  breakdowns: SalaryBreakdown[],
  month = new Date().toISOString().substring(0, 7)
): PayrollSummary {
  const count = breakdowns.length;
  if (count === 0) {
    return {
      totalEmployees: 0,
      totalBaseSalaries: 0,
      totalAllowances: 0,
      totalGrossSalaries: 0,
      totalRetirementDeductions: 0,
      totalSocialProtectionDeductions: 0,
      totalTaxDeductions: 0,
      totalLoansAndDeductions: 0,
      totalDeductions: 0,
      totalNetSalaries: 0,
      averageNetSalary: 0,
      month,
    };
  }

  const totals = breakdowns.reduce(
    (acc, b) => ({
      base: acc.base + b.effectiveBaseSalary,
      allowances: acc.allowances + b.totalAllowances,
      gross: acc.gross + b.grossSalary,
      retirement: acc.retirement + b.retirementDeductionAmount,
      socialProtection: acc.socialProtection + b.socialProtectionDeductionAmount,
      tax: acc.tax + b.incomeTaxAmount,
      loans: acc.loans + b.loansAndInstallmentsAmount + b.absenceDeductionAmount + b.punishmentDeductionAmount + b.syndicateDeductionAmount + b.otherDeductionsAmount,
      deductions: acc.deductions + b.totalDeductions,
      net: acc.net + b.netSalary,
    }),
    { base: 0, allowances: 0, gross: 0, retirement: 0, socialProtection: 0, tax: 0, loans: 0, deductions: 0, net: 0 }
  );

  return {
    totalEmployees: count,
    totalBaseSalaries: totals.base,
    totalAllowances: totals.allowances,
    totalGrossSalaries: totals.gross,
    totalRetirementDeductions: totals.retirement,
    totalSocialProtectionDeductions: totals.socialProtection,
    totalTaxDeductions: totals.tax,
    totalLoansAndDeductions: totals.loans,
    totalDeductions: totals.deductions,
    totalNetSalaries: totals.net,
    averageNetSalary: Math.round(totals.net / count),
    month,
  };
}

/**
 * بيانات تجريبية نموذجية لتمثيل موظفين عراقيين برواتب حقيقية متوافقة مع الأنظمة العراقية
 */
export const INITIAL_SAMPLE_EMPLOYEES: EmployeeSalaryInput[] = [
  {
    id: 'emp-1',
    name: 'أحمد علي حسن الشمري',
    employeeNumber: 'IQ-10482',
    department: 'قسم تقنية المعلومات',
    jobTitle: 'رئيس مهندسين / مدير الشعبة البرمجية',
    employmentType: 'government',
    grade: 3,
    stage: 4,
    educationDegree: 'master', // 75%
    maritalStatus: 'married', // 50,000
    childrenCount: 3, // 30,000
    positionPercentage: 25, // مخصصات منصب
    hazardPercentage: 30, // مخصصات هندسية / خطورة
    transportAllowance: 40000,
    specialBonusAllowance: 25000,
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 120000, // قسط مصرف الرافدين
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 5000, // اشتراك نقابة المهندسين
    otherDeductions: 0,
    lastIncrementDate: '2026-01-10',
    lastPromotionDate: '2022-03-01',
    thanksLettersCount: 1, // يقدم موعد العلاوة والترفيع شهراً واحداً
    pmThanksLettersCount: 0,
    lastThanksLetterDate: '2025-10-01', // مرت أكثر من سنة -> يظهر اقتراح إضافة كتاب شكر
    notes: 'علاوة سنوية وترفيع قريب مع احتساب كتاب شكر واحد',
  },
  {
    id: 'emp-2',
    name: 'زينب كاظم جواد العبيدي',
    employeeNumber: 'IQ-10733',
    department: 'الشؤون القانونية والإدارية',
    jobTitle: 'ملاحظ أول قانوني',
    employmentType: 'government',
    grade: 6,
    stage: 3,
    educationDegree: 'bachelor', // 45%
    maritalStatus: 'married_spouse_works', // زوجها موظف فلا تستحق مخصصات الزوجية
    childrenCount: 2, // 20,000
    positionPercentage: 0,
    hazardPercentage: 20,
    transportAllowance: 30000,
    specialBonusAllowance: 0,
    otherAllowances: 15000,
    retirementRate: 10,
    loansAndInstallments: 0,
    absenceDays: 1, // غياب يوم واحد
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 5000,
    otherDeductions: 0,
    lastIncrementDate: '2026-03-01',
    lastPromotionDate: '2023-02-15',
    thanksLettersCount: 2, // يقدمان الموعد شهرين
    pmThanksLettersCount: 0,
    lastThanksLetterDate: '2026-05-10',
    notes: 'إجازة بدون راتب ليوم واحد مقيدة كاستقطاع',
  },
  {
    id: 'emp-3',
    name: 'حيدر صباح عبد الرضا الخفاجي',
    employeeNumber: 'IQ-10901',
    department: 'إدارة العمليات الميدانية',
    jobTitle: 'مشرف فني ميداني',
    employmentType: 'government',
    grade: 7,
    stage: 2,
    educationDegree: 'diploma', // 35%
    maritalStatus: 'married', // 50,000
    childrenCount: 4, // 40,000 (الحد الأقصى)
    positionPercentage: 0,
    hazardPercentage: 35, // مخصصات مهنة وموقع
    transportAllowance: 50000, // مخصصات موقع نائي
    specialBonusAllowance: 20000,
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 75000, // سلفة مصرف الرشيد
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 3000,
    otherDeductions: 0,
    lastIncrementDate: '2026-07-01',
    lastPromotionDate: '2024-06-01',
    thanksLettersCount: 1,
    pmThanksLettersCount: 0,
    lastThanksLetterDate: '2025-08-20',
  },
  {
    id: 'emp-4',
    name: 'سارة محمد باقر الموسوي',
    employeeNumber: 'IQ-11204',
    department: 'الموارد البشرية والتدريب',
    jobTitle: 'أخصائية تدريب وتطوير أولى',
    employmentType: 'private',
    customBaseSalary: 950000, // قطاع خاص
    educationDegree: 'bachelor',
    maritalStatus: 'single',
    childrenCount: 0,
    positionPercentage: 15,
    hazardPercentage: 0,
    transportAllowance: 60000,
    specialBonusAllowance: 50000,
    otherAllowances: 0,
    retirementRate: 5, // اشتراك الضمان الاجتماعي للقطاع الخاص (5%)
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
    notes: 'عقد شركة خاص مشمول بقانون التقاعد والضمان الاجتماعي للعمال',
  },
  {
    id: 'emp-5',
    name: 'كرار جاسم محمد التميمي',
    employeeNumber: 'IQ-11589',
    department: 'الخدمات العامة والصيانة',
    jobTitle: 'فني صيانة كهربائية',
    employmentType: 'government',
    grade: 8,
    stage: 5,
    educationDegree: 'preparatory', // 25%
    maritalStatus: 'married', // 50,000
    childrenCount: 1, // 10,000
    positionPercentage: 0,
    hazardPercentage: 40, // خطورة كهرباء
    transportAllowance: 30000,
    specialBonusAllowance: 30000, // حرفية
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 50000,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 3000,
    otherDeductions: 0,
    lastIncrementDate: '2025-12-15',
    lastPromotionDate: '2023-04-01',
    thanksLettersCount: 2,
    pmThanksLettersCount: 0,
    lastThanksLetterDate: '2026-04-01',
  },
];
