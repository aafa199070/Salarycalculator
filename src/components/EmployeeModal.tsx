import React, { useState, useEffect, useId } from 'react';
import {
  AddedServiceDirection,
  AddedServiceScope,
  EmployeeSalaryInput,
  EducationDegree,
  MaritalStatus,
  EmploymentType,
  TaxCalculationMode,
} from '../types/salary';
import {
  IRAQI_SALARY_GRADES,
  DEGREE_LABELS,
  getGovernmentBaseSalary,
  calculateEmployeeSalary,
  applyAutoAdvancementToEmployee,
  formatIQD,
  formatISODateDDMMYYYY,
  getTodayISODate,
  formatArabicMonthsLabel,
} from '../utils/salary';
import {
  X,
  UserPlus,
  Save,
  Calculator,
  Building,
  GraduationCap,
  Heart,
  ShieldCheck,
  Coins,
  AlertTriangle,
  Calendar,
  Award,
  Lightbulb,
  PlusCircle,
  Info,
  TrendingUp,
  Mail,
  MessageCircle,
} from 'lucide-react';
import { DeductionTooltip } from './DeductionTooltip';
import { getEmployeeDeductionTooltip } from '../utils/deductionTooltips';
import {
  formatWhatsAppDisplay,
  isValidEmailAddress,
  normalizeWhatsAppNumber,
} from '../utils/deliveryAlerts';

interface EmployeeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (employee: EmployeeSalaryInput) => void;
  initialEmployee?: EmployeeSalaryInput | null;
  prefillGradeStage?: { grade: number; stage: number } | null;
  defaultAlertMonths?: number;
}

const DEFAULT_EMPLOYEE: EmployeeSalaryInput = {
  id: '',
  name: '',
  employeeNumber: '',
  department: 'الإدارة والمالية',
  jobTitle: 'موظف',
  employmentType: 'government',
  grade: 7,
  stage: 1,
  customBaseSalary: 0,
  educationDegree: 'bachelor',
  maritalStatus: 'married',
  childrenCount: 2,
  positionPercentage: 0,
  customPositionAmount: 0,
  hazardPercentage: 20,
  customHazardAmount: 0,
  transportAllowance: 30000,
  specialBonusAllowance: 0,
  otherAllowances: 0,
  retirementRate: 10,
  socialProtectionRate: 0.25,
  taxExemptionDeduction: true,
  taxCalculationMode: 'iraqi_brackets_base',
  loansAndInstallments: 0,
  absenceDays: 0,
  punishmentDeductions: 0,
  syndicateOrClubDeductions: 0,
  otherDeductions: 0,
  lastIncrementDate: '',
  lastPromotionDate: '',
  thanksLettersCount: 0,
  pmThanksLettersCount: 0,
  lastThanksLetterDate: '',
  addedServiceYears: 0,
  addedServiceMonths: 0,
  addedServiceDays: 0,
  addedServiceScope: 'both',
  addedServiceDirection: 'advance',
  addedServiceType: 'خدمة عقدية',
  email: '',
  whatsappNumber: '',
  autoNotifyEnabled: true,
  notes: '',
};

