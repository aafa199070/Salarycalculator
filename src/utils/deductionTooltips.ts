import { PayrollSummary, SalaryBreakdown } from '../types/salary';
import { formatIQD, resolveEmployeeTaxMode } from './salary';

export type StatutoryDeductionKind = 'retirement' | 'social_protection' | 'tax';

export interface DeductionTooltipData {
  kind: StatutoryDeductionKind;
  title: string;
  legalReference: string;
  rateBadge: string;
  summary: string;
  formulaLabel: string;
  formulaValue: string;
  details: string[];
  accent: 'indigo' | 'teal' | 'amber';
}

export function getEmployeeDeductionTooltip(
  kind: StatutoryDeductionKind,
  breakdown: SalaryBreakdown
): DeductionTooltipData {
  const emp = breakdown.employee;

  if (kind === 'retirement') {
    const isCustom =
      emp.customRetirementAmount !== undefined && emp.customRetirementAmount >= 0;
    const rate = emp.retirementRate !== undefined ? emp.retirementRate : 10;
    const isPrivate = emp.employmentType === 'private' || rate === 5;

    const legalReference = isPrivate
      ? 'قانون التقاعد والضمان الاجتماعي للعمال رقم (18) لسنة 2023'
      : 'قانون التقاعد الموحد رقم (9) لسنة 2014 وتعديلاته';

    const rateBadge = isCustom ? 'مبلغ مقطوع مخصص' : `${rate}% من الراتب الاسمي`;

    const summary = isCustom
      ? 'تم تحديد مبلغ التوقيفات التقاعدية يدوياً بشكل مقطوع لهذا الموظف بدلاً من النسبة القياسية.'
      : rate === 0
      ? 'الموظف غير مشمول أو معفى حالياً من استقطاع التوقيفات التقاعدية (0%).'
      : isPrivate
      ? 'يُستقطع اشتراك الضمان الاجتماعي للقطاع الخاص بنسبة 5% من أجر العامل، مقابل مساهمة رب العمل بنسبة 12%.'
      : 'يُستقطع بنسبة 10% من الراتب الاسمي شهرياً لحساب هيئة التقاعد الوطنية، وتُسهم الدائرة بنسبة 15% إضافية.';

    const formulaValue = isCustom
      ? `مبلغ مقطوع = ${formatIQD(breakdown.retirementDeductionAmount)}`
      : `${formatIQD(breakdown.effectiveBaseSalary)} × ${rate}% = ${formatIQD(
          breakdown.retirementDeductionAmount
        )}`;

    const details = [
      'يُحتسب على الراتب الاسمي فقط (لا يشمل المخصصات).',
      'يُنزّل مبلغ التوقيفات التقاعدية بالكامل من الوعاء الخاضع لضريبة الدخل.',
      isPrivate
        ? 'نسبة العامل: 5% | مساهمة صاحب العمل: 12%.'
        : 'حصة الموظف: 10% | مساهمة الخزينة/الدائرة: 15% (الإجمالي 25%).',
    ];

    return {
      kind,
      title: 'التوقيفات التقاعدية',
      legalReference,
      rateBadge,
      summary,
      formulaLabel: 'آلية الاحتساب الحالية',
      formulaValue,
      details,
      accent: 'indigo',
    };
  }

  if (kind === 'social_protection') {
    const isCustom =
      emp.customSocialProtectionAmount !== undefined &&
      emp.customSocialProtectionAmount > 0;
    const defaultRate = emp.employmentType === 'government' ? 0.25 : 0;
    const rate =
      emp.socialProtectionRate !== undefined ? emp.socialProtectionRate : defaultRate;

    const legalReference =
      'قانون الحماية الاجتماعية رقم (11) لسنة 2014 — تمويل صندوق الحماية';
    const rateBadge = isCustom
      ? 'مبلغ مخصص'
      : rate > 0
      ? `${rate}% من الراتب الاسمي`
      : '0% (غير مشمول)';

    const summary = isCustom
      ? 'تم إدخال مبلغ استقطاع الحماية الاجتماعية يدوياً بشكل مقطوع لهذا الموظف.'
      : rate === 0
      ? 'لا يُفرض استقطاع صندوق الحماية الاجتماعية (0.25%) على هذا الموظف (حالة قطاع خاص أو إعفاء).'
      : 'استقطاع قانوني مُلزم لموظفي الدولة والقطاع العام بنسبة ربع بالمئة (0.25%) من الراتب الاسمي لدعم شبكة الحماية الاجتماعية.';

    const formulaValue = isCustom
      ? `مبلغ مخصص = ${formatIQD(breakdown.socialProtectionDeductionAmount)}`
      : `${formatIQD(breakdown.effectiveBaseSalary)} × ${rate}% = ${formatIQD(
          breakdown.socialProtectionDeductionAmount
        )}`;

    const details = [
      'النسبة الرسمية المعتمدة لموظفي الدولة: 0.25% (ربع بالمئة).',
      'يُحسب على الراتب الاسمي فقط دون المخصصات.',
      'يُطرح من الدخل الخاضع قبل احتساب ضريبة الدخل.',
    ];

    return {
      kind,
      title: 'استقطاع الحماية الاجتماعية',
      legalReference,
      rateBadge,
      summary,
      formulaLabel: 'آلية الاحتساب الحالية',
      formulaValue,
      details,
      accent: 'teal',
    };
  }

  // kind === 'tax'
  const taxMode = resolveEmployeeTaxMode(emp);
  const legalReference =
    'قانون ضريبة الدخل العراقي رقم (113) لسنة 1982 المعدّل بأمر سلطة الائتلاف (49) لسنة 2004';

  let rateBadge = 'شرائح تصاعدية (3% - 15%)';
  let summary = '';
  let formulaValue = '';

  if (taxMode === 'exempt') {
    rateBadge = 'معفى (0%)';
    summary = 'الموظف معفى حالياً من استقطاع ضريبة الدخل الشهرية.';
    formulaValue = 'الضريبة الشهرية = 0 د.ع';
  } else if (taxMode === 'custom') {
    if (emp.customTaxAmount !== undefined && emp.customTaxAmount >= 0) {
      rateBadge = 'مبلغ مقطوع مخصص';
      summary = 'تم اعتماد مبلغ ضريبة الدخل المقطوع كما ورد في قسيمة الراتب أو الإدخال اليدوي.';
      formulaValue = `مبلغ مقطوع شهرياً = ${formatIQD(breakdown.incomeTaxAmount)}`;
    } else {
      const rate = emp.taxRate || 0;
      rateBadge = `نسبة مخصصة (${rate}%)`;
      summary = 'تُحتسب الضريبة كنسبة مخصصة مباشرة من الراتب الإجمالي.';
      formulaValue = `${formatIQD(breakdown.grossSalary)} × ${rate}% = ${formatIQD(
        breakdown.incomeTaxAmount
      )}`;
    }
  } else if (taxMode === 'simplified_3_percent') {
    rateBadge = '3% مبسّطة فوق 500 ألف';
    summary =
      'تُحسب الضريبة بنسبة 3% على صافي الراتب بعد طرح التقاعد والحماية الاجتماعية وحد الإعفاء البالغ 500,000 د.ع شهرياً.';
    const taxableMonthly = Math.max(
      0,
      breakdown.grossSalary -
        breakdown.retirementDeductionAmount -
        breakdown.socialProtectionDeductionAmount -
        500000
    );
    formulaValue = `${formatIQD(taxableMonthly)} × 3% = ${formatIQD(
      breakdown.incomeTaxAmount
    )}`;
  } else {
    const isGross = taxMode === 'iraqi_brackets_gross';
    rateBadge = isGross ? 'شرائح 3%-15% (الراتب الكلي)' : 'شرائح 3%-15% (الاسمي فقط)';
    summary = isGross
      ? 'تُحسب الضريبة وفق الشرائح التصاعدية السنوية على الراتب الإجمالي (الاسمي + المخصصات) بعد تنزيل التقاعد والحماية والسماح القانوني.'
      : 'تُحسب الضريبة وفق الشرائح التصاعدية السنوية على الراتب الاسمي فقط (المخصصات معفاة) بعد تنزيل التقاعد والحماية والسماح القانوني.';

    const baseBeforeAllowance = isGross
      ? breakdown.grossSalary
      : breakdown.effectiveBaseSalary;
    const monthlyNetBeforeAllowance = Math.max(
      0,
      baseBeforeAllowance -
        breakdown.retirementDeductionAmount -
        breakdown.socialProtectionDeductionAmount
    );
    formulaValue = `السنوي (${formatIQD(
      monthlyNetBeforeAllowance * 12
    )}) - السماح (${formatIQD(
      breakdown.annualLegalTaxAllowance
    )}) = وعاء ${formatIQD(breakdown.annualTaxableIncome)} ⇐ ${formatIQD(
      breakdown.incomeTaxAmount
    )}/شهر`;
  }

  const details = [
    'السماح السنوي: 2,500,000 د.ع للأعزب (أو الزوج الموظف)، 4,500,000 د.ع للمتزوج + 200,000 د.ع لكل طفل.',
    'الشرائح السنوية: 3% (حتى 250 ألف) • 5% (حتى 500 ألف) • 10% (حتى مليون) • 15% (ما زاد على المليون).',
    'الضريبة الشهرية = الضريبة السنوية المستحقة ÷ 12 شهراً.',
  ];

  return {
    kind,
    title: 'ضريبة الدخل العراقية',
    legalReference,
    rateBadge,
    summary,
    formulaLabel: 'الوعاء والحساب الفعلي',
    formulaValue,
    details,
    accent: 'amber',
  };
}

