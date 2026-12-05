import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateEmployeeSalary,
  getGovernmentBaseSalary,
  tafqeetIraqiDinar,
  calculatePayrollSummary,
  getAnnualLegalTaxAllowance,
  calculateAnnualIraqiProgressiveTax,
  addMonthsToISODate,
  addDaysToISODate,
  formatArabicServiceDuration,
  formatISODateDDMMYYYY,
  calculateCareerProgression,
  resolveAutomaticCareerAdvancement,
  applyAutoAdvancementToEmployee,
  evaluateThanksLetterSuggestion,
  IRAQI_SALARY_GRADES,
  INITIAL_SAMPLE_EMPLOYEES,
} from './salary';
import {
  buildCareerAlertNotificationPayload,
  dispatchCareerAlertNotification,
} from './notifications';
import {
  getEmployeeDeductionTooltip,
  getSummaryDeductionTooltip,
} from './deductionTooltips';
import {
  buildEmployeeCareerAlertKey,
  buildEmployeeCareerWhatsAppMessage,
  buildEmployeeMonthlyKey,
  buildEmployeeMonthlyWhatsAppMessage,
  buildWhatsAppDeepLink,
  buildWhatsAppPayrollMessage,
  evaluatePendingAutoDispatches,
  filterAdvanceCareerAlerts,
  isMonthlyAutoSummaryDue,
  isMonthlyScheduleDayReached,
  isValidEmailAddress,
  isValidWebhookUrl,
  normalizeWhatsAppNumber,
} from './deliveryAlerts';
import { DEFAULT_DELIVERY_PREFERENCES } from '../types/delivery';
import { EmployeeSalaryInput } from '../types/salary';

test('Iraqi Civil Service Salary Scale matches all 10 grades and 11 stages', () => {
  // Grade 1 base is 910,000 IQD with 20,000 annual increment -> Stage 11 = 1,110,000
  assert.equal(getGovernmentBaseSalary(1, 1), 910000);
  assert.equal(getGovernmentBaseSalary(1, 4), 970000);
  assert.equal(getGovernmentBaseSalary(1, 11), 1110000);

  // Verify Stage 1 and Stage 11 and increment across all 10 grades
  const expectedStage1: Record<number, number> = {
    1: 910000,
    2: 723000,
    3: 600000,
    4: 509000,
    5: 429000,
    6: 362000,
    7: 296000,
    8: 260000,
    9: 210000,
    10: 170000,
  };
  const expectedStage11: Record<number, number> = {
    1: 1110000,
    2: 893000,
    3: 700000,
    4: 589000,
    5: 489000,
    6: 422000,
    7: 356000,
    8: 290000,
    9: 240000,
    10: 200000,
  };
  const expectedIncrements: Record<number, number> = {
    1: 20000,
    2: 17000,
    3: 10000,
    4: 8000,
    5: 6000,
    6: 6000,
    7: 6000,
    8: 3000,
    9: 3000,
    10: 3000,
  };
  for (let g = 1; g <= 10; g++) {
    assert.equal(getGovernmentBaseSalary(g, 1), expectedStage1[g]);
    assert.equal(getGovernmentBaseSalary(g, 11), expectedStage11[g]);
    assert.equal(IRAQI_SALARY_GRADES[g].increment, expectedIncrements[g]);
  }
  assert.equal(IRAQI_SALARY_GRADES[1].promotionYears, null);
  assert.equal(IRAQI_SALARY_GRADES[2].promotionYears, 5);
  assert.equal(IRAQI_SALARY_GRADES[3].promotionYears, 5);
  assert.equal(IRAQI_SALARY_GRADES[4].promotionYears, 5);
  assert.equal(IRAQI_SALARY_GRADES[5].promotionYears, 5);
  assert.equal(IRAQI_SALARY_GRADES[6].promotionYears, 4);
  assert.equal(IRAQI_SALARY_GRADES[7].promotionYears, 4);
  assert.equal(IRAQI_SALARY_GRADES[8].promotionYears, 4);
  assert.equal(IRAQI_SALARY_GRADES[9].promotionYears, 4);
  assert.equal(IRAQI_SALARY_GRADES[10].promotionYears, 4);
});

test('Iraqi Civil Service Salary Scale: Grade 7, Stage 2', () => {
  // Grade 7 base is 296,000 IQD with 6,000 increment
  const base = getGovernmentBaseSalary(7, 2);
  assert.equal(base, 296000 + 6000); // 302,000
});

