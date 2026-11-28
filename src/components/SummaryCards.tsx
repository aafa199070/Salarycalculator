import React from 'react';
import { PayrollSummary } from '../types/salary';
import { formatIQD } from '../utils/salary';
import {
  Wallet,
  TrendingUp,
  Gift,
  ShieldAlert,
  Users,
  Coins,
} from 'lucide-react';
import { DeductionTooltip } from './DeductionTooltip';
import { getSummaryDeductionTooltip } from '../utils/deductionTooltips';

interface SummaryCardsProps {
  summary: PayrollSummary;
}

export const SummaryCards: React.FC<SummaryCardsProps> = ({ summary }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 no-print">
      {/* 1. صافي الرواتب المستحقة (Net Salaries) */}
      <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-xl p-4 shadow-sm border border-emerald-500/30 relative overflow-hidden">
        <div className="absolute -left-3 -bottom-3 w-20 h-20 bg-white/10 rounded-full blur-xs pointer-events-none"></div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-emerald-100">
            صافي الرواتب المستحقة للصرف
          </span>
          <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
            <Wallet className="w-4 h-4 text-white" />
          </div>
        </div>
        <div className="text-xl sm:text-2xl font-black tracking-tight" dir="ltr">
          {formatIQD(summary.totalNetSalaries)}
        </div>
        <div className="text-[11px] text-emerald-100/90 mt-1.5 flex items-center gap-1">
          <span>المبلغ الفعلي للدفع بالدينار العراقي</span>
        </div>
      </div>

      {/* 2. إجمالي الرواتب الكلية (Gross Salaries) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 shadow-xs border border-slate-200 dark:border-slate-800 transition-colors duration-150">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            الراتب الإجمالي الكلي (Gross)
          </span>
          <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/70 text-blue-600 dark:text-blue-400 flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums" dir="ltr">
          {formatIQD(summary.totalGrossSalaries)}
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
          الاسمي: <span className="font-semibold text-slate-700 dark:text-slate-200" dir="ltr">{formatIQD(summary.totalBaseSalaries)}</span>
        </div>
      </div>

      {/* 3. إجمالي المخصصات (Total Allowances) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 shadow-xs border border-slate-200 dark:border-slate-800 transition-colors duration-150">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            مجموع المخصصات والزيادات
          </span>
          <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/70 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <Gift className="w-4 h-4" />
          </div>
        </div>
        <div className="text-lg sm:text-xl font-bold text-amber-700 dark:text-amber-400 tabular-nums" dir="ltr">
          {formatIQD(summary.totalAllowances)}
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
          شهادة، زوجية، أطفال، خطورة ومنصب
        </div>
      </div>

      {/* 4. إجمالي الاستقطاعات والتقاعد (Total Deductions) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 shadow-xs border border-slate-200 dark:border-slate-800 transition-colors duration-150">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            الاستقطاعات والتقاعد (10%)
          </span>
          <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-950/70 text-red-600 dark:text-red-400 flex items-center justify-center">
            <ShieldAlert className="w-4 h-4" />
          </div>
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
          <span>:</span>
          <span className="font-semibold text-slate-700 dark:text-slate-200" dir="ltr">
            {formatIQD(summary.totalRetirementDeductions)}
          </span>
          <span>|</span>
          <DeductionTooltip
            data={getSummaryDeductionTooltip('social_protection', summary)}
            showIcon={false}
          >
            حماية
          </DeductionTooltip>
          <span>و</span>
          <DeductionTooltip
            data={getSummaryDeductionTooltip('tax', summary)}
            showIcon={false}
          >
            ضريبة
          </DeductionTooltip>
          <span>وسلف</span>
        </div>
      </div>

      {/* 5. عدد الموظفين والمتوسط (Count & Average) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 shadow-xs border border-slate-200 dark:border-slate-800 transition-colors duration-150">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            متوسط الراتب / الموظفين
          </span>
          <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/70 text-purple-600 dark:text-purple-400 flex items-center justify-center">
            <Users className="w-4 h-4" />
          </div>
        </div>
        <div className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums" dir="ltr">
          {formatIQD(summary.averageNetSalary)}
        </div>
        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
          لكل موظف من أصل <strong className="text-slate-800 dark:text-slate-200">{summary.totalEmployees}</strong> موظف
        </div>
      </div>
    </div>
  );
};
