import React, { useEffect, useState } from 'react';
import { SalaryBreakdown } from '../types/salary';
import { formatIQD, formatISODateDDMMYYYY } from '../utils/salary';
import { X, Printer, Download, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { DeductionTooltip } from './DeductionTooltip';
import { getEmployeeDeductionTooltip } from '../utils/deductionTooltips';
import {
  downloadPdfBlob,
  generateSingleEmployeePayslipPdf,
} from '../services/payrollPdf';

interface PayslipModalProps {
  isOpen: boolean;
  onClose: () => void;
  breakdown: SalaryBreakdown | null;
  monthLabel: string;
  selectedMonth?: string;
}

export const PayslipModal: React.FC<PayslipModalProps> = ({
  isOpen,
  onClose,
  breakdown,
  monthLabel,
  selectedMonth,
}) => {
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.classList.add('printing-single-payslip');
    } else {
      document.body.classList.remove('printing-single-payslip');
      setPdfFeedback(null);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.classList.remove('printing-single-payslip');
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    setPdfFeedback(null);
  }, [breakdown?.id, monthLabel]);

  if (!isOpen || !breakdown) return null;

  const emp = breakdown.employee;
  const cp = breakdown.careerProgression;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    setPdfFeedback(null);
    try {
      const result = await generateSingleEmployeePayslipPdf({
        breakdown,
        monthLabel,
        selectedMonth,
      });
      downloadPdfBlob(result.blob, result.fileName);
      setPdfFeedback({
        type: 'success',
        message: `تم تنزيل قسيمة الراتب بصيغة PDF (${result.fileName})`,
      });
    } catch (error) {
      console.error('Single employee PDF export error:', error);
      setPdfFeedback({
        type: 'error',
        message: 'تعذر إنشاء ملف PDF حالياً. يمكنك استخدام زر "طباعة القسيمة" والحفظ كـ PDF من المتصفح.',
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="single-payslip-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="payslip-modal-backdrop fixed inset-0 z-50 flex items-start justify-center p-2 sm:p-5 bg-slate-900/70 dark:bg-slate-950/85 backdrop-blur-xs overflow-y-auto"
    >
      <div className="payslip-modal-card bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-4xl my-auto overflow-hidden flex flex-col max-h-[calc(100vh-2.5rem)] print:max-h-none">
        {/* Modal Print & PDF Toolbar (hidden when printing) */}
        <div className="bg-slate-900 dark:bg-slate-950 text-white px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 no-print shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-600/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h2
                id="single-payslip-modal-title"
                className="text-xs sm:text-sm font-bold text-white truncate"
              >
                نافذة طباعة كشف موظف واحد — قسيمة الراتب (PDF)
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {emp.name} · {monthLabel} · تنسيق A4 جاهز للطباعة والحفظ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isDownloadingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label="تحميل قسيمة الراتب بصيغة PDF"
            >
              {isDownloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isDownloadingPdf ? 'جاري تجهيز PDF...' : 'تحميل PDF احترافي'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              aria-label="طباعة قسيمة الراتب"
            >
              <Printer className="w-3.5 h-3.5 text-emerald-400" />
              <span>طباعة القسيمة</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              aria-label="إغلاق نافذة قسيمة الراتب"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Status feedback bar */}
        {pdfFeedback && (
          <div
            role="status"
            className={`no-print px-5 py-2 text-xs flex items-center justify-between gap-2 border-b shrink-0 ${
              pdfFeedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                : 'bg-red-50 dark:bg-red-950/60 text-red-800 dark:text-red-200 border-red-200 dark:border-red-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {pdfFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400" />
              )}
              <span>{pdfFeedback.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setPdfFeedback(null)}
              className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="إغلاق الرسالة"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Drafting Paper Tray Framing Crisp White A4 Payslip Sheet */}
        <div className="payslip-paper-tray bg-slate-100 dark:bg-slate-800/90 p-3 sm:p-6 overflow-y-auto print:overflow-visible">
          <div className="print-single-slip bg-white text-slate-900 rounded-xl border border-slate-300 shadow-sm p-5 sm:p-7 max-w-[794px] mx-auto">
            {/* Official Document Header */}
            <div className="border-b-2 border-slate-900 pb-4 mb-5">
              <div className="flex items-center justify-between gap-4">
                <div className="text-right">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">جمهورية العراق</h3>
                  <h4 className="text-xs font-bold text-slate-700">دائرة الشؤون الإدارية والمالية</h4>
                  <p className="text-[11px] text-slate-500">قسم الرواتب والمخصصات</p>
                </div>

                <div className="text-center">
                  <div className="w-11 h-11 mx-auto rounded-full border-2 border-emerald-800 flex items-center justify-center font-extrabold text-emerald-900 text-xs mb-1.5">
                    عراق
                  </div>
                  <h2 className="text-base sm:text-lg font-black text-slate-900">
                    قسيمة استحقاق راتب شهري
                  </h2>
                  <p className="text-xs font-bold text-emerald-800 mt-0.5">
                    كشف موظف واحد · لشهر: {monthLabel}
                  </p>
                </div>

                <div className="text-left text-xs font-mono tabular-nums">
                  <p className="text-[10px] text-slate-500 font-sans">رقم القسيمة:</p>
                  <p className="font-bold text-slate-900">PAY-{emp.id.replace('emp-', '')}</p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    تاريخ الإصدار: {new Date().toLocaleDateString('ar-IQ')}
                  </p>
                </div>
              </div>
            </div>

            {/* Employee Info Grid */}
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 mb-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
                <div>
                  <span className="text-slate-500 block text-[10px]">اسم الموظف:</span>
                  <span className="font-bold text-slate-900">{emp.name}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">الرقم الوظيفي:</span>
                  <span className="font-mono font-semibold text-slate-800 tabular-nums">
                    {emp.employeeNumber || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">الدائرة / القسم:</span>
                  <span className="font-semibold text-slate-800">{emp.department}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">العنوان الوظيفي:</span>
                  <span className="font-semibold text-slate-800">{emp.jobTitle}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">نوع التوظيف:</span>
                  <span className="font-semibold text-slate-800">
                    {emp.employmentType === 'government' ? 'ملاك دائم (حكومي)' : 'عقد قطاع خاص'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">الدرجة والمرحلة:</span>
                  <span className="font-mono font-bold text-blue-800 tabular-nums block">
                    {emp.employmentType === 'government'
                      ? `الدرجة ${breakdown.effectiveGrade} / المرحلة ${breakdown.effectiveStage}`
                      : 'خارج السلم'}
                  </span>
                  {emp.employmentType === 'government' && breakdown.autoAdvancement.hasAutoAdvanced && (
                    <span className="block text-[10px] font-semibold text-emerald-700 tabular-nums mt-0.5">
                      محدّث تلقائياً (من د {breakdown.autoAdvancement.originalGrade} / م {breakdown.autoAdvancement.originalStage})
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">الحالة الاجتماعية:</span>
                  <span className="font-semibold text-slate-800">
                    {emp.maritalStatus === 'married'
                      ? 'متزوج'
                      : emp.maritalStatus === 'married_spouse_works'
                      ? 'متزوج (الزوج موظف)'
                      : 'أعزب'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">الأطفال المستحقين:</span>
                  <span className="font-semibold text-slate-800 tabular-nums">
                    {emp.childrenCount || 0} أطفال
                  </span>
                </div>
              </div>

              {(cp.nextIncrement.dueDate ||
                cp.nextPromotion.dueDate ||
                cp.totalThanksCreditMonths > 0 ||
                cp.addedService.hasAddedService) && (
                <div className="mt-3 pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <span className="text-slate-500">العلاوة القادمة: </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        cp.nextIncrement.isAlert ? 'text-red-700' : 'text-slate-800'
                      }`}
                    >
                      <span dir="ltr">{formatISODateDDMMYYYY(cp.nextIncrement.dueDate)}</span> ({cp.nextIncrement.statusLabel})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">الترفيع القادم: </span>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        cp.nextPromotion.isAlert ? 'text-red-700' : 'text-slate-800'
                      }`}
                    >
                      <span dir="ltr">{formatISODateDDMMYYYY(cp.nextPromotion.dueDate)}</span> ({cp.nextPromotion.statusLabel})
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">قِدَم كتب الشكر: </span>
                    <span className="font-mono font-bold text-emerald-800 tabular-nums">
                      {cp.totalThanksCreditMonths} شهر
                    </span>
                  </div>
                  {cp.addedService.hasAddedService && (
                    <div>
                      <span className="text-slate-500">{cp.addedService.serviceType}: </span>
                      <span className="font-bold text-teal-800">
                        {cp.addedService.formattedDuration} (
                        {cp.addedService.direction === 'delay' ? 'تأخير' : 'تقديم'})
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Calculations Tables (Side by Side) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5 text-xs items-stretch">
              {/* Allowances Table */}
              <div className="border border-emerald-200 rounded-xl overflow-hidden flex flex-col">
                <div className="bg-emerald-700 text-white font-bold px-3.5 py-2 flex justify-between items-center text-xs">
                  <span>المستحقات والمخصصات</span>
                  <span className="text-[10px] text-emerald-100 font-normal">بالدينار العراقي</span>
                </div>
                <div className="p-3 divide-y divide-slate-100 text-xs flex-1 flex flex-col justify-between">
                  <div className="divide-y divide-slate-100">
                    <div className="flex justify-between py-1.5 font-bold text-slate-900">
                      <span>الراتب الاسمي الأساسي:</span>
                      <span className="font-mono tabular-nums" dir="ltr">
                        {formatIQD(breakdown.effectiveBaseSalary)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 text-slate-700">
                      <span>مخصصات الشهادة الدراسية:</span>
                      <span className="font-mono text-emerald-800 tabular-nums" dir="ltr">
                        +{formatIQD(breakdown.degreeAllowanceAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 text-slate-700">
                      <span>مخصصات الزوجية:</span>
                      <span className="font-mono text-emerald-800 tabular-nums" dir="ltr">
                        +{formatIQD(breakdown.maritalAllowanceAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 text-slate-700">
                      <span>مخصصات الأطفال:</span>
                      <span className="font-mono text-emerald-800 tabular-nums" dir="ltr">
                        +{formatIQD(breakdown.childrenAllowanceAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 text-slate-700">
                      <span>مخصصات المنصب والمسؤولية:</span>
                      <span className="font-mono text-emerald-800 tabular-nums" dir="ltr">
                        +{formatIQD(breakdown.positionAllowanceAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 text-slate-700">
                      <span>مخصصات الخطورة والمهنة:</span>
                      <span className="font-mono text-emerald-800 tabular-nums" dir="ltr">
                        +{formatIQD(breakdown.hazardAllowanceAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 text-slate-700">
                      <span>مخصصات النقل والموقع:</span>
                      <span className="font-mono text-emerald-800 tabular-nums" dir="ltr">
                        +{formatIQD(breakdown.transportAllowanceAmount)}
                      </span>
                    </div>
                    {breakdown.specialBonusAmount + breakdown.otherAllowancesAmount > 0 && (
                      <div className="flex justify-between py-1.5 text-slate-700">
                        <span>مخصصات أخرى وحرفية:</span>
                        <span className="font-mono text-emerald-800 tabular-nums" dir="ltr">
                          +{formatIQD(breakdown.specialBonusAmount + breakdown.otherAllowancesAmount)}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex justify-between pt-2.5 mt-1 font-extrabold text-emerald-900 border-t-2 border-emerald-200">
                    <span>إجمالي الراتب الكلي (Gross):</span>
                    <span className="font-mono tabular-nums" dir="ltr">
                      {formatIQD(breakdown.grossSalary)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Deductions Table */}
              <div className="border border-red-200 rounded-xl overflow-hidden flex flex-col">
                <div className="bg-red-700 text-white font-bold px-3.5 py-2 flex justify-between items-center text-xs">
                  <span>الاستقطاعات القانونية والمالية</span>
                  <span className="text-[10px] text-red-100 font-normal">بالدينار العراقي</span>
                </div>
                <div className="p-3 divide-y divide-slate-100 text-xs flex-1 flex flex-col justify-between">
                  <div className="divide-y divide-slate-100">
                    <div className="flex justify-between items-center py-1.5 text-slate-700">
                      <DeductionTooltip
                        data={getEmployeeDeductionTooltip('retirement', breakdown)}
                        className="text-slate-700"
                      >
                        التوقيفات التقاعدية ({emp.retirementRate ?? 10}%):
                      </DeductionTooltip>
                      <span className="font-mono text-red-700 tabular-nums" dir="ltr">
                        -{formatIQD(breakdown.retirementDeductionAmount)}
                      </span>
                    </div>
                    {(breakdown.socialProtectionDeductionAmount > 0 ||
                      emp.employmentType === 'government') && (
                      <div className="flex justify-between items-center py-1.5 text-slate-700">
                        <DeductionTooltip
                          data={getEmployeeDeductionTooltip('social_protection', breakdown)}
                          className="text-slate-700"
                        >
                          الحماية الاجتماعية ({emp.socialProtectionRate ?? 0.25}%):
                        </DeductionTooltip>
                        <span className="font-mono text-red-700 tabular-nums" dir="ltr">
                          -{formatIQD(breakdown.socialProtectionDeductionAmount)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between items-center py-1.5 text-slate-700">
                      <DeductionTooltip
                        data={getEmployeeDeductionTooltip('tax', breakdown)}
                        className="text-slate-700"
                      >
                        ضريبة الدخل:
                      </DeductionTooltip>
                      <span className="font-mono text-red-700 tabular-nums" dir="ltr">
                        -{formatIQD(breakdown.incomeTaxAmount)}
                      </span>
                    </div>
                    <div className="flex justify-between py-1.5 text-slate-700">
                      <span>أقساط السلف والقروض:</span>
                      <span className="font-mono text-red-700 tabular-nums" dir="ltr">
                        -{formatIQD(breakdown.loansAndInstallmentsAmount)}
                      </span>
                    </div>
                    {breakdown.absenceDeductionAmount > 0 && (
                      <div className="flex justify-between py-1.5 text-slate-700">
                        <span>استقطاع أيام الغياب ({emp.absenceDays} يوم):</span>
                        <span className="font-mono text-red-700 tabular-nums" dir="ltr">
                          -{formatIQD(breakdown.absenceDeductionAmount)}
                        </span>
                      </div>
                    )}
                    {breakdown.punishmentDeductionAmount +
                      breakdown.syndicateDeductionAmount +
                      breakdown.otherDeductionsAmount >
                      0 && (
                      <div className="flex justify-between py-1.5 text-slate-700">
                        <span>اشتراك نقابة وغرامات:</span>
                        <span className="font-mono text-red-700 tabular-nums" dir="ltr">
                          -
                          {formatIQD(
                            breakdown.punishmentDeductionAmount +
                              breakdown.syndicateDeductionAmount +
                              breakdown.otherDeductionsAmount
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex justify-between pt-2.5 mt-1 font-extrabold text-red-900 border-t-2 border-red-200">
                    <span>مجموع الاستقطاعات:</span>
                    <span className="font-mono tabular-nums" dir="ltr">
                      -{formatIQD(breakdown.totalDeductions)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Final Net Salary Banner & Tafqeet */}
            <div className="bg-emerald-50 rounded-xl p-4 border-2 border-emerald-400 mb-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200 pb-2.5 mb-2.5">
                <span className="text-sm font-black text-emerald-950">
                  صافي الراتب المستحق للصرف النهائي:
                </span>
                <span
                  className="text-xl sm:text-2xl font-black text-emerald-900 font-mono tabular-nums"
                  dir="ltr"
                >
                  {formatIQD(breakdown.netSalary)}
                </span>
              </div>
              <div className="text-xs font-bold text-emerald-900 flex flex-wrap items-center gap-1.5">
                <span>التفقيط:</span>
                <span className="text-emerald-950 underline decoration-emerald-500 underline-offset-4">
                  {breakdown.netSalaryWords}
                </span>
              </div>
            </div>

            {emp.notes && (
              <div className="mb-5 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 text-xs text-slate-700">
                <strong>ملاحظات:</strong> {emp.notes}
              </div>
            )}

            {/* Official Signatures */}
            <div className="pt-4 border-t border-slate-300">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center text-[11px] font-semibold text-slate-700">
                <div>
                  <p className="text-slate-500 mb-7">منظم القسيمة (المحاسب)</p>
                  <p className="border-t border-dotted border-slate-400 pt-1">التوقيع والختم</p>
                </div>
                <div>
                  <p className="text-slate-500 mb-7">تدقيق الحسابات</p>
                  <p className="border-t border-dotted border-slate-400 pt-1">التوقيع والختم</p>
                </div>
                <div>
                  <p className="text-slate-500 mb-7">مصادقة المدير المالي</p>
                  <p className="border-t border-dotted border-slate-400 pt-1">التوقيع والختم</p>
                </div>
                <div>
                  <p className="text-slate-500 mb-7">توقيع الموظف بالاستلام</p>
                  <p className="border-t border-dotted border-slate-400 pt-1">التوقيع / البصمة</p>
                </div>
              </div>
            </div>

            <div className="mt-4 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
              <span>صادر عن نظام كشف الرواتب العراقي (IQD)</span>
              <span>متوافق مع قانون رواتب موظفي الدولة رقم 22 لسنة 2008 وتعديلاته</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