test('calculateEmployeeSalary computes Iraqi allowances and deductions accurately', () => {
  const employee: EmployeeSalaryInput = {
    id: 'test-1',
    name: 'علي حسن',
    department: 'الهندسة',
    jobTitle: 'مهندس',
    employmentType: 'government',
    grade: 6, // Base: 362,000, Increment: 6,000
    stage: 1, // 362,000
    educationDegree: 'bachelor', // 45% of 362,000 = 162,900
    maritalStatus: 'married', // 50,000
    childrenCount: 2, // 2 * 10,000 = 20,000
    positionPercentage: 0,
    hazardPercentage: 30, // 30% of 362,000 = 108,600
    transportAllowance: 30000,
    specialBonusAllowance: 0,
    otherAllowances: 0,
    retirementRate: 10, // 10% of 362,000 = 36,200
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 5000,
    otherDeductions: 0,
  };

  const result = calculateEmployeeSalary(employee);

  assert.equal(result.effectiveBaseSalary, 362000);
  assert.equal(result.degreeAllowanceAmount, 162900);
  assert.equal(result.maritalAllowanceAmount, 50000);
  assert.equal(result.childrenAllowanceAmount, 20000);
  assert.equal(result.hazardAllowanceAmount, 108600);
  assert.equal(result.transportAllowanceAmount, 30000);

  const expectedTotalAllowances = 162900 + 50000 + 20000 + 108600 + 30000; // 371,500
  assert.equal(result.totalAllowances, expectedTotalAllowances);

  const expectedGross = 362000 + expectedTotalAllowances; // 733,500
  assert.equal(result.grossSalary, expectedGross);

  assert.equal(result.retirementDeductionAmount, 36200); // 10% of 362,000
  assert.equal(result.syndicateDeductionAmount, 5000);

  // Total deductions must include retirement + syndicate + tax (if any)
  assert.equal(result.totalDeductions >= 41200, true);
  assert.equal(result.netSalary, result.grossSalary - result.totalDeductions);
  assert.equal(typeof result.netSalaryWords, 'string');
});

test('Arabic Tafqeet correctly formats Iraqi Dinars in words', () => {
  const text1 = tafqeetIraqiDinar(1250000);
  assert.equal(text1.includes('مليون'), true);
  assert.equal(text1.includes('مئتان'), true);
  assert.equal(text1.includes('خمسون'), true);
  assert.equal(text1.includes('ألف'), true);
  assert.equal(text1.includes('دينار عراقي لا غير'), true);

  const textZero = tafqeetIraqiDinar(0);
  assert.equal(textZero, 'صفر دينار عراقي');
});

test('calculatePayrollSummary calculates correct aggregate totals', () => {
  const emp1 = calculateEmployeeSalary({
    id: '1',
    name: 'م 1',
    department: 'أ',
    jobTitle: 'ع',
    employmentType: 'private',
    customBaseSalary: 600000,
    educationDegree: 'none',
    maritalStatus: 'single',
    childrenCount: 0,
    transportAllowance: 0,
    otherAllowances: 0,
    retirementRate: 5,
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
  });

  const emp2 = calculateEmployeeSalary({
    id: '2',
    name: 'م 2',
    department: 'ب',
    jobTitle: 'غ',
    employmentType: 'private',
    customBaseSalary: 800000,
    educationDegree: 'none',
    maritalStatus: 'single',
    childrenCount: 0,
    transportAllowance: 0,
    otherAllowances: 0,
    retirementRate: 5,
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
  });

  const summary = calculatePayrollSummary([emp1, emp2]);
  assert.equal(summary.totalEmployees, 2);
  assert.equal(summary.totalBaseSalaries, 1400000);
  assert.equal(summary.totalNetSalaries, emp1.netSalary + emp2.netSalary);
});

test('Social Protection (0.25%) and Iraqi Progressive Income Tax calculation modes', () => {
  assert.equal(getAnnualLegalTaxAllowance('single', 0), 2500000);
  assert.equal(getAnnualLegalTaxAllowance('married', 2), 4900000);
  assert.equal(getAnnualLegalTaxAllowance('married_spouse_works', 1), 2700000);

  // 758,400 annual taxable -> 250k*3% + 250k*5% + 258.4k*10% = 45,840 -> / 12 = 3,820
  assert.equal(Math.round(calculateAnnualIraqiProgressiveTax(758400) / 12), 3820);

  const grade7Stage4Base: EmployeeSalaryInput = {
    id: 'test-g7s4',
    name: 'موظف اختبار',
    department: 'المالية',
    jobTitle: 'محاسب',
    employmentType: 'government',
    grade: 7,
    stage: 4, // 314,000
    educationDegree: 'bachelor', // 141,300
    maritalStatus: 'single',
    childrenCount: 0,
    hazardPercentage: 80, // 251,200
    transportAllowance: 0,
    otherAllowances: 0,
    retirementRate: 10, // 31,400
    socialProtectionRate: 0.25, // 785
    taxCalculationMode: 'iraqi_brackets_base',
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
  };

  const baseModeRes = calculateEmployeeSalary(grade7Stage4Base);
  assert.equal(baseModeRes.effectiveBaseSalary, 314000);
  assert.equal(baseModeRes.retirementDeductionAmount, 31400);
  assert.equal(baseModeRes.socialProtectionDeductionAmount, 785);
  assert.equal(baseModeRes.annualLegalTaxAllowance, 2500000);
  assert.equal(baseModeRes.incomeTaxAmount, 4848);

  const customModeRes = calculateEmployeeSalary({
    ...grade7Stage4Base,
    taxCalculationMode: 'custom',
    customTaxAmount: 3820,
  });
  assert.equal(customModeRes.incomeTaxAmount, 3820);
  assert.equal(customModeRes.totalDeductions, 31400 + 785 + 3820);

  const exemptModeRes = calculateEmployeeSalary({
    ...grade7Stage4Base,
    taxCalculationMode: 'exempt',
  });
  assert.equal(exemptModeRes.incomeTaxAmount, 0);
});

