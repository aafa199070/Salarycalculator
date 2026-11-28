import React, { useState, useMemo } from 'react';
import { SalaryBreakdown, EmployeeSalaryInput } from '../types/salary';
import { formatIQD, formatArabicMonthsLabel } from '../utils/salary';
import {
  Search,
  Filter,
  FileText,
  Edit2,
  Trash2,
  ChevronDown,
  ChevronUp,
  UserCheck,
  Building,
  GraduationCap,
  Heart,
  Briefcase,
  AlertCircle,
  HelpCircle,
  Calendar,
  Award,
  Printer,
} from 'lucide-react';
import { DeductionTooltip } from './DeductionTooltip';
import { getEmployeeDeductionTooltip } from '../utils/deductionTooltips';

interface EmployeeTableProps {
  breakdowns: SalaryBreakdown[];
  onEditEmployee: (employee: EmployeeSalaryInput) => void;
  onDeleteEmployee: (id: string, name: string) => void;
  onViewPayslip: (breakdown: SalaryBreakdown) => void;
}

export const EmployeeTable: React.FC<EmployeeTableProps> = ({
  breakdowns,
  onEditEmployee,
  onDeleteEmployee,
  onViewPayslip,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDepartment, setSelectedDepartment] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  // Extract distinct departments for filtering
  const departments = useMemo(() => {
    const set = new Set<string>();
    breakdowns.forEach((b) => {
      if (b.employee.department) set.add(b.employee.department);
    });
    return Array.from(set);
  }, [breakdowns]);

  // Filtered employees
  const filteredBreakdowns = useMemo(() => {
    return breakdowns.filter((b) => {
      const emp = b.employee;
      const matchesSearch =
        searchQuery.trim() === '' ||
        emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (emp.employeeNumber && emp.employeeNumber.toLowerCase().includes(searchQuery.toLowerCase())) ||
        emp.jobTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        emp.department.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesDept = selectedDepartment === 'all' || emp.department === selectedDepartment;
      const matchesType = selectedType === 'all' || emp.employmentType === selectedType;

      return matchesSearch && matchesDept && matchesType;
    });
  }, [breakdowns, searchQuery, selectedDepartment, selectedType]);

  const toggleRowExpand = (id: string) => {
    setExpandedRowId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl shadow-xs border border-slate-200 dark:border-slate-800 overflow-hidden transition-colors duration-150">
      {/* Table Filters & Search Bar */}
      <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex flex-col sm:flex-row items-center justify-between gap-3 no-print">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="بحث بالاسم، الرقم الوظيفي، أو القسم..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 pl-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 transition-all"
            aria-label="البحث في قائمة الموظفين"
          />
        </div>

        {/* Filters */}
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {/* Department Filter */}
          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:border-emerald-600 cursor-pointer"
              aria-label="تصفية حسب القسم"
            >
              <option value="all">كافة الأقسام ({breakdowns.length})</option>
              {departments.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {/* Type Filter */}
          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs rounded-lg px-2.5 py-1.5 focus:outline-hidden focus:border-emerald-600 cursor-pointer"
            aria-label="تصفية حسب نوع التوظيف"
          >
            <option value="all">كافة القطاعات</option>
            <option value="government">ملاك حكومي (سلم الرواتب)</option>
            <option value="private">قطاع خاص / عقود</option>
          </select>
        </div>
      </div>

      {/* Main Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-right text-xs border-collapse">
          <thead>
            <tr className="bg-slate-100/80 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700 select-none">
              <th className="py-3 px-3 text-center w-10">ت</th>
              <th className="py-3 px-3.5">اسم الموظف والمعلومات الوظيفية</th>
              <th className="py-3 px-3">النوع والدرجة</th>
              <th className="py-3 px-3">العلاوة والترفيع القادم</th>
              <th className="py-3 px-3 text-left">الراتب الاسمي</th>
              <th className="py-3 px-3 text-left">المخصصات</th>
              <th className="py-3 px-3 text-left">الراتب الإجمالي</th>
              <th className="py-3 px-3 text-left">الاستقطاعات</th>
              <th className="py-3 px-3.5 text-left font-extrabold text-emerald-800 dark:text-emerald-300 bg-emerald-50/60 dark:bg-emerald-950/40">
                صافي الراتب (د.ع)
              </th>
              <th className="py-3 px-3 text-center w-28 no-print">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {filteredBreakdowns.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-400">
                  <div className="max-w-xs mx-auto flex flex-col items-center">
                    <AlertCircle className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2" />
                    <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">لا يوجد موظفين مطابقين للبحث</p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                      جرب تغيير معايير البحث أو إضافة موظف جديد إلى كشف الراتب
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              filteredBreakdowns.map((b, idx) => {
                const emp = b.employee;
                const isExpanded = expandedRowId === b.id;

                return (
                  <React.Fragment key={b.id}>
                    <tr
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/60 transition-colors ${
                        isExpanded ? 'bg-emerald-50/20 dark:bg-emerald-950/20' : ''
                      }`}
                    >
                      {/* Seq */}
                      <td className="py-3 px-3 text-center text-slate-400 dark:text-slate-500 font-mono text-[11px]">
                        {idx + 1}
                      </td>

                      {/* Employee Info */}
                      <td className="py-3 px-3.5">
                        <div className="flex items-start gap-2.5">
                          <button
                            type="button"
                            onClick={() => toggleRowExpand(b.id)}
                            className="mt-0.5 p-0.5 rounded-sm hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
                            title={isExpanded ? 'طي التفاصيل' : 'عرض التفاصيل والمخصصات'}
                            aria-label={`تفاصيل راتب ${emp.name}`}
                          >
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <div>
                            <div className="font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => toggleRowExpand(b.id)}
                                className="text-right hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors cursor-pointer"
                                title={isExpanded ? 'طي بطاقة بيانات الموظف' : 'فتح بطاقة بيانات الموظف'}
                              >
                                {emp.name}
                              </button>
                              {emp.employeeNumber && (
                                <span className="font-mono text-[10px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-1 rounded-sm">
                                  {emp.employeeNumber}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                              <span>{emp.jobTitle}</span>
                              <span className="text-slate-300 dark:text-slate-600">•</span>
                              <span className="text-slate-600 dark:text-slate-400">{emp.department}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Grade & Stage */}
                      <td className="py-3 px-3">
                        {emp.employmentType === 'government' ? (
                          <div className="inline-flex flex-col">
                            <span
                              className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/70 tabular-nums"
                              title={
                                b.autoAdvancement.hasAutoAdvanced
                                  ? `${b.autoAdvancement.summaryLabel} (${formatIQD(b.autoAdvancement.originalBaseSalary)} → ${formatIQD(b.autoAdvancement.effectiveBaseSalary)})`
                                  : undefined
                              }
                            >
                              درجة {b.effectiveGrade} / مرحلة {b.effectiveStage}
                            </span>
                            {b.autoAdvancement.hasAutoAdvanced ? (
                              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                                محدّث تلقائياً من د {b.autoAdvancement.originalGrade}/م {b.autoAdvancement.originalStage}
                              </span>
                            ) : (
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">ملاك حكومي</span>
                            )}
                          </div>
                        ) : (
                          <div className="inline-flex flex-col">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/70">
                              قطاع خاص / عقد
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Career Progression & Red Pre-Alert */}
                      <td className="py-3 px-3">
                        {(() => {
                          const { nextIncrement, nextPromotion, totalThanksCreditMonths } =
                            b.careerProgression;
                          if (!nextIncrement.dueDate && !nextPromotion.dueDate) {
                            return (
                              <span className="text-[11px] text-slate-400 dark:text-slate-500">غير محدد</span>
                            );
                          }
                          return (
                            <div className="flex flex-col gap-1 min-w-[140px]">
                              {nextIncrement.dueDate && (
                                <div
                                  className={`inline-flex items-center justify-between gap-1.5 px-2 py-0.5 rounded-md text-[10px] border ${
                                    nextIncrement.isAlert
                                      ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800/70 font-bold'
                                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                  }`}
                                  title={`تاريخ العلاوة القادمة: ${nextIncrement.dueDate}`}
                                >
                                  <span>علاوة: {nextIncrement.statusLabel}</span>
                                </div>
                              )}
                              {nextPromotion.dueDate && (
                                <div
                                  className={`inline-flex items-center justify-between gap-1.5 px-2 py-0.5 rounded-md text-[10px] border ${
                                    nextPromotion.isAlert
                                      ? 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-300 border-red-300 dark:border-red-800/70 font-bold'
                                      : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                                  }`}
                                  title={`تاريخ الترفيع القادم: ${nextPromotion.dueDate}`}
                                >
                                  <span>ترفيع: {nextPromotion.statusLabel}</span>
                                </div>
                              )}
                              {totalThanksCreditMonths > 0 && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                  <Award className="w-3 h-3" />
                                  <span>قدم شكر: {totalThanksCreditMonths} شهر</span>
                                </span>
                              )}
                              {b.careerProgression.addedService.hasAddedService && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-teal-700 dark:text-teal-300">
                                  <span>
                                    {b.careerProgression.addedService.direction === 'delay'
                                      ? 'تمديد'
                                      : b.careerProgression.addedService.serviceType}
                                    : {b.careerProgression.addedService.formattedDuration}
                                  </span>
                                </span>
                              )}
                              {b.careerProgression.isCustomAlertThreshold &&
                                b.careerProgression.alertThresholdMonths && (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-800 dark:text-amber-300">
                                    <span>
                                      تنبيه مخصص:{' '}
                                      {formatArabicMonthsLabel(
                                        b.careerProgression.alertThresholdMonths
                                      )}
                                    </span>
                                  </span>
                                )}
                            </div>
                          );
                        })()}
                      </td>

                      {/* Base Salary */}
                      <td className="py-3 px-3 text-left font-mono font-medium text-slate-700 dark:text-slate-200 tabular-nums" dir="ltr">
                        {formatIQD(b.effectiveBaseSalary)}
                      </td>

                      {/* Total Allowances */}
                      <td className="py-3 px-3 text-left font-mono text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums" dir="ltr">
                        +{formatIQD(b.totalAllowances)}
                      </td>

                      {/* Gross Salary */}
                      <td className="py-3 px-3 text-left font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums" dir="ltr">
                        {formatIQD(b.grossSalary)}
                      </td>

                      {/* Total Deductions */}
                      <td className="py-3 px-3 text-left font-mono text-red-600 dark:text-red-400 font-medium tabular-nums">
                        <div dir="ltr">-{formatIQD(b.totalDeductions)}</div>
                        <div
                          className="mt-1 flex items-center justify-end gap-1.5 text-[10px] font-sans font-semibold text-slate-500 dark:text-slate-400 no-print"
                          dir="rtl"
                        >
                          <DeductionTooltip
                            data={getEmployeeDeductionTooltip('retirement', b)}
                            showIcon={false}
                            className="hover:text-indigo-700 dark:hover:text-indigo-300"
                          >
                            تقاعد
                          </DeductionTooltip>
                          <span className="text-slate-300 dark:text-slate-600">•</span>
                          <DeductionTooltip
                            data={getEmployeeDeductionTooltip('tax', b)}
                            showIcon={false}
                            className="hover:text-amber-700 dark:hover:text-amber-300"
                          >
                            ضريبة
                          </DeductionTooltip>
                          {(b.socialProtectionDeductionAmount > 0 ||
                            emp.employmentType === 'government') && (
                            <>
                              <span className="text-slate-300 dark:text-slate-600">•</span>
                              <DeductionTooltip
                                data={getEmployeeDeductionTooltip('social_protection', b)}
                                showIcon={false}
                                className="hover:text-teal-700 dark:hover:text-teal-300"
                              >
                                حماية
                              </DeductionTooltip>
                            </>
                          )}
                        </div>
                      </td>

                      {/* Net Salary (Highlight) */}
                      <td
                        className="py-3 px-3.5 text-left font-mono font-black text-emerald-900 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/25 text-sm tabular-nums"
                        dir="ltr"
                      >
                        {formatIQD(b.netSalary)}
                      </td>

                      {/* Action buttons */}
                      <td className="py-3 px-3 text-center no-print">
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={() => onViewPayslip(b)}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
                            title="طباعة كشف موظف واحد (قسيمة الراتب PDF)"
                            aria-label={`طباعة كشف موظف واحد لـ ${emp.name}`}
                          >
                            <FileText className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onEditEmployee(emp)}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors cursor-pointer"
                            title="تعديل بيانات وراتب الموظف"
                            aria-label={`تعديل بيانات ${emp.name}`}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteEmployee(b.id, emp.name)}
                            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
                            title="حذف الموظف من الكشف"
                            aria-label={`حذف الموظف ${emp.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>

                    {/* Detailed Accordion Row (Employee Data Card) */}
                    {isExpanded && (
                      <tr className="bg-slate-50/90 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 text-xs border-y border-emerald-100 dark:border-emerald-900/50">
                        <td colSpan={10} className="py-4 px-6">
                          {/* Employee Card Header & Single-Employee PDF Print CTA */}
                          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-200 dark:border-slate-800 no-print">
                            <div className="min-w-0">
                              <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                                بطاقة بيانات الموظف: {emp.name}
                              </h3>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                                {emp.employeeNumber && (
                                  <>
                                    <span className="font-mono tabular-nums">{emp.employeeNumber}</span>
                                    <span aria-hidden="true">·</span>
                                  </>
                                )}
                                <span>{emp.jobTitle}</span>
                                <span aria-hidden="true">·</span>
                                <span>{emp.department}</span>
                                {emp.employmentType === 'government' && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-semibold text-blue-700 dark:text-blue-300 tabular-nums">
                                      الدرجة {b.effectiveGrade} / المرحلة {b.effectiveStage}
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => onViewPayslip(b)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                              aria-label={`طباعة كشف موظف واحد لـ ${emp.name}`}
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>طباعة كشف موظف واحد</span>
                            </button>
                          </div>

                          {b.autoAdvancement.hasAutoAdvanced && (
                            <div className="mb-3 rounded-lg border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/75 dark:bg-emerald-950/35 px-3 py-2 text-[11px] text-emerald-950 dark:text-emerald-100 flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <span className="font-extrabold">تحديث تلقائي للاستحقاق الوظيفي: </span>
                                <span>{b.autoAdvancement.summaryLabel}</span>
                              </div>
                              <div className="font-mono font-bold text-emerald-800 dark:text-emerald-300 tabular-nums" dir="ltr">
                                {formatIQD(b.autoAdvancement.originalBaseSalary)} → {formatIQD(b.autoAdvancement.effectiveBaseSalary)}
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-1">
                            {/* Allowances Breakdown */}
                            <div className="bg-white dark:bg-slate-900 rounded-lg p-3 border border-slate-200 dark:border-slate-800">
                              <h4 className="font-bold text-emerald-800 dark:text-emerald-300 text-xs mb-2 flex items-center gap-1">
                                <GraduationCap className="w-3.5 h-3.5" />
                                <span>تفاصيل المخصصات الحكومية والمهنية</span>
                              </h4>
                              <ul className="space-y-1.5 text-[11px]">
                                <li className="flex justify-between">
                                  <span className="text-slate-500 dark:text-slate-400">مخصصات الشهادة:</span>
                                  <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400" dir="ltr">
                                    {formatIQD(b.degreeAllowanceAmount)}
                                  </span>
                                </li>
                                <li className="flex justify-between">
                                  <span className="text-slate-500 dark:text-slate-400">مخصصات الزوجية:</span>
                                  <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400" dir="ltr">
                                    {formatIQD(b.maritalAllowanceAmount)}
                                  </span>
                                </li>
                                <li className="flex justify-between">
                                  <span className="text-slate-500 dark:text-slate-400">مخصصات الأطفال ({emp.childrenCount || 0}):</span>
                                  <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400" dir="ltr">
                                    {formatIQD(b.childrenAllowanceAmount)}
                                  </span>
                                </li>
                                <li className="flex justify-between">
                                  <span className="text-slate-500 dark:text-slate-400">مخصصات المنصب:</span>
                                  <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400" dir="ltr">
                                    {formatIQD(b.positionAllowanceAmount)}
                                  </span>
                                </li>
                                <li className="flex justify-between">
                                  <span className="text-slate-500 dark:text-slate-400">مخصصات الخطورة والمهنة:</span>
                                  <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400" dir="ltr">
                                    {formatIQD(b.hazardAllowanceAmount)}
                                  </span>
                                </li>
                                <li className="flex justify-between">
                                  <span className="text-slate-500 dark:text-slate-400">مخصصات النقل / الموقع:</span>
                                  <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400" dir="ltr">
                                    {formatIQD(b.transportAllowanceAmount)}
                                  </span>
                                </li>
                                {b.specialBonusAmount + b.otherAllowancesAmount > 0 && (
                                  <li className="flex justify-between">
                                    <span className="text-slate-500 dark:text-slate-400">أخرى وحرفية:</span>
                                    <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400" dir="ltr">
                                      {formatIQD(b.specialBonusAmount + b.otherAllowancesAmount)}
                                    </span>
                                  </li>
                                )}
                              </ul>
                            </div>

                            {/* Deductions Breakdown */}
                            <div className="bg-white dark:bg-slate-900 rounded-lg p-3 border border-slate-200 dark:border-slate-800">
                              <h4 className="font-bold text-red-800 dark:text-red-300 text-xs mb-2 flex items-center gap-1">
                                <AlertCircle className="w-3.5 h-3.5" />
                                <span>تفاصيل الاستقطاعات القانونية والمالية</span>
                              </h4>
                              <ul className="space-y-1.5 text-[11px]">
                                <li className="flex justify-between items-center">
                                  <DeductionTooltip
                                    data={getEmployeeDeductionTooltip('retirement', b)}
                                    className="text-slate-600 dark:text-slate-300"
                                  >
                                    توقيفات تقاعدية ({emp.retirementRate ?? 10}%):
                                  </DeductionTooltip>
                                  <span className="font-mono font-medium text-red-600 dark:text-red-400" dir="ltr">
                                    {formatIQD(b.retirementDeductionAmount)}
                                  </span>
                                </li>
                                {(b.socialProtectionDeductionAmount > 0 ||
                                  emp.employmentType === 'government') && (
                                  <li className="flex justify-between items-center">
                                    <DeductionTooltip
                                      data={getEmployeeDeductionTooltip('social_protection', b)}
                                      className="text-slate-600 dark:text-slate-300"
                                    >
                                      حماية اجتماعية ({emp.socialProtectionRate ?? 0.25}%):
                                    </DeductionTooltip>
                                    <span className="font-mono font-medium text-red-600 dark:text-red-400" dir="ltr">
                                      {formatIQD(b.socialProtectionDeductionAmount)}
                                    </span>
                                  </li>
                                )}
                                <li className="flex justify-between items-center">
                                  <DeductionTooltip
                                    data={getEmployeeDeductionTooltip('tax', b)}
                                    className="text-slate-600 dark:text-slate-300"
                                  >
                                    ضريبة الدخل:
                                  </DeductionTooltip>
                                  <span className="font-mono font-medium text-red-600 dark:text-red-400" dir="ltr">
                                    {formatIQD(b.incomeTaxAmount)}
                                  </span>
                                </li>
                                <li className="flex justify-between">
                                  <span className="text-slate-500 dark:text-slate-400">سلف وقروض مصرفية:</span>
                                  <span className="font-mono font-medium text-red-600 dark:text-red-400" dir="ltr">
                                    {formatIQD(b.loansAndInstallmentsAmount)}
                                  </span>
                                </li>
                                {b.absenceDeductionAmount > 0 && (
                                  <li className="flex justify-between">
                                    <span className="text-slate-500 dark:text-slate-400">غياب ({emp.absenceDays} يوم):</span>
                                    <span className="font-mono font-medium text-red-600 dark:text-red-400" dir="ltr">
                                      {formatIQD(b.absenceDeductionAmount)}
                                    </span>
                                  </li>
                                )}
                                {b.punishmentDeductionAmount + b.syndicateDeductionAmount + b.otherDeductionsAmount > 0 && (
                                  <li className="flex justify-between">
                                    <span className="text-slate-500 dark:text-slate-400">نقابة وغرامات:</span>
                                    <span className="font-mono font-medium text-red-600 dark:text-red-400" dir="ltr">
                                      {formatIQD(b.punishmentDeductionAmount + b.syndicateDeductionAmount + b.otherDeductionsAmount)}
                                    </span>
                                  </li>
                                )}
                              </ul>
                            </div>

                            {/* Net & Arabic Words + Career Dates */}
                            <div className="bg-emerald-50/70 dark:bg-emerald-950/35 rounded-lg p-3 border border-emerald-200 dark:border-emerald-800/60 flex flex-col justify-between gap-2">
                              <div>
                                <h4 className="font-bold text-emerald-900 dark:text-emerald-300 text-xs mb-1">
                                  التفقيط الرسمي للراتب
                                </h4>
                                <p className="text-xs font-semibold text-emerald-950 dark:text-emerald-100 mt-1 leading-relaxed">
                                  {b.netSalaryWords}
                                </p>
                              </div>

                              {/* Career Dates & Thanks Summary */}
                              <div className="bg-white/85 dark:bg-slate-900/90 rounded-md p-2 border border-emerald-100 dark:border-emerald-900/50 space-y-1 text-[11px]">
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                                    <Calendar className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                                    <span>العلاوة القادمة:</span>
                                  </span>
                                  <span
                                    className={`font-mono font-bold ${
                                      b.careerProgression.nextIncrement.isAlert
                                        ? 'text-red-700 dark:text-red-400'
                                        : 'text-slate-800 dark:text-slate-200'
                                    }`}
                                  >
                                    {b.careerProgression.nextIncrement.dueDate || '—'} (
                                    {b.careerProgression.nextIncrement.statusLabel})
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                                    <Calendar className="w-3 h-3 text-blue-700 dark:text-blue-400" />
                                    <span>الترفيع القادم:</span>
                                  </span>
                                  <span
                                    className={`font-mono font-bold ${
                                      b.careerProgression.nextPromotion.isAlert
                                        ? 'text-red-700 dark:text-red-400'
                                        : 'text-slate-800 dark:text-slate-200'
                                    }`}
                                  >
                                    {b.careerProgression.nextPromotion.dueDate || '—'} (
                                    {b.careerProgression.nextPromotion.statusLabel})
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-600 dark:text-slate-400 flex items-center gap-1">
                                    <Award className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                                    <span>قِدَم كتب الشكر:</span>
                                  </span>
                                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">
                                    {b.careerProgression.totalThanksCreditMonths} شهر
                                  </span>
                                </div>
                                {b.careerProgression.addedService.hasAddedService && (
                                  <div className="flex items-center justify-between">
                                    <span className="text-slate-600 dark:text-slate-400">
                                      {b.careerProgression.addedService.serviceType}:
                                    </span>
                                    <span className="font-bold text-teal-800 dark:text-teal-300">
                                      {b.careerProgression.addedService.formattedDuration}
                                    </span>
                                  </div>
                                )}
                              </div>

                              {emp.notes && (
                                <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-white/70 dark:bg-slate-900/80 p-1.5 rounded-sm border border-emerald-100 dark:border-slate-800">
                                  <strong>ملاحظات:</strong> {emp.notes}
                                </div>
                              )}
                              <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/60 flex items-center justify-between text-[11px]">
                                <span className="text-emerald-800 dark:text-emerald-300 font-medium">الراتب الاسمي الفعلي:</span>
                                <span className="font-mono font-bold text-slate-800 dark:text-slate-100" dir="ltr">
                                  {formatIQD(b.effectiveBaseSalary)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
