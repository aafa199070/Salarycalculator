import React, { useMemo, useState } from 'react';
import {
  DEGREE_LABELS,
  DEGREE_PERCENTAGES,
  IRAQI_SALARY_GRADES,
  calculateEmployeeSalary,
  formatIQD,
} from '../utils/salary';
import { EducationDegree, MaritalStatus } from '../types/salary';
import { Calculator, Plus, Scale, TableProperties } from 'lucide-react';

interface ScaleWorkspaceProps {
  onAddWithGradeStage: (grade: number, stage: number) => void;
}

export const ScaleWorkspace: React.FC<ScaleWorkspaceProps> = ({ onAddWithGradeStage }) => {
  const [selectedGrade, setSelectedGrade] = useState<number>(5);
  const [selectedStage, setSelectedStage] = useState<number>(1);
  const [degree, setDegree] = useState<EducationDegree>('bachelor');
  const [maritalStatus, setMaritalStatus] = useState<MaritalStatus>('married');
  const [hazardPercentage, setHazardPercentage] = useState<number>(20);

  const simBreakdown = useMemo(() => {
    return calculateEmployeeSalary({
      id: 'scale-sim',
      name: 'محاكاة السلم',
      department: 'محاكاة',
      jobTitle: 'موظف',
      employmentType: 'government',
      grade: selectedGrade,
      stage: selectedStage,
      educationDegree: degree,
      maritalStatus,
      childrenCount: 0,
      hazardPercentage,
      transportAllowance: 30000,
      otherAllowances: 0,
      retirementRate: 10,
      socialProtectionRate: 0.25,
      taxCalculationMode: 'iraqi_brackets_base',
      loansAndInstallments: 0,
      absenceDays: 0,
      punishmentDeductions: 0,
      syndicateOrClubDeductions: 0,
      otherDeductions: 0,
    });
  }, [selectedGrade, selectedStage, degree, maritalStatus, hazardPercentage]);

  const gradeInfo = IRAQI_SALARY_GRADES[selectedGrade] || IRAQI_SALARY_GRADES[7];

  return (
    <div className="space-y-5">
      {/* Top Interactive Simulator Strip */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                سلم الرواتب المعتمد وحاسبة المحاكاة السريعة
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                اضغط على أي خلية في الجدول أدناه لتحديد الدرجة والمرحلة وحساب الراتب الصافي والمخصصات فوراً
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onAddWithGradeStage(selectedGrade, selectedStage)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة موظف بالدرجة {selectedGrade} / المرحلة {selectedStage}</span>
          </button>
        </div>

        {/* Interactive Controls + Live Output */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-4 items-stretch">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                الشهادة الدراسية
              </label>
              <select
                value={degree}
                onChange={(e) => setDegree(e.target.value as EducationDegree)}
                className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                {Object.entries(DEGREE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                الحالة الاجتماعية
              </label>
              <select
                value={maritalStatus}
                onChange={(e) => setMaritalStatus(e.target.value as MaritalStatus)}
                className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="single">أعزب</option>
                <option value="married">متزوج (الزوجة ربة بيت)</option>
                <option value="married_spouse_works">متزوج (الزوج موظف)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                نسبة الخطورة / المهنة (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                value={hazardPercentage}
                onChange={(e) => setHazardPercentage(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </div>

            <div className="sm:col-span-3 pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
              <span>
                الدرجة المختارة: <strong className="text-slate-900 dark:text-slate-100">{gradeInfo.gradeName}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                العلاوة السنوية: <strong className="font-mono text-emerald-700 dark:text-emerald-400" dir="ltr">{formatIQD(gradeInfo.increment)}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                الترفيع: <strong>{gradeInfo.promotionYears === null ? 'أعلى درجة' : `كل ${gradeInfo.promotionYears} سنوات`}</strong>
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700/80 p-3.5 grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">الراتب الاسمي</div>
              <div className="font-mono font-extrabold text-slate-900 dark:text-slate-100 mt-0.5 tabular-nums" dir="ltr">
                {formatIQD(simBreakdown.effectiveBaseSalary)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                المخصصات (شهادة {DEGREE_PERCENTAGES[degree]}% + خطورة)
              </div>
              <div className="font-mono font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums" dir="ltr">
                +{formatIQD(simBreakdown.totalAllowances)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">الاستقطاعات القانونية</div>
              <div className="font-mono font-extrabold text-red-600 dark:text-red-400 mt-0.5 tabular-nums" dir="ltr">
                -{formatIQD(simBreakdown.totalDeductions)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-emerald-800 dark:text-emerald-300 font-bold">صافي الراتب التقديري</div>
              <div className="font-mono font-black text-base text-emerald-800 dark:text-emerald-300 mt-0.5 tabular-nums" dir="ltr">
                {formatIQD(simBreakdown.netSalary)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full Interactive 10x11 Salary Scale Matrix */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <TableProperties className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
            <span>جدول الدرجات الوظيفية والمراحل (بآلاف الدنانير العراقية)</span>
          </h3>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Calculator className="w-3.5 h-3.5" />
            <span>الخلية المحددة: الدرجة {selectedGrade} / المرحلة {selectedStage}</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-center text-xs border-collapse tabular-nums">
            <thead>
              <tr className="bg-slate-100/90 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700">
                <th className="p-2.5 text-right whitespace-nowrap sticky right-0 bg-slate-100 dark:bg-slate-800 z-10 border-l border-slate-200 dark:border-slate-700">
                  الدرجة الوظيفية
                </th>
                {Array.from({ length: 11 }, (_, i) => i + 1).map((stage) => (
                  <th key={stage} className="p-2.5 whitespace-nowrap font-mono">
                    {stage}
                  </th>
                ))}
                <th className="p-2.5 whitespace-nowrap bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border-r border-slate-200 dark:border-slate-700">
                  العلاوة
                </th>
                <th className="p-2.5 whitespace-nowrap bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-300 border-r border-slate-200 dark:border-slate-700">
                  الترفيع
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {Object.values(IRAQI_SALARY_GRADES).map((g) => (
                <tr key={g.grade} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                  <td
                    className="p-2.5 text-right font-bold text-emerald-800 dark:text-emerald-300 whitespace-nowrap sticky right-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800"
                    title={g.gradeName}
                  >
                    الدرجة {g.grade}
                  </td>
                  {Array.from({ length: 11 }, (_, i) => i + 1).map((stage) => {
                    const salary = g.baseSalary + (stage - 1) * g.increment;
                    const isSelected = selectedGrade === g.grade && selectedStage === stage;
                    return (
                      <td key={stage} className="p-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedGrade(g.grade);
                            setSelectedStage(stage);
                          }}
                          className={`w-full py-1.5 px-2 rounded-md font-mono text-xs transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-emerald-600 text-white font-extrabold shadow-xs'
                              : 'text-slate-800 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                          }`}
                          dir="ltr"
                          title={`الدرجة ${g.grade} / المرحلة ${stage}: ${formatIQD(salary)}`}
                        >
                          {new Intl.NumberFormat('en-US').format(salary / 1000)}
                        </button>
                      </td>
                    );
                  })}
                  <td
                    className="p-2.5 font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/25 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap"
                    dir="ltr"
                  >
                    {g.increment / 1000}
                  </td>
                  <td className="p-2.5 font-mono font-bold text-blue-800 dark:text-blue-300 bg-blue-50/40 dark:bg-blue-950/25 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                    {g.promotionYears === null ? '—' : `${g.promotionYears} س`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
