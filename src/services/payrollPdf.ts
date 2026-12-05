import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas-pro';
import { AdvanceAlertItem, GeneratedPdfResult } from '../types/delivery';
import { PayrollSummary, SalaryBreakdown } from '../types/salary';
import { formatIQD, formatISODateDDMMYYYY, tafqeetIraqiDinar } from '../utils/salary';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function generatePayrollSummaryPdf(params: {
  breakdowns: SalaryBreakdown[];
  summary: PayrollSummary;
  monthLabel: string;
  selectedMonth: string;
  alertItems: AdvanceAlertItem[];
  advanceAlertMonths: number;
}): Promise<GeneratedPdfResult> {
  const {
    breakdowns,
    summary,
    monthLabel,
    selectedMonth,
    alertItems,
    advanceAlertMonths,
  } = params;

  const container = document.createElement('div');
  container.setAttribute('dir', 'rtl');
  container.style.position = 'fixed';
  container.style.left = '-12000px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.backgroundColor = '#ffffff';
  container.style.color = '#0f172a';
  container.style.fontFamily = "'Cairo', Tahoma, Arial, sans-serif";
  container.style.padding = '28px 30px';
  container.style.boxSizing = 'border-box';
  container.style.lineHeight = '1.5';

  const issueDate = new Date().toLocaleDateString('ar-IQ');

  const employeeRowsHtml = breakdowns
    .map((b, idx) => {
      const emp = b.employee;
      const gradeLabel =
        emp.employmentType === 'government'
          ? `د ${b.effectiveGrade} / م ${b.effectiveStage}`
          : 'قطاع خاص';
      const autoNote =
        emp.employmentType === 'government' && b.autoAdvancement.hasAutoAdvanced
          ? `<div style="font-size:8.5px; color:#047857; font-weight:600;">تحديث تلقائي (من د ${b.autoAdvancement.originalGrade}/م ${b.autoAdvancement.originalStage})</div>`
          : '';
      const bg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
      return `
        <tr style="background:${bg}; border-bottom:1px solid #e2e8f0;">
          <td style="padding:7px 6px; text-align:center; color:#64748b; font-size:10px;">${idx + 1}</td>
          <td style="padding:7px 8px; font-weight:700; color:#0f172a; font-size:11px;">
            ${escapeHtml(emp.name)}
            <div style="font-weight:400; color:#64748b; font-size:9px;">${escapeHtml(emp.department || '')}</div>
          </td>
          <td style="padding:7px 6px; font-size:10px; color:#1e293b;">
            ${escapeHtml(gradeLabel)}
            ${autoNote}
          </td>
          <td style="padding:7px 6px; text-align:left; font-size:10px; direction:ltr;">${escapeHtml(formatIQD(b.effectiveBaseSalary))}</td>
          <td style="padding:7px 6px; text-align:left; font-size:10px; color:#047857; direction:ltr;">+${escapeHtml(formatIQD(b.totalAllowances))}</td>
          <td style="padding:7px 6px; text-align:left; font-size:10px; color:#b91c1c; direction:ltr;">-${escapeHtml(formatIQD(b.totalDeductions))}</td>
          <td style="padding:7px 8px; text-align:left; font-size:11px; font-weight:800; color:#065f46; background:#ecfdf5; direction:ltr;">${escapeHtml(formatIQD(b.netSalary))}</td>
        </tr>
      `;
    })
    .join('');

  const alertsSectionHtml =
    alertItems.length > 0
      ? `
        <div style="margin-top:18px; border:1px solid #fca5a5; background:#fef2f2; border-radius:10px; padding:12px 14px;">
          <div style="font-size:12px; font-weight:800; color:#991b1b; margin-bottom:6px;">
            تنبيه مسبق للاستحقاقات الوظيفية (خلال ${advanceAlertMonths} ${advanceAlertMonths === 1 ? 'شهر' : advanceAlertMonths === 2 ? 'شهرين' : 'أشهر'} قادمة أو مستحقة): ${alertItems.length} موظف
          </div>
          <table style="width:100%; border-collapse:collapse; font-size:10px;">
            <thead>
              <tr style="background:#fee2e2; color:#7f1d1d;">
                <th style="padding:5px 6px; text-align:right;">الموظف</th>
                <th style="padding:5px 6px; text-align:right;">العلاوة القادمة</th>
                <th style="padding:5px 6px; text-align:right;">الترفيع القادم</th>
                <th style="padding:5px 6px; text-align:center;">قدم كتب الشكر</th>
              </tr>
            </thead>
            <tbody>
              ${alertItems
                .map(({ breakdown, incrementSoon, promotionSoon }) => {
                  const cp = breakdown.careerProgression;
                  return `
                    <tr style="border-top:1px solid #fecaca; background:#ffffff;">
                      <td style="padding:5px 6px; font-weight:700; color:#0f172a;">${escapeHtml(breakdown.employee.name)}</td>
                      <td style="padding:5px 6px; color:${incrementSoon ? '#b91c1c' : '#475569'}; font-weight:${incrementSoon ? '700' : '400'};">
                        ${cp.nextIncrement.dueDate ? `${escapeHtml(cp.nextIncrement.dueDate)} (${escapeHtml(cp.nextIncrement.statusLabel)})` : '—'}
                      </td>
                      <td style="padding:5px 6px; color:${promotionSoon ? '#b91c1c' : '#475569'}; font-weight:${promotionSoon ? '700' : '400'};">
                        ${cp.nextPromotion.dueDate ? `${escapeHtml(cp.nextPromotion.dueDate)} (${escapeHtml(cp.nextPromotion.statusLabel)})` : '—'}
                      </td>
                      <td style="padding:5px 6px; text-align:center; color:#065f46; font-weight:700;">
                        ${cp.totalThanksCreditMonths} شهر
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      `
      : `
        <div style="margin-top:16px; border:1px solid #cbd5e1; background:#f8fafc; border-radius:10px; padding:10px 14px; font-size:11px; color:#475569;">
          لا توجد استحقاقات علاوة أو ترفيع قريبة ضمن نافذة التنبيه المحددة (${advanceAlertMonths} أشهر).
        </div>
      `;

  container.innerHTML = `
    <div style="border-bottom:2px solid #065f46; padding-bottom:12px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center;">
      <div>
        <div style="font-size:11px; color:#047857; font-weight:700;">جمهورية العراق • نظام كشف الرواتب العراقي</div>
        <h1 style="margin:2px 0 0 0; font-size:18px; font-weight:800; color:#0f172a;">
          الملخص الشهري لرواتب الموظفين والاستحقاقات
        </h1>
        <div style="font-size:12px; font-weight:700; color:#065f46; margin-top:2px;">
          لشهر: ${escapeHtml(monthLabel)}
        </div>
      </div>
      <div style="text-align:left; font-size:10px; color:#475569;">
        <div>تاريخ التقرير: <strong>${escapeHtml(issueDate)}</strong></div>
        <div>عدد الموظفين: <strong>${summary.totalEmployees}</strong></div>
        <div>العملة: <strong>الدينار العراقي (IQD)</strong></div>
      </div>
    </div>

    <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:10px; margin-bottom:16px;">
      <div style="background:#ecfdf5; border:1px solid #6ee7b7; border-radius:8px; padding:10px;">
        <div style="font-size:10px; color:#065f46; font-weight:700;">صافي الرواتب المستحقة</div>
        <div style="font-size:13px; font-weight:800; color:#064e3b; margin-top:4px; direction:ltr; text-align:right;">${escapeHtml(formatIQD(summary.totalNetSalaries))}</div>
      </div>
      <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:10px;">
        <div style="font-size:10px; color:#475569; font-weight:700;">الراتب الإجمالي الكلي</div>
        <div style="font-size:13px; font-weight:800; color:#0f172a; margin-top:4px; direction:ltr; text-align:right;">${escapeHtml(formatIQD(summary.totalGrossSalaries))}</div>
      </div>
      <div style="background:#fffbeb; border:1px solid #fcd34d; border-radius:8px; padding:10px;">
        <div style="font-size:10px; color:#92400e; font-weight:700;">إجمالي المخصصات</div>
        <div style="font-size:13px; font-weight:800; color:#b45309; margin-top:4px; direction:ltr; text-align:right;">${escapeHtml(formatIQD(summary.totalAllowances))}</div>
      </div>
      <div style="background:#fef2f2; border:1px solid #fca5a5; border-radius:8px; padding:10px;">
        <div style="font-size:10px; color:#991b1b; font-weight:700;">إجمالي الاستقطاعات</div>
        <div style="font-size:13px; font-weight:800; color:#b91c1c; margin-top:4px; direction:ltr; text-align:right;">${escapeHtml(formatIQD(summary.totalDeductions))}</div>
      </div>
    </div>

    <div style="background:#f1f5f9; border:1px solid #cbd5e1; border-radius:8px; padding:8px 12px; margin-bottom:14px; font-size:10px; color:#334155;">
      <strong>تفاصيل الاستقطاعات الكلية:</strong>
      توقيفات تقاعدية: <span style="direction:ltr; display:inline-block;">${escapeHtml(formatIQD(summary.totalRetirementDeductions))}</span>
      &nbsp;|&nbsp;
      حماية اجتماعية: <span style="direction:ltr; display:inline-block;">${escapeHtml(formatIQD(summary.totalSocialProtectionDeductions))}</span>
      &nbsp;|&nbsp;
      ضريبة الدخل: <span style="direction:ltr; display:inline-block;">${escapeHtml(formatIQD(summary.totalTaxDeductions))}</span>
      &nbsp;|&nbsp;
      سلف واستقطاعات أخرى: <span style="direction:ltr; display:inline-block;">${escapeHtml(formatIQD(summary.totalLoansAndDeductions))}</span>
    </div>

    <table style="width:100%; border-collapse:collapse; border:1px solid #cbd5e1; border-radius:8px; overflow:hidden;">
      <thead>
        <tr style="background:#065f46; color:#ffffff; font-size:10px;">
          <th style="padding:8px 6px; text-align:center;">ت</th>
          <th style="padding:8px 8px; text-align:right;">اسم الموظف والقسم</th>
          <th style="padding:8px 6px; text-align:right;">الدرجة</th>
          <th style="padding:8px 6px; text-align:left;">الاسمي</th>
          <th style="padding:8px 6px; text-align:left;">المخصصات</th>
          <th style="padding:8px 6px; text-align:left;">الاستقطاعات</th>
          <th style="padding:8px 8px; text-align:left;">صافي الراتب</th>
        </tr>
      </thead>
      <tbody>
        ${employeeRowsHtml}
      </tbody>
    </table>

    <div style="margin-top:10px; font-size:10px; color:#065f46; font-weight:700; background:#ecfdf5; border:1px solid #a7f3d0; padding:7px 10px; border-radius:6px;">
      صافي المجموع كتابةً: ${escapeHtml(tafqeetIraqiDinar(summary.totalNetSalaries))}
    </div>

    ${alertsSectionHtml}

    <div style="margin-top:16px; border-top:1px solid #e2e8f0; padding-top:8px; font-size:9px; color:#64748b; display:flex; justify-content:space-between;">
      <span>صادر عن نظام كشف الرواتب العراقي (IQD)</span>
      <span>متوافق مع قانون رواتب موظفي الدولة رقم 22 لسنة 2008 وتعديلاته</span>
    </div>
  `;

  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const contentWidth = pageWidth - margin * 2;
    const contentHeightPerPage = pageHeight - margin * 2;

    const pxPerMm = canvas.width / contentWidth;
    const sliceHeightPx = Math.floor(contentHeightPerPage * pxPerMm);
    let offsetY = 0;
    let pageIndex = 0;

    while (offsetY < canvas.height) {
      const currentSliceHeight = Math.min(sliceHeightPx, canvas.height - offsetY);
      const pageCanvas = document.createElement('canvas');
      pageCanvas.width = canvas.width;
      pageCanvas.height = currentSliceHeight;
      const ctx = pageCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
        ctx.drawImage(
          canvas,
          0,
          offsetY,
          canvas.width,
          currentSliceHeight,
          0,
          0,
          canvas.width,
          currentSliceHeight
        );
      }

      const imgData = pageCanvas.toDataURL('image/jpeg', 0.92);
      const renderedHeightMm = currentSliceHeight / pxPerMm;

      if (pageIndex > 0) {
        pdf.addPage();
      }
      pdf.addImage(imgData, 'JPEG', margin, margin, contentWidth, renderedHeightMm, undefined, 'FAST');

      offsetY += currentSliceHeight;
      pageIndex += 1;
    }

    const arrayBuffer = pdf.output('arraybuffer');
    const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
    const base64 = arrayBufferToBase64(arrayBuffer);
    const safeMonth = selectedMonth.replace(/[^0-9-]/g, '') || 'payroll';
    const fileName = `ملخص_رواتب_الموظفين_${safeMonth}.pdf`;

    return {
      blob,
      base64,
      fileName,
      pageCount: Math.max(1, pageIndex),
    };
  } finally {
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
}

function sanitizePdfFilePart(value: string): string {
  return value
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

export async function generateSingleEmployeePayslipPdf(params: {
  breakdown: SalaryBreakdown;
  monthLabel: string;
  selectedMonth?: string;
}): Promise<GeneratedPdfResult> {
  const { breakdown, monthLabel, selectedMonth = 'payroll' } = params;
  const emp = breakdown.employee;
  const cp = breakdown.careerProgression;

  const container = document.createElement('div');
  container.setAttribute('dir', 'rtl');
  container.style.position = 'fixed';
  container.style.left = '-12000px';
  container.style.top = '0';
  container.style.width = '794px';
  container.style.backgroundColor = '#ffffff';
  container.style.color = '#0f172a';
  container.style.fontFamily = "'Cairo', Tahoma, Arial, sans-serif";
  container.style.padding = '30px 32px';
  container.style.boxSizing = 'border-box';
  container.style.lineHeight = '1.55';

  const issueDate = new Date().toLocaleDateString('ar-IQ');
  const slipCode = `PAY-${emp.id.replace('emp-', '')}`;
  const gradeLabel =
    emp.employmentType === 'government'
      ? `الدرجة ${breakdown.effectiveGrade} / المرحلة ${breakdown.effectiveStage}`
      : 'خارج السلم';
  const gradeAutoSubtext =
    emp.employmentType === 'government' && breakdown.autoAdvancement.hasAutoAdvanced
      ? `<div style="font-size:9.5px; font-weight:600; color:#047857; margin-top:2px;">محدّث تلقائياً (من د ${breakdown.autoAdvancement.originalGrade} / م ${breakdown.autoAdvancement.originalStage})</div>`
      : '';
  const employmentLabel =
    emp.employmentType === 'government' ? 'ملاك دائم (حكومي)' : 'عقد قطاع خاص';
  const maritalLabel =
    emp.maritalStatus === 'married'
      ? 'متزوج'
      : emp.maritalStatus === 'married_spouse_works'
      ? 'متزوج (الزوج موظف)'
      : 'أعزب';

  const otherAllowances = breakdown.specialBonusAmount + breakdown.otherAllowancesAmount;
  const otherDeductions =
    breakdown.punishmentDeductionAmount +
    breakdown.syndicateDeductionAmount +
    breakdown.otherDeductionsAmount;

  const hasCareerMeta =
    Boolean(cp.nextIncrement.dueDate) ||
    Boolean(cp.nextPromotion.dueDate) ||
    cp.totalThanksCreditMonths > 0 ||
    cp.addedService.hasAddedService;

  const careerRowHtml = hasCareerMeta
    ? `
      <div style="margin-top:10px; padding-top:10px; border-top:1px solid #cbd5e1; display:grid; grid-template-columns:repeat(2, 1fr); gap:8px 16px; font-size:11px;">
        <div>
          <span style="color:#64748b;">العلاوة القادمة: </span>
          <strong style="color:${cp.nextIncrement.isAlert ? '#b91c1c' : '#0f172a'};">
            ${escapeHtml(formatISODateDDMMYYYY(cp.nextIncrement.dueDate))} (${escapeHtml(cp.nextIncrement.statusLabel)})
          </strong>
        </div>
        <div>
          <span style="color:#64748b;">الترفيع القادم: </span>
          <strong style="color:${cp.nextPromotion.isAlert ? '#b91c1c' : '#0f172a'};">
            ${escapeHtml(formatISODateDDMMYYYY(cp.nextPromotion.dueDate))} (${escapeHtml(cp.nextPromotion.statusLabel)})
          </strong>
        </div>
        <div>
          <span style="color:#64748b;">قِدَم كتب الشكر: </span>
          <strong style="color:#065f46;">${cp.totalThanksCreditMonths} شهر</strong>
        </div>
        ${
          cp.addedService.hasAddedService
            ? `<div>
                <span style="color:#64748b;">${escapeHtml(cp.addedService.serviceType)}: </span>
                <strong style="color:#0f766e;">${escapeHtml(cp.addedService.formattedDuration)} (${
                cp.addedService.direction === 'delay' ? 'تأخير' : 'تقديم'
              })</strong>
              </div>`
            : '<div></div>'
        }
      </div>
    `
    : '';

  const allowanceRow = (label: string, amount: number, isBase = false) => `
    <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px solid #f1f5f9; font-size:11.5px;">
      <span style="color:${isBase ? '#0f172a' : '#334155'}; font-weight:${isBase ? '700' : '500'};">${escapeHtml(label)}</span>
      <span style="font-family:'JetBrains Mono', monospace; font-weight:${isBase ? '700' : '600'}; color:${isBase ? '#0f172a' : '#047857'}; direction:ltr;">
        ${isBase ? '' : '+'}${escapeHtml(formatIQD(amount))}
      </span>
    </div>
  `;

  const deductionRow = (label: string, amount: number) => `
    <div style="display:flex; justify-content:space-between; align-items:center; padding:6px 0; border-bottom:1px solid #f1f5f9; font-size:11.5px;">
      <span style="color:#334155; font-weight:500;">${escapeHtml(label)}</span>
      <span style="font-family:'JetBrains Mono', monospace; font-weight:600; color:#b91c1c; direction:ltr;">
        -${escapeHtml(formatIQD(amount))}
      </span>
    </div>
  `;

  container.innerHTML = `
    <div style="border:1.5px solid #cbd5e1; border-radius:12px; padding:24px 26px; background:#ffffff;">
      <div style="border-bottom:2px solid #0f172a; padding-bottom:14px; margin-bottom:16px; display:flex; justify-content:space-between; align-items:center;">
        <div style="text-align:right;">
          <div style="font-size:13px; font-weight:800; color:#0f172a;">جمهورية العراق</div>
          <div style="font-size:11.5px; font-weight:700; color:#334155;">دائرة الشؤون الإدارية والمالية</div>
          <div style="font-size:10.5px; color:#64748b;">قسم الرواتب والمخصصات</div>
        </div>

        <div style="text-align:center;">
          <div style="width:42px; height:42px; margin:0 auto 5px auto; border-radius:9999px; border:2px solid #065f46; display:flex; align-items:center; justify-content:center; font-size:11px; font-weight:800; color:#065f46;">
            عراق
          </div>
          <h1 style="margin:0; font-size:17px; font-weight:900; color:#0f172a;">
            قسيمة استحقاق راتب شهري
          </h1>
          <div style="font-size:12px; font-weight:700; color:#065f46; margin-top:2px;">
            كشف موظف واحد · لشهر: ${escapeHtml(monthLabel)}
          </div>
        </div>

        <div style="text-align:left; font-size:10.5px; color:#475569; font-family:'JetBrains Mono', monospace;">
          <div style="color:#64748b;">رقم القسيمة</div>
          <div style="font-size:12px; font-weight:800; color:#0f172a;">${escapeHtml(slipCode)}</div>
          <div style="margin-top:4px; color:#64748b;">تاريخ الإصدار: <strong style="color:#0f172a;">${escapeHtml(issueDate)}</strong></div>
        </div>
      </div>

      <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:10px; padding:14px 16px; margin-bottom:16px;">
        <div style="display:grid; grid-template-columns:repeat(4, 1fr); gap:10px 14px; font-size:11px;">
          <div>
            <div style="font-size:10px; color:#64748b;">اسم الموظف</div>
            <div style="font-weight:800; color:#0f172a; margin-top:1px;">${escapeHtml(emp.name)}</div>
          </div>
          <div>
            <div style="font-size:10px; color:#64748b;">الرقم الوظيفي</div>
            <div style="font-family:'JetBrains Mono', monospace; font-weight:700; color:#1e293b; margin-top:1px;">${escapeHtml(emp.employeeNumber || '—')}</div>
          </div>
          <div>
            <div style="font-size:10px; color:#64748b;">الدائرة / القسم</div>
            <div style="font-weight:700; color:#1e293b; margin-top:1px;">${escapeHtml(emp.department)}</div>
          </div>
          <div>
            <div style="font-size:10px; color:#64748b;">العنوان الوظيفي</div>
            <div style="font-weight:700; color:#1e293b; margin-top:1px;">${escapeHtml(emp.jobTitle)}</div>
          </div>
          <div>
            <div style="font-size:10px; color:#64748b;">نوع التوظيف</div>
            <div style="font-weight:700; color:#1e293b; margin-top:1px;">${escapeHtml(employmentLabel)}</div>
          </div>
          <div>
            <div style="font-size:10px; color:#64748b;">الدرجة والمرحلة</div>
            <div style="font-weight:800; color:#1d4ed8; margin-top:1px;">${escapeHtml(gradeLabel)}</div>
            ${gradeAutoSubtext}
          </div>
          <div>
            <div style="font-size:10px; color:#64748b;">الحالة الاجتماعية</div>
            <div style="font-weight:700; color:#1e293b; margin-top:1px;">${escapeHtml(maritalLabel)}</div>
          </div>
          <div>
            <div style="font-size:10px; color:#64748b;">الأطفال المستحقين</div>
            <div style="font-weight:700; color:#1e293b; margin-top:1px;">${emp.childrenCount || 0} أطفال</div>
          </div>
        </div>
        ${careerRowHtml}
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-bottom:16px; align-items:stretch;">
        <div style="border:1px solid #a7f3d0; border-radius:10px; overflow:hidden; display:flex; flex-direction:column;">
          <div style="background:#047857; color:#ffffff; padding:8px 12px; display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:800;">
            <span>المستحقات والمخصصات</span>
            <span style="font-size:10px; font-weight:500; color:#d1fae5;">بالدينار العراقي</span>
          </div>
          <div style="padding:10px 12px; flex:1; display:flex; flex-direction:column; justify-content:space-between;">
            <div>
              ${allowanceRow('الراتب الاسمي الأساسي:', breakdown.effectiveBaseSalary, true)}
              ${allowanceRow('مخصصات الشهادة الدراسية:', breakdown.degreeAllowanceAmount)}
              ${allowanceRow('مخصصات الزوجية:', breakdown.maritalAllowanceAmount)}
              ${allowanceRow('مخصصات الأطفال:', breakdown.childrenAllowanceAmount)}
              ${allowanceRow('مخصصات المنصب والمسؤولية:', breakdown.positionAllowanceAmount)}
              ${allowanceRow('مخصصات الخطورة والمهنة:', breakdown.hazardAllowanceAmount)}
              ${allowanceRow('مخصصات النقل والموقع:', breakdown.transportAllowanceAmount)}
              ${otherAllowances > 0 ? allowanceRow('مخصصات أخرى وحرفية:', otherAllowances) : ''}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; padding-top:8px; margin-top:6px; border-top:1.5px solid #a7f3d0; font-size:12px; font-weight:800; color:#064e3b;">
              <span>إجمالي الراتب الكلي (Gross):</span>
              <span style="font-family:'JetBrains Mono', monospace; direction:ltr;">${escapeHtml(formatIQD(breakdown.grossSalary))}</span>
            </div>
          </div>
        </div>

        <div style="border:1px solid #fecaca; border-radius:10px; overflow:hidden; display:flex; flex-direction:column;">
          <div style="background:#b91c1c; color:#ffffff; padding:8px 12px; display:flex; justify-content:space-between; align-items:center; font-size:12px; font-weight:800;">
            <span>الاستقطاعات القانونية والمالية</span>
            <span style="font-size:10px; font-weight:500; color:#fee2e2;">بالدينار العراقي</span>
          </div>
          <div style="padding:10px 12px; flex:1; display:flex; flex-direction:column; justify-content:space-between;">
            <div>
              ${deductionRow(`التوقيفات التقاعدية (${emp.retirementRate ?? 10}%):`, breakdown.retirementDeductionAmount)}
              ${
                breakdown.socialProtectionDeductionAmount > 0 || emp.employmentType === 'government'
                  ? deductionRow(
                      `الحماية الاجتماعية (${emp.socialProtectionRate ?? 0.25}%):`,
                      breakdown.socialProtectionDeductionAmount
                    )
                  : ''
              }
              ${deductionRow('ضريبة الدخل:', breakdown.incomeTaxAmount)}
              ${deductionRow('أقساط السلف والقروض:', breakdown.loansAndInstallmentsAmount)}
              ${
                breakdown.absenceDeductionAmount > 0
                  ? deductionRow(`استقطاع أيام الغياب (${emp.absenceDays} يوم):`, breakdown.absenceDeductionAmount)
                  : ''
              }
              ${otherDeductions > 0 ? deductionRow('اشتراك نقابة وغرامات:', otherDeductions) : ''}
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; padding-top:8px; margin-top:6px; border-top:1.5px solid #fecaca; font-size:12px; font-weight:800; color:#7f1d1d;">
              <span>مجموع الاستقطاعات:</span>
              <span style="font-family:'JetBrains Mono', monospace; direction:ltr;">-${escapeHtml(formatIQD(breakdown.totalDeductions))}</span>
            </div>
          </div>
        </div>
      </div>

      <div style="background:#ecfdf5; border:2px solid #34d399; border-radius:10px; padding:14px 16px; margin-bottom:${emp.notes ? '12px' : '20px'};">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #a7f3d0; padding-bottom:8px; margin-bottom:8px;">
          <span style="font-size:14px; font-weight:900; color:#022c22;">صافي الراتب المستحق للصرف النهائي:</span>
          <span style="font-family:'JetBrains Mono', monospace; font-size:20px; font-weight:900; color:#064e3b; direction:ltr;">
            ${escapeHtml(formatIQD(breakdown.netSalary))}
          </span>
        </div>
        <div style="font-size:12px; font-weight:700; color:#065f46;">
          <span>التفقيط: </span>
          <span style="color:#022c22; text-decoration:underline; text-underline-offset:4px;">${escapeHtml(breakdown.netSalaryWords)}</span>
        </div>
      </div>

      ${
        emp.notes
          ? `<div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:8px 12px; font-size:11px; color:#334155; margin-bottom:18px;">
              <strong>ملاحظات:</strong> ${escapeHtml(emp.notes)}
            </div>`
          : ''
      }

      <div style="padding-top:14px; border-top:1px solid #cbd5e1; display:grid; grid-template-columns:repeat(4, 1fr); gap:16px; text-align:center; font-size:11px; font-weight:700; color:#334155;">
        <div>
          <div style="color:#64748b; margin-bottom:26px;">منظم القسيمة (المحاسب)</div>
          <div style="border-top:1px dotted #94a3b8; padding-top:4px;">التوقيع والختم</div>
        </div>
        <div>
          <div style="color:#64748b; margin-bottom:26px;">تدقيق الحسابات</div>
          <div style="border-top:1px dotted #94a3b8; padding-top:4px;">التوقيع والختم</div>
        </div>
        <div>
          <div style="color:#64748b; margin-bottom:26px;">مصادقة المدير المالي</div>
          <div style="border-top:1px dotted #94a3b8; padding-top:4px;">التوقيع والختم</div>
        </div>
        <div>
          <div style="color:#64748b; margin-bottom:26px;">توقيع الموظف بالاستلام</div>
          <div style="border-top:1px dotted #94a3b8; padding-top:4px;">التوقيع / البصمة</div>
        </div>
      </div>

      <div style="margin-top:14px; padding-top:8px; border-top:1px solid #f1f5f9; display:flex; justify-content:space-between; font-size:9.5px; color:#64748b;">
        <span>صادر عن نظام كشف الرواتب العراقي (IQD)</span>
        <span>متوافق مع قانون رواتب موظفي الدولة رقم 22 لسنة 2008 وتعديلاته</span>
      </div>
    </div>
  `;

  document.body.appendChild(container);

  try {
    const canvas = await html2canvas(container, {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const contentWidth = pageWidth - margin * 2;
    const contentHeightPerPage = pageHeight - margin * 2;

    const fullImageHeightMm = (canvas.height * contentWidth) / canvas.width;
    let pageIndex = 1;

    if (fullImageHeightMm <= contentHeightPerPage) {
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      pdf.addImage(imgData, 'JPEG', margin, margin, contentWidth, fullImageHeightMm, undefined, 'FAST');
    } else {
      const pxPerMm = canvas.width / contentWidth;
      const sliceHeightPx = Math.floor(contentHeightPerPage * pxPerMm);
      let offsetY = 0;
      pageIndex = 0;

      while (offsetY < canvas.height) {
        const currentSliceHeight = Math.min(sliceHeightPx, canvas.height - offsetY);
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = currentSliceHeight;
        const ctx = pageCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          ctx.drawImage(
            canvas,
            0,
            offsetY,
            canvas.width,
            currentSliceHeight,
            0,
            0,
            canvas.width,
            currentSliceHeight
          );
        }
        const imgData = pageCanvas.toDataURL('image/jpeg', 0.95);
        const renderedHeightMm = currentSliceHeight / pxPerMm;
        if (pageIndex > 0) pdf.addPage();
        pdf.addImage(imgData, 'JPEG', margin, margin, contentWidth, renderedHeightMm, undefined, 'FAST');
        offsetY += currentSliceHeight;
        pageIndex += 1;
      }
    }

    const arrayBuffer = pdf.output('arraybuffer');
    const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
    const base64 = arrayBufferToBase64(arrayBuffer);
    const safeEmpName = sanitizePdfFilePart(emp.name) || 'employee';
    const safeMonth = selectedMonth.replace(/[^0-9-]/g, '') || 'payroll';
    const fileName = `قسيمة_راتب_${safeEmpName}_${safeMonth}.pdf`;

    return {
      blob,
      base64,
      fileName,
      pageCount: Math.max(1, pageIndex),
    };
  } finally {
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
}

export function downloadPdfBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
