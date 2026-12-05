import React, { useMemo, useState } from 'react';
import { EmployeeSalaryInput, SalaryBreakdown } from '../types/salary';
import {
  IRAQI_SALARY_GRADES,
  formatArabicMonthsLabel,
  formatIQD,
  formatISODateDDMMYYYY,
  applyAutoAdvancementToEmployee,
} from '../utils/salary';
import {
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  Edit2,
  Printer,
  SlidersHorizontal,
  TrendingUp,
} from 'lucide-react';

interface ProgressionWorkspaceProps {
  breakdowns: SalaryBreakdown[];
  defaultAlertMonths: number;
  onEditEmployee: (emp: EmployeeSalaryInput) => void;
  onSaveEmployee: (emp: EmployeeSalaryInput) => void;
  onViewPayslip: (breakdown: SalaryBreakdown) => void;
  onOpenAppSettings: () => void;
}

type ProgressionFilter = 'all' | 'alerts' | 'auto_advanced' | 'normal';

export const ProgressionWorkspace: React.FC<ProgressionWorkspaceProps> = ({
  breakdowns,
  defaultAlertMonths,
  onEditEmployee,
  onSaveEmployee,
  onViewPayslip,
  onOpenAppSettings,
}) => {
  const [filter, setFilter] = useState<ProgressionFilter>('all');

  const govBreakdowns = useMemo(
    () => breakdowns.filter((b) => b.employee.employmentType === 'government'),
    [breakdowns]
  );

  const counts = useMemo(() => {
    const alerts = govBreakdowns.filter((b) => b.careerProgression.hasAnyRedAlert).length;
    const autoAdvanced = govBreakdowns.filter((b) => b.autoAdvancement.hasAutoAdvanced).length;
    const normal = govBreakdowns.length - alerts;
    return { all: govBreakdowns.length, alerts, autoAdvanced, normal };
  }, [govBreakdowns]);

  const filtered = useMemo(() => {
    const base = govBreakdowns.filter((b) => {
      if (filter === 'alerts') return b.careerProgression.hasAnyRedAlert;
      if (filter === 'auto_advanced') return b.autoAdvancement.hasAutoAdvanced;
      if (filter === 'normal') return !b.careerProgression.hasAnyRedAlert;
      return true;
    });

    return [...base].sort((a, b) => {
      const aDays = Math.min(
        a.careerProgression.nextIncrement.totalDaysRemaining ?? 99999,
        a.careerProgression.nextPromotion.totalDaysRemaining ?? 99999
      );
      const bDays = Math.min(
        b.careerProgression.nextIncrement.totalDaysRemaining ?? 99999,
        b.careerProgression.nextPromotion.totalDaysRemaining ?? 99999
      );
      return aDays - bDays;
    });
  }, [govBreakdowns, filter]);

  const getProgressPercent = (daysRemaining: number | null, cycleMonths: number) => {
    if (daysRemaining === null) return 0;
    const totalDays = cycleMonths * 30;
    if (daysRemaining <= 0) return 100;
    const elapsed = Math.max(0, totalDays - daysRemaining);
    return Math.min(100, Math.max(4, Math.round((elapsed / totalDays) * 100)));
  };

  return (
    <div className="space-y-5">
      {/* Section Header & Segmented Filter */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
            متابعة العلاوات السنوية والترفيعات الوظيفية
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            عرض زمني لمواعيد الاستحقاق القادمة بعد احتساب قِدَم كتب الشكر والخدمة العقدية المضافة والتحديث التلقائي للدرجة والمرحلة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-700/80">
            {(
              [
                { id: 'all', label: `الكل (${counts.all})` },
                { id: 'alerts', label: `استحقاق قريب (${counts.alerts})` },
                { id: 'auto_advanced', label: `محدّث تلقائياً (${counts.autoAdvanced})` },
                { id: 'normal', label: `منتظم (${counts.normal})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === tab.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenAppSettings}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>تخصيص مدة التنبيه</span>
          </button>
        </div>
      </div>

      {/* Progression Cards Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-12 text-center">
          <Bell className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
            لا يوجد موظفون مطابقون لهذا التصنيف
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            جرب اختيار تصنيف آخر لعرض كافة موظفي الملاك الحكومي
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filtered.map((b) => {
            const emp = b.employee;
            const cp = b.careerProgression;
            const gradeInfo = IRAQI_SALARY_GRADES[b.effectiveGrade] || IRAQI_SALARY_GRADES[7];
            const incPct = getProgressPercent(cp.nextIncrement.totalDaysRemaining, 12);
            const promoPct = getProgressPercent(
              cp.nextPromotion.totalDaysRemaining,
              (gradeInfo.promotionYears || 4) * 12
            );

            return (
              <div
                key={b.id}
                className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-4 transition-colors"
              >
                {/* Top Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
                        {emp.name}
                      </h3>
                      {b.autoAdvancement.hasAutoAdvanced && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>محدّث تلقائياً</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5 tabular-nums">
                      <span>الدرجة {b.effectiveGrade} / المرحلة {b.effectiveStage}</span>
                      <span aria-hidden="true">·</span>
                      <span>{emp.department}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-semibold text-slate-700 dark:text-slate-300" dir="ltr">
                        {formatIQD(b.effectiveBaseSalary)}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {b.autoAdvancement.hasAutoAdvanced && (
                      <button
                        type="button"
                        onClick={() => onSaveEmployee(applyAutoAdvancementToEmployee(emp))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        title="تثبيت الدرجة والمرحلة الجديدة داخل السجل"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تثبيت</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onViewPayslip(b)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>القسيمة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditEmployee(emp)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>
                  </div>
                </div>

                {/* Progress Milestones */}
                <div className="space-y-3">
                  {/* Increment Progress */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                        <span>العلاوة السنوية القادمة</span>
                        {cp.nextIncrement.dueDate && (
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums" dir="ltr">
                            ({formatISODateDDMMYYYY(cp.nextIncrement.dueDate)})
                          </span>
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-bold tabular-nums ${
                          cp.nextIncrement.isAlert
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {cp.nextIncrement.statusLabel}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          cp.nextIncrement.isAlert ? 'bg-red-600' : 'bg-emerald-600'
                        }`}
                        style={{ width: `${incPct}%` }}
                      />
                    </div>
                  </div>

                  {/* Promotion Progress */}
                  <div>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                        <span>الترفيع القادم</span>
                        {cp.nextPromotion.dueDate && (
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums" dir="ltr">
                            ({formatISODateDDMMYYYY(cp.nextPromotion.dueDate)})
                          </span>
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-bold tabular-nums ${
                          cp.nextPromotion.isAlert
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-blue-700 dark:text-blue-400'
                        }`}
                      >
                        {cp.nextPromotion.statusLabel}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          cp.nextPromotion.isAlert ? 'bg-red-600' : 'bg-blue-600'
                        }`}
                        style={{ width: `${promoPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Unboxed Metadata Footer */}
                <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                      <Award className="w-3.5 h-3.5" />
                      <span>قِدَم كتب الشكر: {cp.totalThanksCreditMonths} شهر</span>
                    </span>
                    {cp.addedService.hasAddedService && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-teal-700 dark:text-teal-300 font-semibold">
                          {cp.addedService.serviceType}: {cp.addedService.formattedDuration}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="tabular-nums">
                    التنبيه المسبق:{' '}
                    {formatArabicMonthsLabel(cp.alertThresholdMonths || defaultAlertMonths)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
