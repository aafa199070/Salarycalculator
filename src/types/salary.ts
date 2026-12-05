/**
 * Iraqi Salary and Payroll Types
 * نظام حساب الرواتب بالدينار العراقي
 */

export type EmploymentType = 'government' | 'private';

export type EducationDegree =
  | 'none'          // بدون شهادة / ابتدائية
  | 'intermediate'  // متوسطة (15%)
  | 'preparatory'   // إعدادية (25%)
  | 'diploma'       // دبلوم فني (35%)
  | 'bachelor'      // بكالوريوس (45%)
  | 'higher_diploma'// دبلوم عالي (65%)
  | 'master'        // ماجستير (75%)
  | 'doctorate';    // دكتوراه (100%)

export type MaritalStatus = 'single' | 'married' | 'married_spouse_works';

export type TaxCalculationMode =
  | 'iraqi_brackets_base'   // الشرائح التصاعدية العراقية (الراتب الاسمي فقط - المخصصات معفاة)
  | 'iraqi_brackets_gross'  // الشرائح التصاعدية العراقية (الراتب الكلي + المخصصات)
  | 'simplified_3_percent'  // التقدير المبسّط (3% لما زاد على 500,000 د.ع)
  | 'custom'                // مبلغ مقطوع مخصص أو نسبة مخصصة
  | 'exempt';               // معفى من ضريبة الدخل (0 د.ع)

export type AddedServiceScope = 'both' | 'promotion_only' | 'increment_only';
export type AddedServiceDirection = 'advance' | 'delay';

export interface IraqiSalaryGrade {
  grade: number;       // 1 - 10
  gradeName: string;   // e.g. "الدرجة الأولى"
  baseSalary: number;  // Initial base salary at stage 1 in IQD
  increment: number;   // Annual increment in IQD
  maxStage: number;    // Usually 11
  promotionYears: number | null; // عدد سنوات الترفيع (null للأولى، 5 للثانية-الخامسة، 4 للسادسة-العاشرة)
}

export interface EmployeeSalaryInput {
  id: string;
  name: string;
  employeeNumber?: string;
  department: string;
  jobTitle: string;
  employmentType: EmploymentType;
  
  // Government Grade & Stage (if government)
  grade?: number;       // 1-10
  stage?: number;       // 1-11
  
  // Custom base salary (for private sector or overridden)
  customBaseSalary?: number;

  // Allowances (المخصصات)
  educationDegree: EducationDegree;
  customDegreePercentage?: number;
  maritalStatus: MaritalStatus;
  childrenCount: number; // max 4 for 10,000 IQD per child
  
  positionPercentage?: number; // e.g. 20% for department head
  customPositionAmount?: number; // fixed amount in IQD

  hazardPercentage?: number;   // e.g. 30% for engineers / doctors
  customHazardAmount?: number; // fixed amount in IQD

  transportAllowance: number;  // e.g. 30,000 IQD
  specialBonusAllowance?: number; // مخصصات حرفية / تميز
  otherAllowances: number;     // مخصصات أخرى

  // Deductions (الاستقطاعات)
  retirementRate: number;      // 10% standard for public sector, 5% for private
  customRetirementAmount?: number;

  socialProtectionRate?: number; // 0.25% standard for Iraqi public sector (صندوق الحماية الاجتماعية)
  customSocialProtectionAmount?: number;

  taxExemptionDeduction?: boolean; // خاضع للضريبة أم معفى (للتوافق مع السجلات القديمة)
  taxCalculationMode?: TaxCalculationMode;
  taxRate?: number;            // standard income tax percentage or calculated
  customTaxAmount?: number;    // Fixed tax in IQD

  loansAndInstallments: number; // أقساط وسلف (الرافدين، الرشيد، مصرف الهدى، إلخ)
  absenceDays: number;         // أيام الغياب
  punishmentDeductions: number; // استقطاعات عقوبات / جزاءات
  syndicateOrClubDeductions: number; // اشتراك نقابة / نادي / صندوق التكافل
  otherDeductions: number;     // استقطاعات أخرى

  // Career Progression & Thanks Letters (العلاوة والترفيع وكتب الشكر)
  lastIncrementDate?: string;   // تاريخ آخر علاوة / استحقاق المرحلة (YYYY-MM-DD)
  lastPromotionDate?: string;   // تاريخ آخر ترفيع / التعيين بالدرجة (YYYY-MM-DD)
  thanksLettersCount?: number;  // عدد كتب الشكر والتقدير الاعتيادية (1 شهر قدم لكل كتاب)
  pmThanksLettersCount?: number; // عدد كتب شكر رئاسة الوزراء (6 أشهر قدم لكل كتاب)
  lastThanksLetterDate?: string; // تاريخ آخر إضافة لكتاب شكر (YYYY-MM-DD)
  addedServiceYears?: number;    // سنوات الخدمة المضافة / العقدية
  addedServiceMonths?: number;   // أشهر الخدمة المضافة / العقدية
  addedServiceDays?: number;     // أيام الخدمة المضافة / العقدية
  addedServiceScope?: AddedServiceScope; // نطاق تطبيق الخدمة المضافة
  addedServiceDirection?: AddedServiceDirection; // تقديم الاستحقاق (خدمة مضافة) أو تأخيره
  addedServiceType?: string;     // نوع الخدمة المضافة (خدمة عقدية، أجر يومي، إلخ)
  customAlertMonths?: number;    // مدة التنبيه المسبق المخصصة بالأشهر لهذا الموظف (اختياري)