export function getSummaryDeductionTooltip(
  kind: StatutoryDeductionKind,
  summary: PayrollSummary
): DeductionTooltipData {
  if (kind === 'retirement') {
    return {
      kind,
      title: 'إجمالي التوقيفات التقاعدية',
      legalReference: 'قانون التقاعد الموحد رقم (9) لسنة 2014 وقانون الضمان (18) لسنة 2023',
      rateBadge: '10% حكومي • 5% خاص',
      summary:
        'استقطاع شهري إلزامي يُحسب من الراتب الاسمي لتمويل الحقوق التقاعدية، ويُنزّل من الوعاء الضريبي.',
      formulaLabel: 'مجموع استقطاع التقاعد في الكشف',
      formulaValue: `${formatIQD(summary.totalRetirementDeductions)} شهرياً لـ ${summary.totalEmployees} موظف`,
      details: [
        'موظفو الملاك الحكومي: 10% من الراتب الاسمي (+15% مساهمة الدائرة).',
        'عقود القطاع الخاص: 5% من الأجر (+12% مساهمة صاحب العمل).',
      ],
      accent: 'indigo',
    };
  }

  if (kind === 'social_protection') {
    return {
      kind,
      title: 'إجمالي الحماية الاجتماعية',
      legalReference: 'قانون الحماية الاجتماعية رقم (11) لسنة 2014',
      rateBadge: '0.25% من الراتب الاسمي',
      summary:
        'استقطاع ربع بالمئة (0.25%) من الراتب الاسمي لموظفي الدولة لصالح صندوق شبكة الحماية الاجتماعية.',
      formulaLabel: 'مجموع الحماية الاجتماعية في الكشف',
      formulaValue: `${formatIQD(summary.totalSocialProtectionDeductions)} شهرياً`,
      details: [
        'يُحسب على الراتب الاسمي فقط لموظفي الدولة والقطاع العام.',
        'يُستثنى القطاع الخاص افتراضياً ويُنزّل من الوعاء الضريبي.',
      ],
      accent: 'teal',
    };
  }

  return {
    kind,
    title: 'إجمالي ضريبة الدخل',
    legalReference: 'قانون ضريبة الدخل رقم (113) لسنة 1982 المعدّل بأمر (49) لسنة 2004',
    rateBadge: 'شرائح 3% - 15%',
    summary:
      'ضريبة دخل شهرية تُحسب بعد تنزيل التقاعد والحماية الاجتماعية والسماح القانوني العائلي السنوي.',
    formulaLabel: 'مجموع ضريبة الدخل في الكشف',
    formulaValue: `${formatIQD(summary.totalTaxDeductions)} شهرياً`,
    details: [
      'السماح القانوني: 2.5 مليون للأعزب، 4.5 مليون للمتزوج + 200 ألف لكل طفل سنوياً.',
      'الشرائح السنوية: 3% حتى 250 ألف • 5% حتى 500 ألف • 10% حتى مليون • 15% لما زاد.',
    ],
    accent: 'amber',
  };
}
