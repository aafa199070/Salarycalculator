import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  SlidersHorizontal,
  BellRing,
  RotateCcw,
  Search,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Users,
} from 'lucide-react';
import { EmployeeSalaryInput } from '../types/salary';
import {
  calculateEmployeeSalary,
  formatArabicMonthsLabel,
  formatISODateDDMMYYYY,
} from '../utils/salary';

interface AppSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultAlertMonths: number;
  onChangeDefaultAlertMonths: (months: number) => void;
  employees: EmployeeSalaryInput[];
  onChangeEmployeeAlertMonths: (
    employeeId: string,
    customAlertMonths: number | undefined
  ) => void;
  onResetAllEmployeeAlertMonths: () => void;
}

const ALERT_MONTH_OPTIONS = [
  { value: 1, label: 'قبل شهر واحد (1 شهر)' },
  { value: 2, label: 'قبل شهرين (2 شهر)' },
  { value: 3, label: 'قبل 3 أشهر (الافتراضي)' },
  { value: 4, label: 'قبل 4 أشهر' },
  { value: 6, label: 'قبل 6 أشهر' },
];

export const AppSettingsModal: React.FC<AppSettingsModalProps> = ({
  isOpen,
  onClose,
  defaultAlertMonths,
  onChangeDefaultAlertMonths,
  employees,
  onChangeEmployeeAlertMonths,
  onResetAllEmployeeAlertMonths,
}) => {
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen) {
      setSearchQuery('');
    }
  }, [isOpen]);

  const employeeRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees
      .filter((emp) => {
        if (!q) return true;
        return (
          emp.name.toLowerCase().includes(q) ||
          emp.department.toLowerCase().includes(q) ||
          emp.jobTitle.toLowerCase().includes(q) ||
          (emp.employeeNumber && emp.employeeNumber.toLowerCase().includes(q))
        );
      })
      .map((emp) => ({
        emp,
        breakdown: calculateEmployeeSalary(emp, undefined, defaultAlertMonths),
      }));
  }, [employees, searchQuery, defaultAlertMonths]);

  const customCount = useMemo(
    () =>
      employees.filter(
        (emp) => typeof emp.customAlertMonths === 'number' && emp.customAlertMonths >= 1
      ).length,
    [employees]
  );

  const activeAlertsCount = useMemo(
    () =>
      employees.filter(
        (emp) =>
          calculateEmployeeSalary(emp, undefined, defaultAlertMonths).careerProgression
            .hasAnyRedAlert
      ).length,
    [employees, defaultAlertMonths]
  );

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs overflow-y-auto no-print"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-settings-modal-title"
        className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-3xl my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="bg-gradient-to-l from-emerald-800 to-teal-800 dark:from-emerald-900 dark:to-teal-950 text-white px-5 py-4 flex items-center justify-between border-b border-emerald-700/40 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 id="app-settings-modal-title" className="text-sm sm:text-base font-bold">
                إعدادات التطبيق وتنبيهات الاستحقاقات الوظيفية
              </h2>
              <p className="text-[11px] text-emerald-100">
                تخصيص مدة التنبيه المسبق باللون الأحمر للعلاوة والترفيع بشكل عام أو لكل موظف على حدة
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="إغلاق إعدادات التطبيق"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Global Default Setting Card */}
          <div className="bg-emerald-50/70 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <BellRing className="w-4 h-4" />
                </div>
                <div>
                  <label
                    htmlFor="app-settings-default-alert-months"
                    className="block text-xs font-extrabold text-emerald-950 dark:text-emerald-200"
                  >
                    المدة الافتراضية العامة للتنبيه المسبق
                  </label>
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5 leading-relaxed">
                    تُطبّق تلقائياً على جميع الموظفين الذين لم تُحدد لهم مدة مخصصة في الجدول أدناه، وتشمل لوحة التنبيه وإشعارات المتصفح والتقارير.
                  </p>
                </div>
              </div>

              <select
                id="app-settings-default-alert-months"
                value={defaultAlertMonths}
                onChange={(e) => onChangeDefaultAlertMonths(Number(e.target.value))}
                className="w-full sm:w-56 text-xs font-bold p-2.5 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/30 cursor-pointer shrink-0"
              >
                {ALERT_MONTH_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-emerald-200/70 dark:border-emerald-800/60 text-[11px] text-emerald-900 dark:text-emerald-200">
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>إجمالي الموظفين: {employees.length}</span>
              </span>
              <span className="text-emerald-300 dark:text-emerald-700">•</span>
              <span className="inline-flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                <span>تنبيهات نشطة حالياً: {activeAlertsCount}</span>
              </span>
              <span className="text-emerald-300 dark:text-emerald-700">•</span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>تخصيصات فردية: {customCount}</span>
              </span>
            </div>
          </div>

          {/* Per-Employee Advance Alert Customization */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                  تخصيص مدة التنبيه المسبق لكل موظف على حدة
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  يمكنك تحديد مدة مختلفة (مثلاً: قبل شهرين بدلاً من {formatArabicMonthsLabel(defaultAlertMonths)}) لأي موظف بشكل مستقل.
                </p>
              </div>

              {customCount > 0 && (
                <button
                  type="button"
                  onClick={onResetAllEmployeeAlertMonths}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة الكل للافتراضي</span>
                </button>
              )}
            </div>

            {/* Search filter */}
            {employees.length > 0 && (
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن موظف بالاسم أو القسم لتخصيص مدة التنبيه..."
                  className="w-full bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 pr-9 pl-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600"
                  aria-label="البحث عن موظف في إعدادات التنبيه"
                />
              </div>
            )}

            {/* Employee Customization List */}
            {employeeRows.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700">
                لا يوجد موظفون مطابقون لنتيجة البحث.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-700/80 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                {employeeRows.map(({ emp, breakdown }) => {
                  const cp = breakdown.careerProgression;
                  const isCustom = cp.isCustomAlertThreshold;
                  const selectValue =
                    typeof emp.customAlertMonths === 'number' && emp.customAlertMonths >= 1
                      ? String(emp.customAlertMonths)
                      : '';

                  return (
                    <div
                      key={emp.id}
                      className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isCustom
                          ? 'bg-amber-50/40 dark:bg-amber-950/15'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {emp.name}
                          </span>
                          <span className="text-[10px] text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-sm tabular-nums">
                            {emp.employmentType === 'government'
                              ? `درجة ${breakdown.effectiveGrade} / مرحلة ${breakdown.effectiveStage}`
                              : 'قطاع خاص'}
                          </span>
                          {isCustom && (
                            <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/70 border border-amber-300 dark:border-amber-800/70 px-1.5 py-0.5 rounded-sm">
                              مخصص: {formatArabicMonthsLabel(cp.alertThresholdMonths || defaultAlertMonths)}
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded-sm ${
                              cp.hasAnyRedAlert
                                ? 'bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300 border border-red-300 dark:border-red-800/70'
                                : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
                            }`}
                          >
                            {cp.hasAnyRedAlert ? 'تنبيه نشط' : 'عادي'}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>
                              العلاوة:{' '}
                              <strong
                                className={`font-mono ${
                                  cp.nextIncrement.isAlert
                                    ? 'text-red-700 dark:text-red-400'
                                    : 'text-slate-700 dark:text-slate-300'
                                }`}
                                dir="ltr"
                              >
                                {formatISODateDDMMYYYY(cp.nextIncrement.dueDate)}
                              </strong>
                            </span>
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">|</span>
                          <span>
                            الترفيع:{' '}
                            <strong
                              className={`font-mono ${
                                cp.nextPromotion.isAlert
                                  ? 'text-red-700 dark:text-red-400'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                              dir="ltr"
                            >
                              {formatISODateDDMMYYYY(cp.nextPromotion.dueDate)}
                            </strong>
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 sm:w-52">
                        <select
                          aria-label={`مدة التنبيه المسبق للموظف ${emp.name}`}
                          value={selectValue}
                          onChange={(e) => {
                            const val = e.target.value;
                            onChangeEmployeeAlertMonths(
                              emp.id,
                              val === '' ? undefined : Number(val)
                            );
                          }}
                          className={`w-full text-xs p-2 rounded-lg border cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                            isCustom
                              ? 'border-amber-400 dark:border-amber-700 bg-amber-50/70 dark:bg-amber-950/40 text-amber-950 dark:text-amber-200 font-bold'
                              : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <option value="">
                            الافتراضي العام ({formatArabicMonthsLabel(defaultAlertMonths)})
                          </option>
                          <option value="1">قبل شهر واحد (1)</option>
                          <option value="2">قبل شهرين (2)</option>
                          <option value="3">قبل 3 أشهر (3)</option>
                          <option value="4">قبل 4 أشهر (4)</option>
                          <option value="6">قبل 6 أشهر (6)</option>
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            تُحفظ التغييرات تلقائياً وتُطبق فوراً على التنبيهات وإشعارات المتصفح والتقارير.
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            تم
          </button>
        </div>
      </div>
    </div>
  );
};