test('Career Progression, Thanks Letters credit, and 3-month red alert threshold', () => {
  // Month-end clamping
  assert.equal(addMonthsToISODate('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonthsToISODate('2026-03-15', 10), '2027-01-15');

  const empBase: EmployeeSalaryInput = {
    id: 'career-1',
    name: 'موظف علاوة',
    department: 'المالية',
    jobTitle: 'محاسب',
    employmentType: 'government',
    grade: 7, // promotionYears = 4 (48 months)
    stage: 4,
    educationDegree: 'bachelor',
    maritalStatus: 'single',
    childrenCount: 0,
    transportAllowance: 0,
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
    lastIncrementDate: '2026-03-15',
    lastPromotionDate: '2023-03-15',
    thanksLettersCount: 2, // 2 months credit
    pmThanksLettersCount: 0,
  };

  // Ref date 2026-11-15:
  // Next increment: 2026-03-15 + (12 - 2 = 10 months) = 2027-01-15 -> 2 months remaining (Red alert!)
  // Next promotion: 2023-03-15 + (48 - 2 = 46 months) = 2027-01-15 -> 2 months remaining (Red alert!)
  const resAlert = calculateCareerProgression(empBase, '2026-11-15');
  assert.equal(resAlert.totalThanksCreditMonths, 2);
  assert.equal(resAlert.nextIncrement.dueDate, '2027-01-15');
  assert.equal(resAlert.nextIncrement.monthsRemaining, 2);
  assert.equal(resAlert.nextIncrement.isAlert, true);
  assert.equal(resAlert.nextPromotion.dueDate, '2027-01-15');
  assert.equal(resAlert.nextPromotion.monthsRemaining, 2);
  assert.equal(resAlert.nextPromotion.isAlert, true);
  assert.equal(resAlert.hasAnyRedAlert, true);

  // Earlier ref date 2026-06-15 -> 7 months remaining (No red alert)
  const resNoAlert = calculateCareerProgression(empBase, '2026-06-15');
  assert.equal(resNoAlert.nextIncrement.monthsRemaining, 7);
  assert.equal(resNoAlert.nextIncrement.isAlert, false);
  assert.equal(resNoAlert.hasAnyRedAlert, false);

  // PM thanks letter (6 months credit) + 1 normal = 7 months credit
  const resPmThanks = calculateCareerProgression(
    { ...empBase, thanksLettersCount: 1, pmThanksLettersCount: 1 },
    '2026-11-15'
  );
  assert.equal(resPmThanks.totalThanksCreditMonths, 7);
  assert.equal(resPmThanks.nextIncrement.dueDate, '2026-08-15'); // Overdue relative to 2026-11-15
  assert.equal(resPmThanks.nextIncrement.isDueOrOverdue, true);
  assert.equal(resPmThanks.nextIncrement.isAlert, true);
});

test('Thanks letter > 1 year suggestion evaluates elapsed duration accurately', () => {
  const baseEmp: EmployeeSalaryInput = {
    id: 'thanks-1',
    name: 'موظف شكر',
    department: 'الإدارة',
    jobTitle: 'ملاحظ',
    employmentType: 'government',
    grade: 6,
    stage: 1,
    educationDegree: 'bachelor',
    maritalStatus: 'single',
    childrenCount: 0,
    transportAllowance: 0,
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
    thanksLettersCount: 1,
    pmThanksLettersCount: 0,
    lastThanksLetterDate: '2025-10-01',
  };

  // More than 1 year passed (2025-10-01 -> 2026-11-19 = 13 months)
  const overOneYear = evaluateThanksLetterSuggestion(baseEmp, '2026-11-19');
  assert.equal(overOneYear.shouldSuggestNewThanks, true);
  assert.equal(overOneYear.lastAddedDate, '2025-10-01');
  assert.equal(overOneYear.monthsSinceLastAdded, 13);

  // Exactly 1 year is not > 1 year yet
  const exactlyOneYear = evaluateThanksLetterSuggestion(baseEmp, '2026-10-01');
  assert.equal(exactlyOneYear.shouldSuggestNewThanks, false);

  // Under 1 year
  const underOneYear = evaluateThanksLetterSuggestion(
    { ...baseEmp, lastThanksLetterDate: '2026-05-10' },
    '2026-11-19'
  );
  assert.equal(underOneYear.shouldSuggestNewThanks, false);
  assert.equal(underOneYear.monthsSinceLastAdded, 6);

  // No date at all -> helpful hint without false suggestion
  const emptyDates = evaluateThanksLetterSuggestion(
    { ...baseEmp, thanksLettersCount: 0, lastThanksLetterDate: '' },
    '2026-11-19'
  );
  assert.equal(emptyDates.shouldSuggestNewThanks, false);
  assert.equal(emptyDates.lastAddedDate, null);
});

test('Browser Notification payload and dispatcher handle upcoming career alerts accurately', () => {
  const alerted = INITIAL_SAMPLE_EMPLOYEES.map((e) =>
    calculateEmployeeSalary(e, '2026-11-19')
  ).filter((b) => b.careerProgression.hasAnyRedAlert);

  assert.equal(alerted.length, 3);

  const emptyPayload = buildCareerAlertNotificationPayload([]);
  assert.equal(emptyPayload, null);

  const payload = buildCareerAlertNotificationPayload(alerted);
  assert.ok(payload);
  assert.equal(payload.alertedCount, 3);
  assert.equal(payload.title, 'تنبيه استحقاقات قريبة (3 موظفين)');
  assert.equal(payload.body.includes('أحمد علي حسن الشمري'), true);
  assert.equal(payload.body.includes('زينب كاظم جواد العبيدي'), true);
  assert.equal(payload.body.includes('كرار جاسم محمد التميمي'), true);

  // When permission is denied
  const DeniedCtor = class {
    static permission = 'denied' as NotificationPermission;
  } as unknown as typeof Notification;
  const deniedRes = dispatchCareerAlertNotification(alerted, { notificationCtor: DeniedCtor });
  assert.equal(deniedRes.sent, false);
  assert.equal(deniedRes.reason, 'permission_denied');

  // When permission is granted
  const created: Array<{ title: string; options?: NotificationOptions }> = [];
  const GrantedCtor = class {
    static permission = 'granted' as NotificationPermission;
    onclick: (() => void) | null = null;
    close() {}
    constructor(title: string, options?: NotificationOptions) {
      created.push({ title, options });
    }
  } as unknown as typeof Notification;

  const sentRes = dispatchCareerAlertNotification(alerted, { notificationCtor: GrantedCtor });
  assert.equal(sentRes.sent, true);
  assert.equal(sentRes.reason, 'sent');
  assert.equal(created.length, 1);
  assert.equal(created[0].title, payload.title);
  assert.equal(created[0].options?.dir, 'rtl');
  assert.equal(created[0].options?.lang, 'ar');
});

test('Stage-aware career progression avoids 54-month distortion in Grade 5 Stage 5', () => {
  const grade5Stage5Base: EmployeeSalaryInput = {
    id: 'g5s5',
    name: 'موظف درجة خامسة مرحلة خامسة',
    department: 'الإدارة',
    jobTitle: 'ملاحظ',
    employmentType: 'government',
    grade: 5, // promotionYears = 5 (60 months)
    stage: 5, // 4 completed years (48 months) in grade 5
    educationDegree: 'bachelor',
    maritalStatus: 'single',
    childrenCount: 0,
    transportAllowance: 0,
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
    lastIncrementDate: '2026-05-26', // reached stage 5 six months ago
    lastPromotionDate: '2026-11-26', // mistakenly set to today
    thanksLettersCount: 0,
    pmThanksLettersCount: 1, // 6 months credit
  };

  // With 4 years prior stages (2022-05-26) + 60m - 6m thanks = 2026-11-26 -> due today!
  const resWithIncrement = calculateCareerProgression(grade5Stage5Base, '2026-11-26');
  assert.equal(resWithIncrement.isPromotionEstimatedFromStage, true);
  assert.equal(resWithIncrement.nextPromotion.dueDate, '2026-11-26');
  assert.equal(resWithIncrement.nextPromotion.isDueOrOverdue, true);
  assert.equal(resWithIncrement.nextPromotion.isAlert, true);

  // Without lastPromotionDate at all, estimates from lastIncrementDate + stage
  const resNoPromoDate = calculateCareerProgression(
    { ...grade5Stage5Base, lastPromotionDate: '', pmThanksLettersCount: 0 },
    '2026-11-26'
  );
  assert.equal(resNoPromoDate.isPromotionEstimatedFromStage, true);
  assert.equal(resNoPromoDate.nextPromotion.dueDate, '2027-05-26');
  assert.equal(resNoPromoDate.nextPromotion.monthsRemaining, 6);
});

test('Deduction tooltips provide accurate Iraqi legal references, percentages, and formulas', () => {
  const govBreakdown = calculateEmployeeSalary(INITIAL_SAMPLE_EMPLOYEES[0]);
  const retirementTip = getEmployeeDeductionTooltip('retirement', govBreakdown);
  assert.equal(retirementTip.legalReference.includes('9'), true);
  assert.equal(retirementTip.rateBadge.includes('10%'), true);
  assert.equal(retirementTip.formulaValue.includes('10%'), true);

  const socialTip = getEmployeeDeductionTooltip('social_protection', govBreakdown);
  assert.equal(socialTip.legalReference.includes('11'), true);
  assert.equal(socialTip.rateBadge.includes('0.25%'), true);

  const taxTip = getEmployeeDeductionTooltip('tax', govBreakdown);
  assert.equal(taxTip.legalReference.includes('113'), true);
  assert.equal(taxTip.details.some((d) => d.includes('2,500,000')), true);

  const privateBreakdown = calculateEmployeeSalary(INITIAL_SAMPLE_EMPLOYEES[3]);
  const privateRetTip = getEmployeeDeductionTooltip('retirement', privateBreakdown);
  assert.equal(privateRetTip.legalReference.includes('18'), true);
  assert.equal(privateRetTip.rateBadge.includes('5%'), true);

  const summary = calculatePayrollSummary([govBreakdown, privateBreakdown]);
  const summaryTaxTip = getSummaryDeductionTooltip('tax', summary);
  assert.equal(summaryTaxTip.rateBadge.includes('3% - 15%'), true);
  assert.equal(summaryTaxTip.formulaValue.includes('د.ع'), true);
});

test('Delivery alerts, monthly PDF trigger, and WhatsApp linking helpers work accurately', () => {
  const breakdowns = INITIAL_SAMPLE_EMPLOYEES.map((e) =>
    calculateEmployeeSalary(e, '2026-11-19')
  );
  const summary = calculatePayrollSummary(breakdowns, '2026-11');

  const alerts3Months = filterAdvanceCareerAlerts(breakdowns, 3);
  assert.equal(alerts3Months.length, 3);

  const alerts1Month = filterAdvanceCareerAlerts(breakdowns, 1);
  assert.equal(alerts1Month.length >= 2, true);

  assert.equal(isValidEmailAddress('aafa199070@gmail.com'), true);
  assert.equal(isValidEmailAddress('invalid-email'), false);

  assert.equal(
    isMonthlyAutoSummaryDue(
      {
        ...DEFAULT_DELIVERY_PREFERENCES,
        emailEnabled: true,
        recipientEmail: 'user@example.com',
        monthlySendDay: 25,
      },
      '2026-11',
      '2026-11-26'
    ),
    true
  );

  assert.equal(
    isMonthlyAutoSummaryDue(
      {
        ...DEFAULT_DELIVERY_PREFERENCES,
        emailEnabled: true,
        recipientEmail: 'user@example.com',
        monthlySendDay: 25,
        lastSentMonth: '2026-11',
      },
      '2026-11',
      '2026-11-26'
    ),
    false
  );

  // WhatsApp Iraqi local & international normalization
  assert.equal(normalizeWhatsAppNumber('07701234567'), '9647701234567');
  assert.equal(normalizeWhatsAppNumber('+964 780 123 4567'), '9647801234567');
  assert.equal(normalizeWhatsAppNumber('123'), '');

  const waMsg = buildWhatsAppPayrollMessage(
    summary,
    breakdowns,
    'تشرين الثاني 2026',
    alerts3Months,
    true
  );
  assert.equal(waMsg.includes('صافي الرواتب المستحقة للصرف'), true);
  assert.equal(waMsg.includes('أحمد علي حسن الشمري'), true);

  const waLink = buildWhatsAppDeepLink('9647701234567', waMsg);
  assert.equal(waLink.startsWith('https://wa.me/9647701234567?text='), true);
});

test('Global defaultAlertMonths and per-employee customAlertMonths customize advance alert thresholds', () => {
  // Reference date: 2026-11-15
  // Last increment: 2026-02-15 -> next increment: 2027-02-15 (3 months remaining)
  const empDueIn3Months: EmployeeSalaryInput = {
    id: 'custom-alert-1',
    name: 'موظف 3 أشهر',
    department: 'الإدارة',
    jobTitle: 'محاسب',
    employmentType: 'government',
    grade: 7,
    stage: 1,
    educationDegree: 'bachelor',
    maritalStatus: 'single',
    childrenCount: 0,
    transportAllowance: 0,
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
    lastIncrementDate: '2026-02-15',
    lastPromotionDate: '2026-02-15',
  };

  // Default 3 months -> triggers red alert
  const resDefault3 = calculateEmployeeSalary(empDueIn3Months, '2026-11-15', 3);
  assert.equal(resDefault3.careerProgression.alertThresholdMonths, 3);
  assert.equal(resDefault3.careerProgression.isCustomAlertThreshold, false);
  assert.equal(resDefault3.careerProgression.nextIncrement.isAlert, true);
  assert.equal(resDefault3.careerProgression.hasAnyRedAlert, true);

  // Global default set to 2 months -> does NOT trigger alert at 3 months remaining
  const resDefault2 = calculateEmployeeSalary(empDueIn3Months, '2026-11-15', 2);
  assert.equal(resDefault2.careerProgression.alertThresholdMonths, 2);
  assert.equal(resDefault2.careerProgression.nextIncrement.isAlert, false);
  assert.equal(resDefault2.careerProgression.hasAnyRedAlert, false);

  // Employee with customAlertMonths=4 overrides global default=2 -> triggers alert!
  const empCustom4 = { ...empDueIn3Months, id: 'custom-alert-2', customAlertMonths: 4 };
  const resCustom4 = calculateEmployeeSalary(empCustom4, '2026-11-15', 2);
  assert.equal(resCustom4.careerProgression.alertThresholdMonths, 4);
  assert.equal(resCustom4.careerProgression.isCustomAlertThreshold, true);
  assert.equal(resCustom4.careerProgression.nextIncrement.isAlert, true);
  assert.equal(resCustom4.careerProgression.hasAnyRedAlert, true);

  // Employee with customAlertMonths=2 overrides global default=3 -> disables alert at 3 months remaining
  const empCustom2 = { ...empDueIn3Months, id: 'custom-alert-3', customAlertMonths: 2 };
  const resCustom2 = calculateEmployeeSalary(empCustom2, '2026-11-15', 3);
  assert.equal(resCustom2.careerProgression.alertThresholdMonths, 2);
  assert.equal(resCustom2.careerProgression.isCustomAlertThreshold, true);
  assert.equal(resCustom2.careerProgression.nextIncrement.isAlert, false);
  assert.equal(resCustom2.careerProgression.hasAnyRedAlert, false);

  // filterAdvanceCareerAlerts respects per-employee customAlertMonths over global default
  const emp5MonthsOut: EmployeeSalaryInput = {
    ...empDueIn3Months,
    id: 'custom-alert-5m',
    name: 'موظف 5 أشهر',
    lastIncrementDate: '2026-04-15', // due 2027-04-15 -> 5 months out
    lastPromotionDate: '2026-04-15',
    customAlertMonths: 6,
  };
  const b5 = calculateEmployeeSalary(emp5MonthsOut, '2026-11-15', 2);
  const b2 = calculateEmployeeSalary(empCustom2, '2026-11-15', 2);
  const filtered = filterAdvanceCareerAlerts([b5, b2], 2);
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].breakdown.employee.id, 'custom-alert-5m');
});

