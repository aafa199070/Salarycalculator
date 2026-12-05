import React from 'react';
import { PayrollSummary } from '../types/salary';
import { formatIQD } from '../utils/salary';
import {
  Wallet,
  TrendingUp,
  Gift,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { DeductionTooltip } from './DeductionTooltip';
import { getSummaryDeductionTooltip } from '../utils/deductionTooltips';

interface SummaryCardsProps {
  summary: PayrollSummary;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({ summary }) => {
  const gross = Math.max(1, summary.totalGrossSalaries);
  const basePct = Math.round((summary.totalBaseSalaries / gross) * 100);
  const allowancePct = Math.max(0, 100 - basePct);
  const deductionPct = Math.round((summary.totalDeductions / gross) * 100);
  const netPct = Math.max(0, 100 - deductionPct);

  return (
    <div className="space-y-3 no-print">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3.5">
        {/* 1. صافي الرواتب المستحقة (Net Salaries) */}
        <div className="bg-emerald-700 dark:bg-emerald-800 text-white rounded-xl p-4 border border-emerald-600/50 dark:border-emerald-700">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-emerald-100">
              صافي الرواتب المستحقة
            </span>
            <Wallet className="w-4 h-4 text-emerald-200 shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-black tracking-tight tabular-nums" dir="ltr">
            {formatIQD(summary.totalNetSalaries)}
          </div>
          <div className="text-[11px] text-emerald-100/90 mt-1.5 tabular-nums">
            بنسبة {netPct}% من الراتب الإجمالي
          </div>
        </div>

        {/* 2. إجمالي الرواتب الكلية (Gross Salaries) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 transition-colors duration-150">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              الراتب الإجمالي الكلي
            </span>
            <TrendingUp className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums" dir="ltr">
            {formatIQD(summary.totalGrossSalaries)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            الاسمي:{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-200" dir="ltr">
              {formatIQD(summary.totalBaseSalaries)}
            </span>
          </div>
        </div>

        {/* 3. إجمالي المخصصات (Total Allowances) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 transition-colors duration-150">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              مجموع المخصصات والزيادات
            </span>
            <Gift className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-amber-700 dark:text-amber-400 tabular-nums" dir="ltr">
            {formatIQD(summary.totalAllowances)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            تمثل {allowancePct}% من إجمالي الكشف
          </div>
        </div>

        {/* 4. إجمالي الاستقطاعات والتقاعد (Total Deductions) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 transition-colors duration-150">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              إجمالي الاستقطاعات
            </span>
            <ShieldAlert className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-red-700 dark:text-red-400 tabular-nums" dir="ltr">
            {formatIQD(summary.totalDeductions)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 flex flex-wrap items-center gap-1">
            <DeductionTooltip
              data={getSummaryDeductionTooltip('retirement', summary)}
              showIcon={false}
            >
              تقاعد
            </DeductionTooltip>
            <span aria-hidden="true">·</span>
            <DeductionTooltip
              data={getSummaryDeductionTooltip('social_protection', summary)}
              showIcon={false}
            >
              حماية
            </DeductionTooltip>
            <span aria-hidden="true">·</span>
            <DeductionTooltip
              data={getSummaryDeductionTooltip('tax', summary)}
              showIcon={false}
            >
              ضريبة
            </DeductionTooltip>
            <span className="tabular-nums">({deductionPct}%)</span>
          </div>
        </div>

        {/* 5. عدد الموظفين والمتوسط (Count & Average) */}
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 border border-slate-200 dark:border-slate-800 transition-colors duration-150">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              متوسط صافي الراتب
            </span>
            <Users className="w-4 h-4 text-slate-600 dark:text-slate-400 shrink-0" />
          </div>
          <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums" dir="ltr">
            {formatIQD(summary.averageNetSalary)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 tabular-nums">
            إجمالي الكادر: <strong className="text-slate-800 dark:text-slate-200">{summary.totalEmployees}</strong> موظف
          </div>
        </div>
      </div>

      {/* Compact Real Payroll Allocation Bar */}
      {summary.totalEmployees > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 dark:text-slate-300 tabular-nums">
            <span className="font-bold text-slate-800 dark:text-slate-100">توزيع الكشف المالي:</span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-700 dark:bg-slate-400 inline-block" />
              الاسمي ({basePct}%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
              المخصصات ({allowancePct}%)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-red-500 inline-block" />
              الاستقطاعات ({deductionPct}%)
            </span>
          </div>

          <div className="w-full sm:w-64 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex shrink-0">
            <div
              className="bg-slate-700 dark:bg-slate-400 h-full transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, basePct - deductionPct / 2))}%` }}
              title={`الرواتب الاسمية: ${formatIQD(summary.totalBaseSalaries)}`}
            />
            <div
              className="bg-emerald-600 h-full transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, allowancePct - deductionPct / 2))}%` }}
              title={`المخصصات: ${formatIQD(summary.totalAllowances)}`}
            />
            <div
              className="bg-red-500 h-full transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, deductionPct))}%` }}
              title={`الاستقطاعات: ${formatIQD(summary.totalDeductions)}`}
            />
          </div>
        </div>
      )}
    </div>
  );
};