export const EmployeeModal: React.FC<EmployeeModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialEmployee,
  prefillGradeStage,
  defaultAlertMonths = 3,
}) => {
  const [formData, setFormData] = useState<EmployeeSalaryInput>(DEFAULT_EMPLOYEE);
  const [activeTab, setActiveTab] = useState<'info' | 'allowances' | 'deductions'>('info');
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (initialEmployee) {
      setFormData({ ...initialEmployee });
    } else {
      const targetGrade = prefillGradeStage?.grade || DEFAULT_EMPLOYEE.grade || 7;
      const targetStage = prefillGradeStage?.stage || DEFAULT_EMPLOYEE.stage || 1;
      setFormData({
        ...DEFAULT_EMPLOYEE,
        id: 'emp-' + Date.now().toString(36),
        employeeNumber: `IQ-${Math.floor(10000 + Math.random() * 90000)}`,
        grade: targetGrade,
        stage: targetStage,
        customBaseSalary: getGovernmentBaseSalary(targetGrade, targetStage),
      });
    }
    setErrors({});
    setActiveTab('info');
  }, [initialEmployee, prefillGradeStage, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Recalculate live breakdown
  const previewBreakdown = calculateEmployeeSalary(formData, undefined, defaultAlertMonths);

  if (!isOpen) return null;

  const handleChange = (field: keyof EmployeeSalaryInput, value: any) => {
    setFormData((prev) => {
      const updated = { ...prev, [field]: value };

      // Automatically update base salary preview if grade or stage changes
      if (field === 'grade' || field === 'stage') {
        const g = field === 'grade' ? Number(value) : (prev.grade || 7);
        const s = field === 'stage' ? Number(value) : (prev.stage || 1);
        if (prev.employmentType === 'government') {
          updated.customBaseSalary = getGovernmentBaseSalary(g, s);
        }
      }

      if (field === 'employmentType') {
        if (value === 'government') {
          updated.retirementRate = 10;
          updated.socialProtectionRate = 0.25;
          updated.taxCalculationMode = 'iraqi_brackets_base';
          updated.customBaseSalary = getGovernmentBaseSalary(prev.grade || 7, prev.stage || 1);
        } else {
          updated.retirementRate = 5;
          updated.socialProtectionRate = 0;
          updated.taxCalculationMode = 'iraqi_brackets_gross';
          if (!updated.customBaseSalary) updated.customBaseSalary = 600000;
        }
      }

      if (
        (field === 'thanksLettersCount' || field === 'pmThanksLettersCount') &&
        Number(value) > Number(prev[field] || 0) &&
        !prev.lastThanksLetterDate
      ) {
        updated.lastThanksLetterDate = getTodayISODate();
      }

      return updated;
    });

    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const handleQuickAddThanksLetter = (type: 'normal' | 'pm') => {
    setFormData((prev) => ({
      ...prev,
      thanksLettersCount:
        type === 'normal' ? (prev.thanksLettersCount || 0) + 1 : prev.thanksLettersCount || 0,
      pmThanksLettersCount:
        type === 'pm' ? (prev.pmThanksLettersCount || 0) + 1 : prev.pmThanksLettersCount || 0,
      lastThanksLetterDate: getTodayISODate(),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = 'يرجى إدخال اسم الموظف الثلاثي';
    }
    if (!formData.department.trim()) {
      newErrors.department = 'يرجى إدخال القسم أو الدائرة';
    }
    if (!formData.jobTitle.trim()) {
      newErrors.jobTitle = 'يرجى إدخال العنوان الوظيفي';
    }
    if (formData.email && formData.email.trim() && !isValidEmailAddress(formData.email)) {
      newErrors.email = 'يرجى إدخال بريد إلكتروني صحيح للموظف أو تركه فارغاً';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      setActiveTab('info');
      return;
    }

    onSave(formData);
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs overflow-y-auto no-print"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-800 dark:from-emerald-900 dark:to-teal-950 text-white px-5 py-4 flex items-center justify-between border-b border-emerald-700/40 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
              <UserPlus className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {initialEmployee ? 'تعديل بيانات وراتب الموظف' : 'إضافة موظف جديد إلى كشف الراتب'}
              </h2>
              <p className="text-xs text-emerald-100">
                حساب الراتب الاسمي والمخصصات والاستقطاعات وفق النظام المالي العراقي
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="إغلاق النافذة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Calculation Preview Ribbon */}
        <div className="bg-emerald-50/80 dark:bg-emerald-950/40 border-b border-emerald-200/80 dark:border-emerald-900/70 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            {formData.employmentType === 'government' && (
              <>
                <div>
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                    {previewBreakdown.autoAdvancement.hasAutoAdvanced ? 'الدرجة الفعلية المحدّثة:' : 'الدرجة والمرحلة:'}
                  </span>
                  <span className="font-bold text-blue-800 dark:text-blue-300 tabular-nums">
                    درجة {previewBreakdown.effectiveGrade} / مرحلة {previewBreakdown.effectiveStage}
                  </span>
                </div>
                <div className="text-slate-300 dark:text-slate-600">•</div>
              </>
            )}
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">الراتب الاسمي:</span>
              <span className="font-mono font-bold text-slate-800 dark:text-slate-100 tabular-nums" dir="ltr">
                {formatIQD(previewBreakdown.effectiveBaseSalary)}
              </span>
            </div>
            <div className="text-slate-300 dark:text-slate-600">•</div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">المخصصات:</span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400" dir="ltr">
                +{formatIQD(previewBreakdown.totalAllowances)}
              </span>
            </div>
            <div className="text-slate-300 dark:text-slate-600">•</div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[10px]">الاستقطاعات:</span>
              <span className="font-mono font-bold text-red-600 dark:text-red-400" dir="ltr">
                -{formatIQD(previewBreakdown.totalDeductions)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1 rounded-lg border border-emerald-300 dark:border-emerald-700 shadow-xs">
            <span className="font-bold text-slate-700 dark:text-slate-300">صافي الاستحقاق:</span>
            <span className="font-mono font-black text-emerald-800 dark:text-emerald-300 text-sm" dir="ltr">
              {formatIQD(previewBreakdown.netSalary)}
            </span>
          </div>
        </div>

        {/* Tab Buttons */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 px-5 pt-2 bg-slate-50/60 dark:bg-slate-950/50 gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('info')}
            className={`py-2 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'info'
                ? 'border-emerald-600 dark:border-emerald-500 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 rounded-t-lg'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            1. البيانات الوظيفية والدرجة
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('allowances')}
            className={`py-2 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'allowances'
                ? 'border-emerald-600 dark:border-emerald-500 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 rounded-t-lg'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            2. المخصصات والزيادات
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('deductions')}
            className={`py-2 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer ${
              activeTab === 'deductions'
                ? 'border-emerald-600 dark:border-emerald-500 text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 rounded-t-lg'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            3. الاستقطاعات والتقاعد
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 max-h-[60vh] overflow-y-auto">
          {/* TAB 1: INFO & GRADE */}
          {activeTab === 'info' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    اسم الموظف الكامل <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => handleChange('name', e.target.value)}
                    placeholder="مثال: حيدر كريم جاسم الزيدي"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  />
                  {errors.name && <p className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">{errors.name}</p>}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">الرقم الوظيفي</label>
                  <input
                    type="text"
                    value={formData.employeeNumber || ''}
                    onChange={(e) => handleChange('employeeNumber', e.target.value)}
                    placeholder="مثال: IQ-10492"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    الدائرة / القسم <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.department}
                    onChange={(e) => handleChange('department', e.target.value)}
                    placeholder="مثال: قسم الحسابات وتدقيق الرواتب"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  />
                  {errors.department && (
                    <p className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">{errors.department}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    العنوان الوظيفي <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.jobTitle}
                    onChange={(e) => handleChange('jobTitle', e.target.value)}
                    placeholder="مثال: محاسب أقدم / مهندس مبرمج"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  />
                  {errors.jobTitle && (
                    <p className="text-[11px] text-red-600 dark:text-red-400 mt-0.5">{errors.jobTitle}</p>
                  )}
                </div>
              </div>

              {/* Employment Type Selector */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80">
                <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">نوع التوظيف والخدمة</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors">
                    <input
                      type="radio"
                      name="employmentType"
                      checked={formData.employmentType === 'government'}
                      onChange={() => handleChange('employmentType', 'government')}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block">
                        ملاك حكومي (سلم الرواتب العراقي)
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                        وفق درجات ومراحل قانون رقم 22 لسنة 2008 وتعديلاته
                      </span>
                    </div>
                  </label>

                  <label className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer hover:border-emerald-500 dark:hover:border-emerald-500 transition-colors">
                    <input
                      type="radio"
                      name="employmentType"
                      checked={formData.employmentType === 'private'}
                      onChange={() => handleChange('employmentType', 'private')}
                      className="text-emerald-600 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block">
                        قطاع خاص / عقد شركة
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                        راتب اسمي مخصص وخاضع للضمان الاجتماعي للعمال
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Government Grade & Stage OR Custom Base */}
              {formData.employmentType === 'government' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 bg-emerald-50/50 dark:bg-emerald-950/30 p-3.5 rounded-xl border border-emerald-100 dark:border-emerald-900/60">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      الدرجة الوظيفية (1 - 10)
                    </label>
                    <select
                      value={formData.grade || 7}
                      onChange={(e) => handleChange('grade', Number(e.target.value))}
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-600 cursor-pointer"
                    >
                      {Object.values(IRAQI_SALARY_GRADES).map((g) => (
                        <option key={g.grade} value={g.grade}>
                          الدرجة {g.grade} ({g.gradeName})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      المرحلة (1 - 11) [العلاوة السنوية]
                    </label>
                    <select
                      value={formData.stage || 1}
                      onChange={(e) => handleChange('stage', Number(e.target.value))}
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-600 cursor-pointer"
                    >
                      {Array.from({ length: 11 }, (_, i) => i + 1).map((stageNum) => (
                        <option key={stageNum} value={stageNum}>
                          المرحلة {stageNum} {stageNum > 1 ? `(+${stageNum - 1} علاوات)` : '(الأساس)'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      الراتب الاسمي المحسوب (د.ع)
                    </label>
                    <div className="p-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-300 dark:border-slate-700 font-mono font-bold text-emerald-800 dark:text-emerald-300 text-xs flex items-center justify-between">
                      <span dir="ltr">{formatIQD(previewBreakdown.effectiveBaseSalary)}</span>
                      <span className="text-[10px] text-slate-400 dark:text-slate-400 font-normal">
                        {previewBreakdown.autoAdvancement.hasAutoAdvanced ? 'بعد التحديث التلقائي' : 'تلقائي من السلم'}
                      </span>
                    </div>
                  </div>
                  {(() => {
                    const gradeInfo =
                      IRAQI_SALARY_GRADES[previewBreakdown.effectiveGrade] || IRAQI_SALARY_GRADES[7];
                    return (
                      <div className="sm:col-span-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-900 dark:text-emerald-200 bg-white/80 dark:bg-slate-900/70 border border-emerald-200/80 dark:border-emerald-800/60 rounded-lg px-3 py-1.5">
                          <span>
                            مقدار العلاوة السنوية للدرجة {gradeInfo.grade}:{' '}
                            <strong className="font-mono" dir="ltr">
                              {formatIQD(gradeInfo.increment)}
                            </strong>
                          </span>
                          <span>
                            مدة الترفيع المعتمدة:{' '}
                            <strong>
                              {gradeInfo.promotionYears === null
                                ? 'الدرجة الأولى (لا يوجد ترفيع)'
                                : `كل ${gradeInfo.promotionYears} سنوات`}
                            </strong>
                          </span>
                        </div>

                        {previewBreakdown.autoAdvancement.hasAutoAdvanced && (
                          <div className="bg-emerald-100/80 dark:bg-emerald-950/65 border border-emerald-300 dark:border-emerald-700/80 rounded-xl p-3 text-[11px] text-emerald-950 dark:text-emerald-100 space-y-2">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div className="flex items-start gap-2">
                                <TrendingUp className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                                <div>
                                  <div className="font-extrabold">
                                    تم تفعيل التحديث التلقائي للدرجة والمرحلة والراتب عند بلوغ الاستحقاق
                                  </div>
                                  <div className="mt-0.5 text-emerald-900 dark:text-emerald-200 tabular-nums">
                                    {previewBreakdown.autoAdvancement.summaryLabel} — الدرجة الحالية الفعلية:{' '}
                                    <strong>
                                      د {previewBreakdown.effectiveGrade} / م {previewBreakdown.effectiveStage}
                                    </strong>{' '}
                                    (<span className="font-mono" dir="ltr">{formatIQD(previewBreakdown.autoAdvancement.originalBaseSalary)}</span>
                                    {' → '}
                                    <span className="font-mono font-bold" dir="ltr">{formatIQD(previewBreakdown.effectiveBaseSalary)}</span>)
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => setFormData((prev) => applyAutoAdvancementToEmployee(prev))}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold transition-colors cursor-pointer shrink-0"
                              >
                                <Save className="w-3.5 h-3.5" />
                                <span>تثبيت الدرجة والمرحلة الجديدة</span>
                              </button>
                            </div>

                            {previewBreakdown.autoAdvancement.events.length > 0 && (
                              <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-emerald-900 dark:text-emerald-300 border-t border-emerald-200 dark:border-emerald-800/70 pt-1.5 tabular-nums">
                                {previewBreakdown.autoAdvancement.events.map((ev, idx) => (
                                  <span key={`${ev.type}-${ev.date}-${idx}`}>
                                    {ev.type === 'promotion' ? 'ترفيع' : 'علاوة'} ({ev.date}): د{ev.fromGrade}/م{ev.fromStage} → د{ev.toGrade}/م{ev.toStage}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              ) : (
                <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    الراتب الاسمي المحدد بالدينار العراقي (IQD)
                  </label>
                  <input
                    type="number"
                    min="100000"
                    step="5000"
                    value={formData.customBaseSalary || ''}
                    onChange={(e) => handleChange('customBaseSalary', Number(e.target.value))}
                    placeholder="مثال: 750000"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-600 font-mono"
                  />
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                    أدخل الراتب الاسمي المتفق عليه شهرياً بالدينار العراقي
                  </p>
                </div>
              )}

              {/* Career Progression & Thanks Letters */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>موعد العلاوة والترفيع القادم واحتساب كتب الشكر</span>
                  </label>
                  {previewBreakdown.careerProgression.totalThanksCreditMonths > 0 && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-800/70 px-2 py-0.5 rounded-md">
                      <Award className="w-3.5 h-3.5" />
                      <span>
                        إجمالي القِدَم المحتسب: {previewBreakdown.careerProgression.totalThanksCreditMonths} أشهر
                      </span>
                    </span>
                  )}
                </div>

                {/* Suggestion Alert when > 1 year passed since last thanks letter addition */}
                {previewBreakdown.careerProgression.thanksSuggestion.shouldSuggestNewThanks && (
                  <div className="bg-amber-50 dark:bg-amber-950/45 border border-amber-300 dark:border-amber-800/70 rounded-xl p-3 space-y-2">
                    <div className="flex items-start gap-2">
                      <div className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                        <Lightbulb className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1">
                        <h4 className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
                          اقتراح: إضافة كتب شكر جديدة للسنة الحالية
                        </h4>
                        <p className="text-[11px] text-amber-900 dark:text-amber-300 mt-0.5 leading-relaxed">
                          {previewBreakdown.careerProgression.thanksSuggestion.reason}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pr-8">
                      <button
                        type="button"
                        onClick={() => handleQuickAddThanksLetter('normal')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>إضافة كتاب شكر اعتيادي (+1 شهر)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickAddThanksLetter('pm')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-[11px] font-bold transition-colors cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>إضافة شكر رئاسة الوزراء (+6 أشهر)</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      تاريخ آخر علاوة / مباشرة
                    </label>
                    <input
                      type="date"
                      value={formData.lastIncrementDate || ''}
                      onChange={(e) => handleChange('lastIncrementDate', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono"
                    />
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      تلميح: استحقاق العلاوة كل 12 شهراً ويُقدَّم بعدد أشهر كتب الشكر.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      تاريخ آخر ترفيع / دخول الدرجة الحالية
                    </label>
                    <input
                      type="date"
                      value={formData.lastPromotionDate || ''}
                      onChange={(e) => handleChange('lastPromotionDate', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono"
                    />
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      تلميح: في المرحلة 2 فما فوق يجب أن يكون أقدم من تاريخ آخر علاوة (يتطابقان في المرحلة 1 فقط)، أو اتركه للتقدير التلقائي.
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      تاريخ آخر كتاب شكر مضاف
                    </label>
                    <input
                      type="date"
                      value={formData.lastThanksLetterDate || ''}
                      onChange={(e) => handleChange('lastThanksLetterDate', e.target.value)}
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono"
                    />
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      تلميح: عند مرور أكثر من سنة على هذا التاريخ يقترح النظام إضافة شكر جديد.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      كتب الشكر الاعتيادية (1 شهر/كتاب)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="24"
                      value={formData.thanksLettersCount || ''}
                      onChange={(e) => handleChange('thanksLettersCount', Number(e.target.value))}
                      placeholder="0"
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                    />
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      تلميح: يُمنح الموظف شهراً واحداً قِدَماً عن كل كتاب شكر (الحد السنوي المعتاد 3 كتب).
                    </p>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      شكر رئاسة الوزراء (6 أشهر/كتاب)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      value={formData.pmThanksLettersCount || ''}
                      onChange={(e) => handleChange('pmThanksLettersCount', Number(e.target.value))}
                      placeholder="0"
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                    />
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                      تلميح: كتاب شكر رئيس مجلس الوزراء يعادل 6 أشهر قِدَماً في العلاوة والترفيع.
                    </p>
                  </div>
                </div>

                {/* Added Service / Contract Service (Years, Months, Days) */}
                <div className="bg-white/90 dark:bg-slate-900/75 border border-emerald-200/80 dark:border-emerald-900/60 rounded-xl p-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-[11px] font-extrabold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                        <Calculator className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                        <span>إضافة خدمة (خدمة عقدية / أجر يومي / تعديل بالأيام والأشهر والسنوات)</span>
                      </h4>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                        تحكم دقيق بإضافة السنوات والأشهر والأيام لتقديم (أو تمديد) موعد العلاوة والترفيع.
                      </p>
                    </div>
                    {previewBreakdown.careerProgression.addedService.hasAddedService && (
                      <button
                        type="button"
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            addedServiceYears: 0,
                            addedServiceMonths: 0,
                            addedServiceDays: 0,
                          }))
                        }
                        className="text-[10px] font-bold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                      >
                        تصفير المدة
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div>
                      <label
                        htmlFor="added-service-years"
                        className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        السنوات (سنة)
                      </label>
                      <input
                        id="added-service-years"
                        type="number"
                        min="0"
                        max="40"
                        value={formData.addedServiceYears || ''}
                        onChange={(e) =>
                          handleChange('addedServiceYears', Math.max(0, Number(e.target.value) || 0))
                        }
                        placeholder="0"
                        className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="added-service-months"
                        className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        الأشهر (شهر)
                      </label>
                      <input
                        id="added-service-months"
                        type="number"
                        min="0"
                        max="120"
                        value={formData.addedServiceMonths || ''}
                        onChange={(e) =>
                          handleChange('addedServiceMonths', Math.max(0, Number(e.target.value) || 0))
                        }
                        placeholder="0"
                        className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="added-service-days"
                        className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1"
                      >
                        الأيام (يوم)
                      </label>
                      <input
                        id="added-service-days"
                        type="number"
                        min="0"
                        max="3650"
                        value={formData.addedServiceDays || ''}
                        onChange={(e) =>
                          handleChange('addedServiceDays', Math.max(0, Number(e.target.value) || 0))
                        }
                        placeholder="0"
                        className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label
                        htmlFor="added-service-type"
                        className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                      >
                        نوع الخدمة / السبب
                      </label>
                      <select
                        id="added-service-type"
                        value={formData.addedServiceType || 'خدمة عقدية'}
                        onChange={(e) => {
                          const val = e.target.value;
                          setFormData((prev) => ({
                            ...prev,
                            addedServiceType: val,
                            addedServiceDirection:
                              val === 'إجازة بدون راتب / تأخير' ? 'delay' : 'advance',
                          }));
                        }}
                        className="w-full text-[11px] p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer"
                      >
                        <option value="خدمة عقدية">خدمة عقدية (قرار 315)</option>
                        <option value="أجر يومي">خدمة أجر يومي</option>
                        <option value="خدمة عسكرية / احتياط">خدمة عسكرية / احتياط</option>
                        <option value="ممارسة مهنة / محاماة">ممارسة مهنة / محاماة</option>
                        <option value="فصل سياسي">خدمة فصل سياسي</option>
                        <option value="إجازة بدون راتب / تأخير">إجازة بدون راتب / تأخير</option>
                        <option value="خدمة مضافة أخرى">خدمة مضافة أخرى</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="added-service-scope"
                        className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                      >
                        نطاق الاحتساب
                      </label>
                      <select
                        id="added-service-scope"
                        value={formData.addedServiceScope || 'both'}
                        onChange={(e) =>
                          handleChange('addedServiceScope', e.target.value as AddedServiceScope)
                        }
                        className="w-full text-[11px] p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer"
                      >
                        <option value="both">للعلاوة والترفيع معاً</option>
                        <option value="promotion_only">للترفيع فقط</option>
                        <option value="increment_only">للعلاوة فقط</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="added-service-direction"
                        className="block text-[10px] font-medium text-slate-600 dark:text-slate-400 mb-1"
                      >
                        تأثير المدة
                      </label>
                      <select
                        id="added-service-direction"
                        value={formData.addedServiceDirection || 'advance'}
                        onChange={(e) =>
                          handleChange(
                            'addedServiceDirection',
                            e.target.value as AddedServiceDirection
                          )
                        }
                        className="w-full text-[11px] p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer"
                      >
                        <option value="advance">تقديم الاستحقاق (خدمة مضافة)</option>
                        <option value="delay">تأخير / تمديد الموعد</option>
                      </select>
                    </div>
                  </div>

                  {previewBreakdown.careerProgression.addedService.hasAddedService && (
                    <div
                      className={`text-[11px] font-semibold rounded-lg px-2.5 py-1.5 border flex flex-wrap items-center justify-between gap-2 ${
                        previewBreakdown.careerProgression.addedService.direction === 'delay'
                          ? 'bg-amber-50 dark:bg-amber-950/45 border-amber-200 dark:border-amber-800/60 text-amber-900 dark:text-amber-200'
                          : 'bg-teal-50 dark:bg-teal-950/45 border-teal-200 dark:border-teal-800/60 text-teal-900 dark:text-teal-200'
                      }`}
                    >
                      <span>
                        {previewBreakdown.careerProgression.addedService.serviceType}:{' '}
                        <strong>
                          {previewBreakdown.careerProgression.addedService.formattedDuration}
                        </strong>
                      </span>
                      <span className="text-[10px] opacity-90">
                        {previewBreakdown.careerProgression.addedService.direction === 'delay'
                          ? 'تأخير'
                          : 'تقديم'}{' '}
                        {previewBreakdown.careerProgression.addedService.scope === 'promotion_only'
                          ? 'الترفيع فقط'
                          : previewBreakdown.careerProgression.addedService.scope === 'increment_only'
                          ? 'العلاوة فقط'
                          : 'العلاوة والترفيع'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Per-Employee Advance Alert Threshold */}
                <div className="bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <label
                      htmlFor="employee-custom-alert-months"
                      className="block text-[11px] font-bold text-slate-800 dark:text-slate-200"
                    >
                      مدة التنبيه المسبق لهذا الموظف
                    </label>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block">
                      تحدد متى يظهر التنبيه الأحمر قبل موعد العلاوة أو الترفيع.
                    </span>
                  </div>
                  <select
                    id="employee-custom-alert-months"
                    value={
                      typeof formData.customAlertMonths === 'number' && formData.customAlertMonths >= 1
                        ? String(formData.customAlertMonths)
                        : ''
                    }
                    onChange={(e) =>
                      handleChange(
                        'customAlertMonths',
                        e.target.value === '' ? undefined : Number(e.target.value)
                      )
                    }
                    className="w-full sm:w-56 text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer"
                  >
                    <option value="">
                      استخدام الافتراضي العام ({formatArabicMonthsLabel(defaultAlertMonths)})
                    </option>
                    <option value="1">قبل شهر واحد (1)</option>
                    <option value="2">قبل شهرين (2)</option>
                    <option value="3">قبل 3 أشهر (3)</option>
                    <option value="4">قبل 4 أشهر (4)</option>
                    <option value="6">قبل 6 أشهر (6)</option>
                  </select>
                </div>

                {/* General Helpful Hint Strip when no thanks suggestion alert is active */}
                {!previewBreakdown.careerProgression.thanksSuggestion.shouldSuggestNewThanks && (
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                    <Info className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    <span>{previewBreakdown.careerProgression.thanksSuggestion.reason}</span>
                  </div>
                )}

                {/* Live Career Milestone Preview */}
                {(formData.lastIncrementDate || formData.lastPromotionDate) && (
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div
                        className={`p-2.5 rounded-lg border text-xs flex items-center justify-between ${
                          previewBreakdown.careerProgression.nextIncrement.isAlert
                            ? 'bg-red-50 dark:bg-red-950/50 border-red-300 dark:border-red-800/70 text-red-900 dark:text-red-200'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <div>
                          <span className="block text-[10px] opacity-75">موعد العلاوة القادمة:</span>
                          <span className="font-mono font-bold" dir="ltr">
                            {formatISODateDDMMYYYY(previewBreakdown.careerProgression.nextIncrement.dueDate)}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                            previewBreakdown.careerProgression.nextIncrement.isAlert
                              ? 'bg-red-600 text-white'
                              : 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
                          }`}
                        >
                          {previewBreakdown.careerProgression.nextIncrement.statusLabel}
                        </span>
                      </div>

                      <div
                        className={`p-2.5 rounded-lg border text-xs flex items-center justify-between ${
                          previewBreakdown.careerProgression.nextPromotion.isAlert
                            ? 'bg-red-50 dark:bg-red-950/50 border-red-300 dark:border-red-800/70 text-red-900 dark:text-red-200'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <div>
                          <span className="block text-[10px] opacity-75">موعد الترفيع القادم:</span>
                          <span className="font-mono font-bold" dir="ltr">
                            {formatISODateDDMMYYYY(previewBreakdown.careerProgression.nextPromotion.dueDate)}
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                            previewBreakdown.careerProgression.nextPromotion.isAlert
                              ? 'bg-red-600 text-white'
                              : 'bg-blue-50 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/70'
                          }`}
                        >
                          {previewBreakdown.careerProgression.nextPromotion.statusLabel}
                        </span>
                      </div>
                    </div>

                    {previewBreakdown.careerProgression.nextIncrement.dueDate &&
                      previewBreakdown.careerProgression.nextPromotion.dueDate &&
                      previewBreakdown.careerProgression.nextIncrement.dueDate ===
                        previewBreakdown.careerProgression.nextPromotion.dueDate && (
                        <div className="flex items-start gap-1.5 text-[11px] text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/45 border border-blue-200 dark:border-blue-800/60 rounded-lg px-2.5 py-1.5">
                          <Info className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
                          <span>
                            تزامن موعد العلاوة والترفيع يعني أنك في سنة الترفيع؛ قانونياً يُمنح الترفيع إلى الدرجة الأعلى (المرحلة 1) ويكون تاريخ العلاوة التالية بعد سنة من الترفيع الجديد ما لم يتأخر الترفيع.
                          </span>
                        </div>
                      )}

                    {previewBreakdown.careerProgression.promotionCalculationNote && (
                      <div className="flex items-start gap-1.5 text-[11px] text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/45 border border-amber-200 dark:border-amber-800/60 rounded-lg px-2.5 py-1.5">
                        <Info className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                        <span>{previewBreakdown.careerProgression.promotionCalculationNote}</span>
                      </div>
                    )}
                  </div>
                )}

                {(formData.thanksLettersCount || 0) > 3 && (
                  <p className="text-[10px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 rounded-md px-2.5 py-1">
                    ملاحظة قانونية: الحد الأقصى لكتب الشكر الاعتيادية المحتسبة في السنة الواحدة قانوناً هو 3 كتب (3 أشهر)، وتُحتسب كتب السنوات السابقة للترفيع.
                  </p>
                )}
              </div>

              {/* Concerned Employee Contact & Auto-Notify Settings */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <span>بيانات التواصل والإرسال التلقائي للشخص المعني</span>
                    </h4>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      تُستخدم لإرسال قسيمة الراتب الشهرية وتنبيهات العلاوة والترفيع القادمة مباشرة إلى هذا الموظف تلقائياً.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="employee-email-input"
                      className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1"
                    >
                      البريد الإلكتروني للموظف (Email)
                    </label>
                    <input
                      id="employee-email-input"
                      type="email"
                      dir="ltr"
                      value={formData.email || ''}
                      onChange={(e) => handleChange('email', e.target.value)}
                      placeholder="employee@example.com"
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono text-left"
                    />
                    {errors.email && (
                      <p className="text-[10px] text-red-600 dark:text-red-400 mt-1">{errors.email}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="employee-whatsapp-input"
                      className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1 flex items-center gap-1"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                      <span>رقم الواتساب (WhatsApp)</span>
                    </label>
                    <input
                      id="employee-whatsapp-input"
                      type="tel"
                      dir="ltr"
                      value={formData.whatsappNumber || ''}
                      onChange={(e) => handleChange('whatsappNumber', e.target.value)}
                      placeholder="07701234567 أو +964..."
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono text-left"
                    />
                    {Boolean(formData.whatsappNumber?.trim()) && (
                      <p
                        className={`text-[10px] mt-1 ${
                          normalizeWhatsAppNumber(formData.whatsappNumber || '')
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {normalizeWhatsAppNumber(formData.whatsappNumber || '')
                          ? `الرقم المعتمد: ${formatWhatsAppDisplay(normalizeWhatsAppNumber(formData.whatsappNumber || ''))}`
                          : 'أدخل رقم عراقي صحيح (مثال: 07701234567)'}
                      </p>
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer pt-0.5">
                  <input
                    id="employee-auto-notify-checkbox"
                    type="checkbox"
                    checked={formData.autoNotifyEnabled !== false}
                    onChange={(e) => handleChange('autoNotifyEnabled', e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                  <span>
                    تفعيل الإرسال التلقائي للتقارير الشهرية وتنبيهات العلاوة والترفيع لهذا الموظف
                  </span>
                </label>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  ملاحظات أو قرارات إدارية
                </label>
                <textarea
                  rows={2}
                  value={formData.notes || ''}
                  onChange={(e) => handleChange('notes', e.target.value)}
                  placeholder="أي تفاصيل أو أوامر وزارية تخص الموظف..."
                  className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:border-emerald-600"
                ></textarea>
              </div>
            </div>
          )}

          {/* TAB 2: ALLOWANCES */}
          {activeTab === 'allowances' && (
            <div className="space-y-4">
              {/* Degree Allowance */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <GraduationCap className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>مخصصات الشهادة الدراسية</span>
                  </label>
                  <span className="font-mono text-xs font-bold text-emerald-800 dark:text-emerald-400" dir="ltr">
                    +{formatIQD(previewBreakdown.degreeAllowanceAmount)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <select
                      value={formData.educationDegree}
                      onChange={(e) =>
                        handleChange('educationDegree', e.target.value as EducationDegree)
                      }
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-600 cursor-pointer"
                    >
                      {Object.entries(DEGREE_LABELS).map(([degKey, degLabel]) => (
                        <option key={degKey} value={degKey}>
                          {degLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400 block mt-1.5">
                      تُحسب كنسبة مئوية نظامية من الراتب الاسمي وفق سلم الشهادات العراقي.
                    </span>
                  </div>
                </div>
              </div>

              {/* Marital & Children Allowances */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Heart className="w-4 h-4 text-pink-600 dark:text-pink-400" />
                    <span>مخصصات الزوجية والأطفال</span>
                  </label>
                  <span className="font-mono text-xs font-bold text-emerald-800 dark:text-emerald-400" dir="ltr">
                    +{formatIQD(
                      previewBreakdown.maritalAllowanceAmount + previewBreakdown.childrenAllowanceAmount
                    )}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      الحالة الاجتماعية
                    </label>
                    <select
                      value={formData.maritalStatus}
                      onChange={(e) =>
                        handleChange('maritalStatus', e.target.value as MaritalStatus)
                      }
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-600 cursor-pointer"
                    >
                      <option value="single">أعزب / غير متزوج (0 د.ع)</option>
                      <option value="married">متزوج - الزوج/الزوجة غير موظف (50,000 د.ع)</option>
                      <option value="married_spouse_works">
                        متزوج - الزوج/الزوجة موظف حكومي (0 د.ع منعاً للازدواج)
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      عدد الأطفال المستحقين (10,000 د.ع لكل طفل، حد أقصى 4)
                    </label>
                    <select
                      value={formData.childrenCount}
                      onChange={(e) => handleChange('childrenCount', Number(e.target.value))}
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-600 cursor-pointer"
                    >
                      <option value={0}>لا يوجد أطفال (0 د.ع)</option>
                      <option value={1}>طفل واحد (10,000 د.ع)</option>
                      <option value={2}>طفلان (20,000 د.ع)</option>
                      <option value={3}>3 أطفال (30,000 د.ع)</option>
                      <option value={4}>4 أطفال أو أكثر (40,000 د.ع - الحد الأعلى)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Position & Hazard Allowances */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200">مخصصات المنصب والمسؤولية</label>
                    <span className="font-mono text-xs font-bold text-emerald-800 dark:text-emerald-400" dir="ltr">
                      +{formatIQD(previewBreakdown.positionAllowanceAmount)}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block mb-0.5">نسبة من الاسمي (%)</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={formData.positionPercentage || ''}
                        onChange={(e) => handleChange('positionPercentage', Number(e.target.value))}
                        placeholder="مثال: 25%"
                        className="w-full text-xs p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block mb-0.5">أو مبلغ مقطوع (د.ع)</span>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={formData.customPositionAmount || ''}
                        onChange={(e) => handleChange('customPositionAmount', Number(e.target.value))}
                        placeholder="0"
                        className="w-full text-xs p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-200 dark:border-slate-700/80">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-slate-800 dark:text-slate-200">مخصصات الخطورة والمهنة</label>
                    <span className="font-mono text-xs font-bold text-emerald-800 dark:text-emerald-400" dir="ltr">
                      +{formatIQD(previewBreakdown.hazardAllowanceAmount)}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block mb-0.5">نسبة من الاسمي (%)</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={formData.hazardPercentage || ''}
                        onChange={(e) => handleChange('hazardPercentage', Number(e.target.value))}
                        placeholder="مثال: 30%"
                        className="w-full text-xs p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                      />
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 block mb-0.5">أو مبلغ مقطوع (د.ع)</span>
                      <input
                        type="number"
                        min="0"
                        step="5000"
                        value={formData.customHazardAmount || ''}
                        onChange={(e) => handleChange('customHazardAmount', Number(e.target.value))}
                        placeholder="0"
                        className="w-full text-xs p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Transportation & Other Allowances */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    مخصصات النقل والموقع الجغرافي (د.ع)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={formData.transportAllowance || ''}
                    onChange={(e) => handleChange('transportAllowance', Number(e.target.value))}
                    placeholder="30000"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    مخصصات أخرى وحرفية وتميز (د.ع)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={formData.specialBonusAllowance || ''}
                    onChange={(e) => handleChange('specialBonusAllowance', Number(e.target.value))}
                    placeholder="0"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DEDUCTIONS */}
          {activeTab === 'deductions' && (
            <div className="space-y-4">
              {/* Retirement Deductions */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
                    <DeductionTooltip
                      data={getEmployeeDeductionTooltip('retirement', previewBreakdown)}
                    >
                      التوقيفات التقاعدية / الضمان الاجتماعي
                    </DeductionTooltip>
                  </div>
                  <span className="font-mono text-xs font-bold text-red-600 dark:text-red-400" dir="ltr">
                    -{formatIQD(previewBreakdown.retirementDeductionAmount)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      نسبة الاستقطاع التقاعدي
                    </label>
                    <select
                      value={formData.retirementRate}
                      onChange={(e) => handleChange('retirementRate', Number(e.target.value))}
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-600 cursor-pointer"
                    >
                      <option value={10}>10% - قانون التقاعد الموحد العراقي رقم 9 لسنة 2014</option>
                      <option value={5}>5% - قانون التقاعد والضمان الاجتماعي للعمال (قطاع خاص)</option>
                      <option value={0}>0% - معفى من التوقيفات التقاعدية</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      أو مبلغ تقاعد مقطوع مخصص (د.ع)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={formData.customRetirementAmount ?? ''}
                      onChange={(e) =>
                        handleChange(
                          'customRetirementAmount',
                          e.target.value === '' ? undefined : Number(e.target.value)
                        )
                      }
                      placeholder="اختياري (اتركه فارغاً للاحتساب بالنسبة)"
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Social Protection Deduction (0.25%) */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <DeductionTooltip
                      data={getEmployeeDeductionTooltip('social_protection', previewBreakdown)}
                    >
                      استقطاع صندوق الحماية الاجتماعية (من الراتب الاسمي)
                    </DeductionTooltip>
                  </div>
                  <span className="font-mono text-xs font-bold text-red-600 dark:text-red-400" dir="ltr">
                    -{formatIQD(previewBreakdown.socialProtectionDeductionAmount)}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      نسبة الحماية الاجتماعية
                    </label>
                    <select
                      value={
                        formData.socialProtectionRate !== undefined
                          ? formData.socialProtectionRate
                          : formData.employmentType === 'government'
                          ? 0.25
                          : 0
                      }
                      onChange={(e) => handleChange('socialProtectionRate', Number(e.target.value))}
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-600 cursor-pointer"
                    >
                      <option value={0.25}>0.25% - صندوق الحماية الاجتماعية (المعتمد لموظفي الدولة)</option>
                      <option value={0}>0% - غير مشمول / معفى</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      أو مبلغ حماية اجتماعية مخصص (د.ع)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="50"
                      value={formData.customSocialProtectionAmount ?? ''}
                      onChange={(e) =>
                        handleChange(
                          'customSocialProtectionAmount',
                          e.target.value === '' ? undefined : Number(e.target.value)
                        )
                      }
                      placeholder="اختياري (اتركه فارغاً للاحتساب بنسبة 0.25%)"
                      className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Income Tax Calculation Mode */}
              <div className="bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/80">
                <div className="flex items-center justify-between mb-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <Calculator className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                    <DeductionTooltip
                      data={getEmployeeDeductionTooltip('tax', previewBreakdown)}
                    >
                      ضريبة الدخل العراقية (قانون 113 لسنة 1982 المعدّل)
                    </DeductionTooltip>
                  </div>
                  <span className="font-mono text-xs font-bold text-red-600 dark:text-red-400" dir="ltr">
                    -{formatIQD(previewBreakdown.incomeTaxAmount)}
                  </span>
                </div>

                {(() => {
                  const activeTaxMode: TaxCalculationMode =
                    formData.taxExemptionDeduction === false || formData.taxCalculationMode === 'exempt'
                      ? 'exempt'
                      : formData.taxCalculationMode
                      ? formData.taxCalculationMode
                      : formData.customTaxAmount !== undefined && formData.customTaxAmount > 0
                      ? 'custom'
                      : formData.employmentType === 'government'
                      ? 'iraqi_brackets_base'
                      : 'iraqi_brackets_gross';

                  return (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                            طريقة احتساب ضريبة الدخل
                          </label>
                          <select
                            value={activeTaxMode}
                            onChange={(e) => {
                              const mode = e.target.value as TaxCalculationMode;
                              setFormData((prev) => ({
                                ...prev,
                                taxCalculationMode: mode,
                                taxExemptionDeduction: mode !== 'exempt',
                                customTaxAmount: mode === 'custom' ? prev.customTaxAmount : undefined,
                              }));
                            }}
                            className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:border-emerald-600 cursor-pointer"
                          >
                            <option value="iraqi_brackets_base">
                              الشرائح الرسمية (3%-15%) على الاسمي فقط (المخصصات معفاة)
                            </option>
                            <option value="iraqi_brackets_gross">
                              الشرائح الرسمية (3%-15%) على الراتب الكلي والمخصصات
                            </option>
                            <option value="simplified_3_percent">
                              التقدير المبسّط (3% لما زاد على 500,000 د.ع)
                            </option>
                            <option value="custom">
                              مبلغ ضريبة مقطوع مخصص (كما في قسيمة الراتب)
                            </option>
                            <option value="exempt">معفى من ضريبة الدخل (0 د.ع)</option>
                          </select>
                        </div>

                        {activeTaxMode === 'custom' ? (
                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                              مبلغ ضريبة الدخل المقطوعة شهرياً (د.ع)
                            </label>
                            <input
                              type="number"
                              min="0"
                              step="10"
                              value={formData.customTaxAmount ?? ''}
                              onChange={(e) =>
                                handleChange(
                                  'customTaxAmount',
                                  e.target.value === '' ? undefined : Number(e.target.value)
                                )
                              }
                              placeholder="مثال: 3820"
                              className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                            />
                          </div>
                        ) : (
                          <div className="flex flex-col justify-center bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
                            {(activeTaxMode === 'iraqi_brackets_base' ||
                              activeTaxMode === 'iraqi_brackets_gross') && (
                              <>
                                <div className="flex justify-between">
                                  <span>السماح القانوني السنوي:</span>
                                  <span className="font-mono font-bold text-slate-800 dark:text-slate-100" dir="ltr">
                                    {formatIQD(previewBreakdown.annualLegalTaxAllowance)}
                                  </span>
                                </div>
                                <div className="flex justify-between mt-0.5">
                                  <span>الوعاء السنوي الخاضع:</span>
                                  <span className="font-mono font-bold text-amber-800 dark:text-amber-400" dir="ltr">
                                    {formatIQD(previewBreakdown.annualTaxableIncome)}
                                  </span>
                                </div>
                              </>
                            )}
                            {activeTaxMode === 'simplified_3_percent' && (
                              <span>تُحسب بنسبة 3% لما زاد على 500,000 د.ع بعد التقاعد والحماية.</span>
                            )}
                            {activeTaxMode === 'exempt' && (
                              <span>الموظف معفى حالياً من استقطاع ضريبة الدخل.</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Loans & Absence Days */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    أقساط السلف والقروض (مصرف الرافدين، الرشيد، TBI) (د.ع)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    value={formData.loansAndInstallments || ''}
                    onChange={(e) => handleChange('loansAndInstallments', Number(e.target.value))}
                    placeholder="مثال: 120000"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                  />
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                    سلفة الماستر كارد، قروض الإسكان، أو السلف الشهرية
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    أيام الغياب غير المبررة (تستقطع تلقائياً)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    value={formData.absenceDays || ''}
                    onChange={(e) => handleChange('absenceDays', Number(e.target.value))}
                    placeholder="0"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                  />
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                    يستقطع أجر اليوم الواحد: (الراتب الاسمي ÷ 30 يوماً)
                  </p>
                </div>
              </div>

              {/* Syndicate & Other Deductions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    اشتراك نقابة / صندوق التكافل / غرامات (د.ع)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={formData.syndicateOrClubDeductions || ''}
                    onChange={(e) =>
                      handleChange('syndicateOrClubDeductions', Number(e.target.value))
                    }
                    placeholder="0"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    استقطاعات أخرى إضافية (د.ع)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={formData.otherDeductions || ''}
                    onChange={(e) => handleChange('otherDeductions', Number(e.target.value))}
                    placeholder="0"
                    className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
            >
              إلغاء
            </button>

            <div className="flex items-center gap-2">
              {activeTab !== 'info' && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveTab(activeTab === 'deductions' ? 'allowances' : 'info')
                  }
                  className="px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors cursor-pointer"
                >
                  السابق
                </button>
              )}
              {activeTab !== 'deductions' ? (
                <button
                  type="button"
                  onClick={() =>
                    setActiveTab(activeTab === 'info' ? 'allowances' : 'deductions')
                  }
                  className="px-4 py-2 text-xs font-bold text-white bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 rounded-lg transition-colors cursor-pointer"
                >
                  التالي
                </button>
              ) : (
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm hover:shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>حفظ الموظف والراتب</span>
                </button>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