test('Stage 2+ automatically adjusts when lastPromotionDate equals lastIncrementDate', () => {
  const empStage2SameDate: EmployeeSalaryInput = {
    id: 'stage2-same-date',
    name: 'موظف مرحلة 2',
    department: 'الإدارة',
    jobTitle: 'كاتب',
    employmentType: 'government',
    grade: 7, // promotionYears = 4 (48 months)
    stage: 2, // 1 prior year in grade
    educationDegree: 'bachelor',
    maritalStatus: 'single',
    childrenCount: 0,
    transportAllowance: 0,
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
    lastIncrementDate: '2026-06-01',
    lastPromotionDate: '2026-06-01',
  };

  const res = calculateCareerProgression(empStage2SameDate, '2026-11-28');
  assert.equal(res.isPromotionEstimatedFromStage, true);
  // Prior 1 year (2025-06-01) + 4 years (48m) = 2029-06-01 (not 2030-06-01)
  assert.equal(res.nextPromotion.dueDate, '2029-06-01');
  assert.equal(res.nextIncrement.dueDate, '2027-06-01');
});

test('Added contract service (years, months, days) adjusts increment & promotion due dates accurately', () => {
  assert.equal(addDaysToISODate('2026-03-01', -10), '2026-02-19');
  assert.equal(addDaysToISODate('2026-03-01', 10), '2026-03-11');
  assert.equal(formatArabicServiceDuration(2, 3, 10), 'سنتان و3 أشهر و10 أيام');

  const baseEmp: EmployeeSalaryInput = {
    id: 'contract-svc-1',
    name: 'موظف خدمة عقدية',
    department: 'الإدارة',
    jobTitle: 'ملاحظ',
    employmentType: 'government',
    grade: 7, // 4 years (48m) promotion
    stage: 1,
    educationDegree: 'bachelor',
    maritalStatus: 'single',
    childrenCount: 0,
    transportAllowance: 0,
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
    lastIncrementDate: '2026-06-01',
    lastPromotionDate: '2026-06-01',
    addedServiceYears: 2,
    addedServiceMonths: 3,
    addedServiceDays: 10,
    addedServiceScope: 'both',
    addedServiceDirection: 'advance',
    addedServiceType: 'خدمة عقدية',
  };

  // Promotion base: 2026-06-01 + 48m = 2030-06-01 -> minus 2y3m = 2028-03-01 -> minus 10d = 2028-02-20 (2028 is leap year!)
  // Increment base: 2026-06-01 + 12m = 2027-06-01 -> minus 2y3m = 2025-03-01 -> minus 10d = 2025-02-19
  const resBoth = calculateCareerProgression(baseEmp, '2026-11-28');
  assert.equal(resBoth.addedService.hasAddedService, true);
  assert.equal(resBoth.addedService.formattedDuration, 'سنتان و3 أشهر و10 أيام');
  assert.equal(resBoth.nextPromotion.dueDate, '2028-02-20');
  assert.equal(resBoth.nextIncrement.dueDate, '2025-02-19');
  assert.equal(resBoth.nextIncrement.isDueOrOverdue, true);

  // Scope: promotion_only leaves increment untouched
  const resPromoOnly = calculateCareerProgression(
    { ...baseEmp, addedServiceScope: 'promotion_only' },
    '2026-11-28'
  );
  assert.equal(resPromoOnly.nextPromotion.dueDate, '2028-02-20');
  assert.equal(resPromoOnly.nextIncrement.dueDate, '2027-06-01');

  // Direction: delay extends due dates by added years, months, days
  const resDelay = calculateCareerProgression(
    {
      ...baseEmp,
      addedServiceYears: 0,
      addedServiceMonths: 2,
      addedServiceDays: 15,
      addedServiceScope: 'both',
      addedServiceDirection: 'delay',
      addedServiceType: 'إجازة بدون راتب / تأخير',
    },
    '2026-11-28'
  );
  // Increment: 2027-06-01 + 2m = 2027-08-01 + 15d = 2027-08-16
  assert.equal(resDelay.nextIncrement.dueDate, '2027-08-16');
  // Promotion: 2030-06-01 + 2m = 2030-08-01 + 15d = 2030-08-16
  assert.equal(resDelay.nextPromotion.dueDate, '2030-08-16');
});