  // Contact & Automated Notifications for Concerned Person (تواصل الشخص المعني للإرسال التلقائي)
  email?: string;
  whatsappNumber?: string;
  autoNotifyEnabled?: boolean;

  notes?: string;
  monthYear?: string; // e.g. "2026-11"
}

export interface AutoCareerEvent {
  type: 'increment' | 'promotion';
  date: string; // YYYY-MM-DD
  fromGrade: number;
  fromStage: number;
  toGrade: number;
  toStage: number;
  fromBaseSalary: number;
  toBaseSalary: number;
}

export interface AutoAdvancementInfo {
  originalGrade: number;
  originalStage: number;
  effectiveGrade: number;
  effectiveStage: number;
  originalBaseSalary: number;
  effectiveBaseSalary: number;
  effectiveLastIncrementDate: string | null;
  effectiveLastPromotionDate: string | null;
  appliedIncrementsCount: number;
  appliedPromotionsCount: number;
  hasAutoAdvanced: boolean;
  events: AutoCareerEvent[];
  summaryLabel: string;
}

export interface SalaryBreakdown {
  id: string;
  employee: EmployeeSalaryInput;

  // Effective Grade & Stage after automatic progression (if due date reached/passed)
  effectiveGrade: number;
  effectiveStage: number;
  autoAdvancement: AutoAdvancementInfo;
  
  // Base
  effectiveBaseSalary: number;
  
  // Allowances breakdown
  degreeAllowanceAmount: number;
  maritalAllowanceAmount: number;
  childrenAllowanceAmount: number;
  positionAllowanceAmount: number;
  hazardAllowanceAmount: number;
  transportAllowanceAmount: number;
  specialBonusAmount: number;
  otherAllowancesAmount: number;
  totalAllowances: number;

  // Gross Salary
  grossSalary: number; // الاسمي + المخصصات

  // Deductions breakdown
  retirementDeductionAmount: number;
  socialProtectionDeductionAmount: number;
  incomeTaxAmount: number;
  annualLegalTaxAllowance: number;
  annualTaxableIncome: number;
  loansAndInstallmentsAmount: number;
  absenceDeductionAmount: number;
  punishmentDeductionAmount: number;
  syndicateDeductionAmount: number;
  otherDeductionsAmount: number;
  totalDeductions: number;

  // Net Take-Home Salary
  netSalary: number;
  netSalaryWords: string; // الترقيم والتفقيط بالدينار العراقي

  // Career Progression & Alerts (العلاوة والترفيع القادمين وتنبيهاتهما)
  careerProgression: CareerProgressionInfo;
}

export interface CareerMilestoneStatus {
  dueDate: string | null;       // YYYY-MM-DD
  monthsRemaining: number | null;
  daysRemaining: number | null;
  totalDaysRemaining: number | null;
  statusLabel: string;          // مثال: "متبقي شهران" أو "مستحق الآن"
  isAlert: boolean;             // true إذا متبقي 3 أشهر فأقل أو مستحق
  isDueOrOverdue: boolean;      // true إذا حان الموعد أو تجاوز
}

export interface ThanksLetterSuggestion {
  lastAddedDate: string | null;
  daysSinceLastAdded: number | null;
  monthsSinceLastAdded: number | null;
  shouldSuggestNewThanks: boolean; // true إذا مرت أكثر من سنة على آخر إضافة لكتاب شكر
  reason: string;
}

export interface AddedServiceSummary {
  years: number;
  months: number;
  days: number;
  scope: AddedServiceScope;
  direction: AddedServiceDirection;
  serviceType: string;
  hasAddedService: boolean;
  formattedDuration: string;
}

export interface CareerProgressionInfo {
  totalThanksCreditMonths: number;
  addedService: AddedServiceSummary;
  nextIncrement: CareerMilestoneStatus;
  nextPromotion: CareerMilestoneStatus;
  thanksSuggestion: ThanksLetterSuggestion;
  hasAnyRedAlert: boolean;
  alertThresholdMonths?: number;
  isCustomAlertThreshold?: boolean;
  isPromotionEstimatedFromStage?: boolean;
  promotionCalculationNote?: string;
  autoAdvancement?: AutoAdvancementInfo;
}

export interface PayrollSummary {
  totalEmployees: number;
  totalBaseSalaries: number;
  totalAllowances: number;
  totalGrossSalaries: number;
  totalRetirementDeductions: number;
  totalSocialProtectionDeductions: number;
  totalTaxDeductions: number;
  totalLoansAndDeductions: number;
  totalDeductions: number;
  totalNetSalaries: number;
  averageNetSalary: number;
  month: string;
}
