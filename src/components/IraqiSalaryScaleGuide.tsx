import React from 'react';
import { IRAQI_SALARY_GRADES, DEGREE_PERCENTAGES, DEGREE_LABELS, formatIQD } from '../utils/salary';
import { X, TableProperties, BookOpen, CheckCircle, Scale } from 'lucide-react';

interface IraqiSalaryScaleGuideProps {
  isOpen: boolean;
  onClose: () => void;
}

export const IraqiSalaryScaleGuide: React.FC<IraqiSalaryScaleGuideProps> = ({
  isOpen,
  onClose,
}) => {
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-xs overflow-y-auto no-print"
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl my-auto overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-slate-900 dark:bg-slate-950 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center">
              <Scale className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                دليل سلم الرواتب والمخصصات في العراق
              </h2>
              <p className="text-[11px] text-slate-300">
                وفق قانون رواتب موظفي الدولة والقطاع العام رقم 22 لسنة 2008 وتعديلاته وقانون التقاعد الموحد
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="إغلاق دليل سلم الرواتب"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 max-h-[75vh] overflow-y-auto space-y-5 text-xs text-slate-800 dark:text-slate-200">
          {/* Section 1: Salary Scale Table */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <TableProperties className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <span>جدول الدرجات الوظيفية وسنوات الخدمة (1 - 11) والعلاوة السنوية وسنوات الترفيع</span>
              </h3>
              <span className="text-[11px] bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 px-2 py-0.5 rounded-full font-medium">
                بآلاف الدنانير العراقية (مُحدّث ومعتمد)
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
              <table className="w-full text-center text-[11px] border-collapse">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold border-b border-slate-200 dark:border-slate-700">
                    <th className="p-2 text-right whitespace-nowrap sticky right-0 bg-slate-100 dark:bg-slate-800 z-10 border-l border-slate-200 dark:border-slate-700">
                      الدرجة الوظيفية
                    </th>
                    {Array.from({ length: 11 }, (_, i) => i + 1).map((stage) => (
                      <th key={stage} className="p-2 whitespace-nowrap font-mono">
                        {stage}
                      </th>
                    ))}
                    <th className="p-2 whitespace-nowrap bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border-r border-slate-200 dark:border-slate-700">
                      مقدار العلاوة
                    </th>
                    <th className="p-2 whitespace-nowrap bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-300 border-r border-slate-200 dark:border-slate-700">
                      سنوات الترفيع
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {Object.values(IRAQI_SALARY_GRADES).map((g) => (
                    <tr key={g.grade} className="hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors">
                      <td
                        className="p-2 text-right font-bold text-emerald-800 dark:text-emerald-300 whitespace-nowrap sticky right-0 bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800"
                        title={g.gradeName}
                      >
                        الدرجة {g.grade}
                      </td>
                      {Array.from({ length: 11 }, (_, i) => i + 1).map((stage) => {
                        const salary = g.baseSalary + (stage - 1) * g.increment;
                        return (
                          <td
                            key={stage}
                            className="p-2 font-mono text-slate-800 dark:text-slate-200 whitespace-nowrap"
                            dir="ltr"
                            title={`الدرجة ${g.grade} / المرحلة ${stage}: ${formatIQD(salary)}`}
                          >
                            {new Intl.NumberFormat('en-US').format(salary / 1000)}
                          </td>
                        );
                      })}
                      <td
                        className="p-2 font-mono font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap"
                        dir="ltr"
                      >
                        {g.increment / 1000}
                      </td>
                      <td className="p-2 font-mono font-bold text-blue-800 dark:text-blue-300 bg-blue-50/50 dark:bg-blue-950/30 border-r border-slate-200 dark:border-slate-800 whitespace-nowrap">
                        {g.promotionYears === null ? '—' : g.promotionYears}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-2.5 p-2.5 bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-lg text-[11px] text-emerald-950 dark:text-emerald-200 flex items-start gap-2">
              <div className="font-bold shrink-0">ملاحظة:</div>
              <div>
                الأرقام في الجدول أعلاه تمثل الراتب الاسمي بآلاف الدنانير (مثال: 910 تعني 910,000 د.ع، ومقدار العلاوة 20 يعني 20,000 د.ع سنوياً)، وتكون مدة الترفيع 4 سنوات للدرجات (6 - 10) و5 سنوات للدرجات (2 - 5) وتُحتسب تلقائياً داخل الحاسبة عند اختيار الدرجة والمرحلة.
              </div>
            </div>
          </div>

          {/* Section 2: Allowances and Entitlements */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Qualification Allowances */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-slate-50/70 dark:bg-slate-800/50">
              <h4 className="font-bold text-emerald-900 dark:text-emerald-300 text-xs mb-2 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>مخصصات الشهادة الدراسية الرسمية (نسبة من الراتب الاسمي)</span>
              </h4>
              <ul className="space-y-1.5 text-[11px] divide-y divide-slate-200 dark:divide-slate-700">
                <li className="flex justify-between py-1">
                  <span>شهادة الدكتوراه:</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">100% من الراتب الاسمي</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>شهادة الماجستير:</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">75% من الراتب الاسمي</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>الدبلوم العالي (بعد البكالوريوس):</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">65% من الراتب الاسمي</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>شهادة البكالوريوس الجامعية:</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">45% من الراتب الاسمي</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>دبلوم المعاهد الفنية (سنتان بعد الإعدادية):</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">35% من الراتب الاسمي</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>شهادة الإعدادية (أو ما يعادلها):</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">25% من الراتب الاسمي</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>شهادة المتوسطة:</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">15% من الراتب الاسمي</span>
                </li>
              </ul>
            </div>

            {/* Social & Other Allowances */}
            <div className="border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 bg-slate-50/70 dark:bg-slate-800/50">
              <h4 className="font-bold text-emerald-900 dark:text-emerald-300 text-xs mb-2 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                <span>المخصصات الاجتماعية والاستقطاعات النظامية</span>
              </h4>
              <ul className="space-y-1.5 text-[11px] divide-y divide-slate-200 dark:divide-slate-700">
                <li className="flex justify-between py-1">
                  <span>مخصصات الزوجية:</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">50,000 د.ع (للزوجة غير الموظفة)</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>مخصصات الأطفال:</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">10,000 د.ع لكل طفل (لغاية 4 أطفال = 40,000 د.ع)</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>التوقيفات التقاعدية (الموظف الحكومي):</span>
                  <span className="font-mono font-bold text-rose-700 dark:text-rose-400">10% من الراتب الاسمي (قانون التقاعد الموحد رقم 9 لسنة 2014)</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>استقطاع الحماية الاجتماعية:</span>
                  <span className="font-mono font-bold text-rose-700 dark:text-rose-400">0.25% من الراتب الاسمي (صندوق الحماية الاجتماعية)</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>ضريبة الدخل (الشرائح التصاعدية):</span>
                  <span className="font-mono font-bold text-rose-700 dark:text-rose-400">3%، 5%، 10%، 15% بعد السماح (2.5 مليون أعزب / 4.5 مليون متزوج)</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>الضمان الاجتماعي (موظف القطاع الخاص):</span>
                  <span className="font-mono font-bold text-rose-700 dark:text-rose-400">5% تستقطع من العامل و 12% يتحملها صاحب العمل</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>مخصصات المنصب والمسؤولية:</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">15% إلى 50% من الراتب الاسمي</span>
                </li>
                <li className="flex justify-between py-1">
                  <span>مخصصات الخطورة والمهنة:</span>
                  <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">20% إلى 50% (هندسية، صحية، أمنية، ميدانية)</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold text-white bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 rounded-lg transition-colors cursor-pointer"
          >
            إغلاق الدليل
          </button>
        </div>
      </div>
    </div>
  );
};