test('Automatic career advancement updates grade, stage, base salary, allowances, and dates when due', () => {
  // 1) Automatic annual stage increment: emp-5 (Grade 8 Stage 5, lastInc 2025-12-15, 2 thanks -> due 2026-10-15)
  const karrarBefore = calculateEmployeeSalary(INITIAL_SAMPLE_EMPLOYEES[4], '2026-10-14');
  assert.equal(karrarBefore.effectiveGrade, 8);
  assert.equal(karrarBefore.effectiveStage, 5);
  assert.equal(karrarBefore.effectiveBaseSalary, 272000);
  assert.equal(karrarBefore.autoAdvancement.hasAutoAdvanced, false);

  const karrAfter = calculateEmployeeSalary(INITIAL_SAMPLE_EMPLOYEES[4], '2026-11-28');
  assert.equal(karrAfter.autoAdvancement.hasAutoAdvanced, true);
  assert.equal(karrAfter.autoAdvancement.appliedIncrementsCount, 1);
  assert.equal(karrAfter.autoAdvancement.appliedPromotionsCount, 0);
  assert.equal(karrAfter.effectiveGrade, 8);
  assert.equal(karrAfter.effectiveStage, 6);
  assert.equal(karrAfter.effectiveBaseSalary, 275000);
  assert.equal(karrAfter.degreeAllowanceAmount, Math.round(275000 * 0.25));
  assert.equal(karrAfter.careerProgression.nextIncrement.dueDate, '2027-10-15');
  assert.equal(karrAfter.careerProgression.nextPromotion.dueDate, '2027-02-01');

  // 2) Automatic grade promotion: Grade 5 Stage 5 -> Grade 4 Stage 1 (453,000 -> 509,000)
  const promoEmp: EmployeeSalaryInput = {
    id: 'auto-promo-1',
    name: 'موظف ترفيع تلقائي',
    department: 'المالية',
    jobTitle: 'ملاحظ أول',
    employmentType: 'government',
    grade: 5,
    stage: 5, // 453,000
    educationDegree: 'bachelor', // 45%
    maritalStatus: 'single',
    childrenCount: 0,
    transportAllowance: 30000,
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
    lastIncrementDate: '2026-05-01',
    lastPromotionDate: '2021-11-01', // Grade 5 promotionYears=5 -> due 2026-11-01
    thanksLettersCount: 0,
    pmThanksLettersCount: 0,
  };

  const beforePromo = calculateEmployeeSalary(promoEmp, '2026-10-31');
  assert.equal(beforePromo.effectiveGrade, 5);
  assert.equal(beforePromo.effectiveStage, 5);
  assert.equal(beforePromo.effectiveBaseSalary, 453000);
  assert.equal(beforePromo.autoAdvancement.hasAutoAdvanced, false);

  const onPromo = calculateEmployeeSalary(promoEmp, '2026-11-28');
  assert.equal(onPromo.autoAdvancement.hasAutoAdvanced, true);
  assert.equal(onPromo.autoAdvancement.appliedPromotionsCount, 1);
  assert.equal(onPromo.effectiveGrade, 4);
  assert.equal(onPromo.effectiveStage, 1);
  assert.equal(onPromo.effectiveBaseSalary, 509000);
  assert.equal(onPromo.degreeAllowanceAmount, Math.round(509000 * 0.45));
  assert.equal(onPromo.retirementDeductionAmount, 50900);
  assert.equal(onPromo.careerProgression.nextIncrement.dueDate, '2027-11-01');
  assert.equal(onPromo.careerProgression.nextPromotion.dueDate, '2031-11-01');

  // 3) Multi-year added contract service steps chronologically through promotion & stages
  const contractEmp: EmployeeSalaryInput = {
    ...promoEmp,
    id: 'auto-contract-step',
    grade: 7, // 4y promotion (48m)
    stage: 1,
    lastIncrementDate: '2026-01-01',
    lastPromotionDate: '2026-01-01',
    addedServiceYears: 5,
    addedServiceMonths: 0,
    addedServiceDays: 0,
    addedServiceScope: 'both',
    addedServiceDirection: 'advance',
    addedServiceType: 'خدمة عقدية',
  };
  // Initial due: increment 2022-01-01, promotion 2025-01-01.
  // Chronology:
  // - 2022-01-01: inc G7/S1 -> G7/S2
  // - 2023-01-01: inc G7/S2 -> G7/S3
  // - 2024-01-01: inc G7/S3 -> G7/S4
  // - 2025-01-01: promo G7/S4 -> G6/S1 (credits consumed!)
  // - 2026-01-01: inc G6/S1 -> G6/S2
  const stepped = resolveAutomaticCareerAdvancement(contractEmp, '2026-11-28');
  assert.equal(stepped.autoAdvancement.hasAutoAdvanced, true);
  assert.equal(stepped.autoAdvancement.appliedPromotionsCount, 1);
  assert.equal(stepped.autoAdvancement.effectiveGrade, 6);
  assert.equal(stepped.autoAdvancement.effectiveStage, 2);
  assert.equal(stepped.autoAdvancement.effectiveBaseSalary, getGovernmentBaseSalary(6, 2));
  assert.equal(stepped.careerProgression.nextIncrement.dueDate, '2027-01-01');

  // 4) Ceiling at Grade 1 Stage 11 does not loop or overflow
  const ceilingEmp: EmployeeSalaryInput = {
    ...promoEmp,
    id: 'auto-ceiling',
    grade: 1,
    stage: 11,
    lastIncrementDate: '2020-01-01',
    lastPromotionDate: '2015-01-01',
  };
  const ceilingRes = calculateEmployeeSalary(ceilingEmp, '2026-11-28');
  assert.equal(ceilingRes.effectiveGrade, 1);
  assert.equal(ceilingRes.effectiveStage, 11);
  assert.equal(ceilingRes.autoAdvancement.hasAutoAdvanced, false);

  // 5) applyAutoAdvancementToEmployee commits grade/stage/dates cleanly
  const committed = applyAutoAdvancementToEmployee(promoEmp, '2026-11-28');
  assert.equal(committed.grade, 4);
  assert.equal(committed.stage, 1);
  assert.equal(committed.lastPromotionDate, '2026-11-01');
  assert.equal(committed.lastIncrementDate, '2026-11-01');

  // 6) DD/MM/YYYY display formatting
  assert.equal(formatISODateDDMMYYYY('2027-10-15'), '15/10/2027');
  assert.equal(formatISODateDDMMYYYY('2027-02-01'), '01/02/2027');
  assert.equal(formatISODateDDMMYYYY(null), '—');
});

test('Automated dispatch planner targets concerned employees & admin with channel deduplication', () => {
  const empDueSoon: EmployeeSalaryInput = {
    id: 'emp-auto-1',
    name: 'زهراء محمد علي',
    department: 'الموارد البشرية',
    jobTitle: 'ملاحظ',
    employmentType: 'government',
    grade: 7,
    stage: 2,
    educationDegree: 'bachelor',
    maritalStatus: 'single',
    childrenCount: 0,
    transportAllowance: 30000,
    otherAllowances: 0,
    retirementRate: 10,
    loansAndInstallments: 0,
    absenceDays: 0,
    punishmentDeductions: 0,
    syndicateOrClubDeductions: 0,
    otherDeductions: 0,
    lastIncrementDate: '2026-01-15', // next increment 2027-01-15 (within 2m from 2026-11-28)
    lastPromotionDate: '2025-01-15',
    email: 'zahraa@example.com',
    whatsappNumber: '07701234567',
    autoNotifyEnabled: true,
  };

  const empOptedOut: EmployeeSalaryInput = {
    ...empDueSoon,
    id: 'emp-auto-optout',
    name: 'موظف معطل الإرسال',
    email: 'optout@example.com',
    whatsappNumber: '07801234567',
    autoNotifyEnabled: false,
  };

  const b1 = calculateEmployeeSalary(empDueSoon, '2026-11-28', 3);
  const b2 = calculateEmployeeSalary(empOptedOut, '2026-11-28', 3);

  assert.equal(isValidWebhookUrl('https://hook.eu1.make.com/abc'), true);
  assert.equal(isValidWebhookUrl('ftp://bad.example.com'), false);
  assert.equal(isMonthlyScheduleDayReached(25, '2026-11', '2026-11-26'), true);
  assert.equal(isMonthlyScheduleDayReached(25, '2026-11', '2026-11-20'), false);

  const prefs = {
    ...DEFAULT_DELIVERY_PREFERENCES,
    autoDispatchAuthorized: true,
    emailEnabled: true,
    recipientEmail: 'hr@example.com',
    monthlySendDay: 25,
    webhookEnabled: true,
    webhookUrl: 'https://hook.eu1.make.com/payroll',
  };

  const plan = evaluatePendingAutoDispatches({
    prefs,
    breakdowns: [b1, b2],
    selectedMonth: '2026-11',
    referenceIsoDate: '2026-11-28',
  });

  assert.equal(plan.isMonthlyDayReached, true);
  assert.equal(plan.adminMonthlyEmailDue, true);
  assert.equal(plan.adminMonthlyWebhookDue, true);
  assert.equal(plan.employeeMonthlyEmailsDue.length, 1);
  assert.equal(plan.employeeMonthlyEmailsDue[0].id, 'emp-auto-1');
  assert.equal(plan.employeeMonthlyWebhooksDue.length, 1);
  assert.equal(plan.employeeCareerAlertEmailsDue.length, 1);
  assert.equal(plan.employeeCareerAlertWebhooksDue.length, 1);
  assert.equal(plan.adminCareerAlertsDue.length, 2); // Admin digest tracks both alerts unless admin disabled

  // Mark webhook as sent for emp-auto-1 career alert -> email must STILL remain due, webhook must NOT!
  const empCareerKey = `emp:${buildEmployeeCareerAlertKey(
    'emp-auto-1',
    'increment',
    b1.careerProgression.nextIncrement.dueDate,
    null
  )}`;
  const monthlyKey = buildEmployeeMonthlyKey('emp-auto-1', '2026-11');

  const planAfterWebhook = evaluatePendingAutoDispatches({
    prefs: {
      ...prefs,
      sentWebhookMonthlyMonth: '2026-11',
      sentEmployeeMonthlyKeys: { [`wh:${monthlyKey}`]: '2026-11-28T10:00:00Z' },
      sentCareerAlertKeys: { [`wh:${empCareerKey}`]: '2026-11-28T10:00:00Z' },
    },
    breakdowns: [b1, b2],
    selectedMonth: '2026-11',
    referenceIsoDate: '2026-11-28',
  });

  assert.equal(planAfterWebhook.adminMonthlyWebhookDue, false);
  assert.equal(planAfterWebhook.employeeMonthlyWebhooksDue.length, 0);
  assert.equal(planAfterWebhook.employeeCareerAlertWebhooksDue.length, 0);
  assert.equal(planAfterWebhook.employeeMonthlyEmailsDue.length, 1);
  assert.equal(planAfterWebhook.employeeCareerAlertEmailsDue.length, 1);

  // Employee WhatsApp alert & monthly messages include DD/MM/YYYY date and net salary
  const careerWa = buildEmployeeCareerWhatsAppMessage(plan.employeeCareerAlertsDue[0]);
  assert.equal(careerWa.includes('زهراء محمد علي'), true);
  assert.equal(careerWa.includes('15/01/2027'), true);

  const monthlyWa = buildEmployeeMonthlyWhatsAppMessage(b1, 'تشرين الثاني (نوفمبر) 2026');
  assert.equal(monthlyWa.includes('زهراء محمد علي'), true);
  assert.equal(monthlyWa.includes('صافي الراتب المستحق'), true);
});






