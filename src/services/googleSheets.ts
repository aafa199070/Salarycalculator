/**
 * Google Sheets API Integration Service
 * تصدير ومزامنة كشوفات رواتب الموظفين بالدينار العراقي إلى جداول بيانات Google
 */

import { SalaryBreakdown } from '../types/salary';
import { formatIQD } from '../utils/salary';

export interface ExportResult {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  createdAt: string;
}

/**
 * إنشاء وتنسيق جدول Google Sheets جديد بالدينار العراقي مع كافة التفاصيل
 */
export async function createIraqiPayrollSpreadsheet(
  accessToken: string,
  sheetTitle: string,
  breakdowns: SalaryBreakdown[],
  monthLabel: string
): Promise<ExportResult> {
  // 1. إنشاء جدول بيانات جديد في Google Drive الخاص بالمستخدم
  const createResponse = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: sheetTitle,
        autoRecalc: 'ON_CHANGE',
      },
      sheets: [
        {
          properties: {
            title: 'كشف الرواتب العراقي',
            rightToLeft: true,
            gridProperties: {
              frozenRowCount: 4,
              frozenColumnCount: 2,
            },
          },
        },
      ],
    }),
  });

  if (!createResponse.ok) {
    const errorData = await createResponse.json().catch(() => ({}));
    throw new Error(
      errorData?.error?.message ||
        `فشل إنشاء جدول Google Sheets (${createResponse.status}: ${createResponse.statusText})`
    );
  }

  const createdSheet = await createResponse.json();
  const spreadsheetId = createdSheet.spreadsheetId;
  const sheetId = createdSheet.sheets?.[0]?.properties?.sheetId ?? 0;
  const actualSheetTitle =
    createdSheet.sheets?.[0]?.properties?.title || 'كشف الرواتب العراقي';
  const spreadsheetUrl =
    createdSheet.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  // 2. إعداد صفوف البيانات
  const headerRow1 = [
    `جمهورية العراق - كشف رواتب ومستحقات الموظفين بالدينار العراقي (IQD) - لشهر ${monthLabel}`,
  ];
  const headerRow2 = [
    `تاريخ التصدير: ${new Date().toLocaleDateString('ar-IQ')} | عدد الموظفين: ${breakdowns.length} موظف`,
  ];
  const emptyRow: string[] = [];

  const columnsHeader = [
    'ت',
    'اسم الموظف',
    'الرقم الوظيفي',
    'القسم / الدائرة',
    'العنوان الوظيفي',
    'نوع التوظيف',
    'الدرجة والمرحلة',
    'الراتب الاسمي (د.ع)',
    'مخصصات الشهادة',
    'مخصصات الزوجية',
    'مخصصات الأطفال',
    'مخصصات المنصب',
    'مخصصات الخطورة',
    'مخصصات النقل',
    'مخصصات أخرى وحرفية',
    'إجمالي المخصصات (د.ع)',
    'الراتب الكلي الإجمالي (د.ع)',
    'التوقيفات التقاعدية (10%)',
    'الحماية الاجتماعية (0.25%)',
    'ضريبة الدخل',
    'السلف والأقساط',
    'استقطاع الغياب',
    'استقطاعات أخرى ونقابة',
    'إجمالي الاستقطاعات (د.ع)',
    'صافي الراتب المستحق (د.ع)',
    'التفقيط بالدينار العراقي',
    'أشهر قدم كتب الشكر',
    'تاريخ العلاوة القادمة',
    'حالة العلاوة',
    'تاريخ الترفيع القادم',
    'حالة الترفيع',
    'ملاحظات',
  ];

  const dataRows = breakdowns.map((b, idx) => {
    const emp = b.employee;
    const gradeStageText =
      emp.employmentType === 'government'
        ? `د ${b.effectiveGrade} / م ${b.effectiveStage}`
        : 'قطاع خاص';
    const empTypeText = emp.employmentType === 'government' ? 'ملاك حكومي' : 'عقد / قطاع خاص';

    return [
      idx + 1,
      emp.name,
      emp.employeeNumber || '-',
      emp.department,
      emp.jobTitle,
      empTypeText,
      gradeStageText,
      b.effectiveBaseSalary,
      b.degreeAllowanceAmount,
      b.maritalAllowanceAmount,
      b.childrenAllowanceAmount,
      b.positionAllowanceAmount,
      b.hazardAllowanceAmount,
      b.transportAllowanceAmount,
      b.specialBonusAmount + b.otherAllowancesAmount,
      b.totalAllowances,
      b.grossSalary,
      b.retirementDeductionAmount,
      b.socialProtectionDeductionAmount,
      b.incomeTaxAmount,
      b.loansAndInstallmentsAmount,
      b.absenceDeductionAmount,
      b.punishmentDeductionAmount + b.syndicateDeductionAmount + b.otherDeductionsAmount,
      b.totalDeductions,
      b.netSalary,
      b.netSalaryWords,
      b.careerProgression.totalThanksCreditMonths,
      b.careerProgression.nextIncrement.dueDate || '-',
      b.careerProgression.nextIncrement.statusLabel,
      b.careerProgression.nextPromotion.dueDate || '-',
      b.careerProgression.nextPromotion.statusLabel,
      emp.notes || '',
    ];
  });

  // صف المجموع الإجمالي
  const sumBase = breakdowns.reduce((acc, b) => acc + b.effectiveBaseSalary, 0);
  const sumAllowances = breakdowns.reduce((acc, b) => acc + b.totalAllowances, 0);
  const sumGross = breakdowns.reduce((acc, b) => acc + b.grossSalary, 0);
  const sumRetirement = breakdowns.reduce((acc, b) => acc + b.retirementDeductionAmount, 0);
  const sumSocialProtection = breakdowns.reduce(
    (acc, b) => acc + b.socialProtectionDeductionAmount,
    0
  );
  const sumTax = breakdowns.reduce((acc, b) => acc + b.incomeTaxAmount, 0);
  const sumLoans = breakdowns.reduce((acc, b) => acc + b.loansAndInstallmentsAmount, 0);
  const sumDeductions = breakdowns.reduce((acc, b) => acc + b.totalDeductions, 0);
  const sumNet = breakdowns.reduce((acc, b) => acc + b.netSalary, 0);

  const summaryRow = [
    'المجموع',
    `إجمالي الكشف (${breakdowns.length} موظف)`,
    '',
    '',
    '',
    '',
    '',
    sumBase,
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    sumAllowances,
    sumGross,
    sumRetirement,
    sumSocialProtection,
    sumTax,
    sumLoans,
    '',
    '',
    sumDeductions,
    sumNet,
    `فقط ${sumNet.toLocaleString('ar-IQ')} دينار عراقي`,
    '',
    '',
    '',
    '',
    '',
    '',
  ];

  const allRows = [headerRow1, headerRow2, emptyRow, columnsHeader, ...dataRows, summaryRow];

  // 3. كتابة البيانات إلى الجدول
  const targetRange = `'${actualSheetTitle.replace(/'/g, "''")}'!A1`;
  const updateValuesResponse = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/${encodeURIComponent(targetRange)}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        range: targetRange,
        majorDimension: 'ROWS',
        values: allRows,
      }),
    }
  );

  if (!updateValuesResponse.ok) {
    const errorData = await updateValuesResponse.json().catch(() => ({}));
    throw new Error(
      errorData?.error?.message || 'فشل إدراج البيانات في Google Sheets'
    );
  }

  // 4. تنسيق الخلايا وتوسيع الأعمدة بواسطة batchUpdate
  try {
    await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}:batchUpdate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          // تكرار وتلوين رأس الجدول (السطر الرابع)
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 3,
                endRowIndex: 4,
                startColumnIndex: 0,
                endColumnIndex: 32,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.05, green: 0.38, blue: 0.28 }, // زمردي أنيق
                  textFormat: {
                    foregroundColor: { red: 1, green: 1, blue: 1 },
                    fontSize: 10,
                    bold: true,
                  },
                  horizontalAlignment: 'CENTER',
                  verticalAlignment: 'MIDDLE',
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat,horizontalAlignment,verticalAlignment)',
            },
          },
          // تلوين السطر الأول (العنوان الرئيسي)
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: 1,
              },
              cell: {
                userEnteredFormat: {
                  textFormat: {
                    fontSize: 14,
                    bold: true,
                    foregroundColor: { red: 0.05, green: 0.38, blue: 0.28 },
                  },
                },
              },
              fields: 'userEnteredFormat(textFormat)',
            },
          },
          // تلوين وتنسيق صف المجموع في الأسفل
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 4 + dataRows.length,
                endRowIndex: 5 + dataRows.length,
                startColumnIndex: 0,
                endColumnIndex: 32,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.94, green: 0.97, blue: 0.95 },
                  textFormat: {
                    bold: true,
                    foregroundColor: { red: 0.05, green: 0.38, blue: 0.28 },
                  },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          },
        ],
      }),
    });
  } catch (err) {
    // Styling failure is non-fatal if values were already written
    console.warn('Formatting batchUpdate warning:', err);
  }

  return {
    spreadsheetId,
    spreadsheetUrl,
    title: sheetTitle,
    createdAt: new Date().toISOString(),
  };
}

/**
 * تصدير ملف CSV محلي متوافق مع Excel واللغة العربية (UTF-8 BOM)
 */
export function exportToCSV(breakdowns: SalaryBreakdown[], fileName = 'كشف_الرواتب_العراقي.csv') {
  const headers = [
    'ت',
    'اسم الموظف',
    'الرقم الوظيفي',
    'القسم',
    'العنوان الوظيفي',
    'نوع التوظيف',
    'الدرجة والمرحلة',
    'الراتب الاسمي',
    'مخصصات الشهادة',
    'الزوجية',
    'الأطفال',
    'المنصب',
    'الخطورة',
    'النقل',
    'أخرى',
    'إجمالي المخصصات',
    'الراتب الإجمالي',
    'التقاعد (10%)',
    'الحماية الاجتماعية (0.25%)',
    'ضريبة الدخل',
    'السلف',
    'الغيابات',
    'استقطاعات أخرى',
    'إجمالي الاستقطاعات',
    'صافي الراتب (د.ع)',
    'التفقيط بالعربية',
    'أشهر قدم كتب الشكر',
    'تاريخ العلاوة القادمة',
    'حالة العلاوة',
    'تاريخ الترفيع القادم',
    'حالة الترفيع',
    'الملاحظات',
  ];

  const rows = breakdowns.map((b, i) => {
    const emp = b.employee;
    const gradeStage =
      emp.employmentType === 'government'
        ? `د ${b.effectiveGrade} / م ${b.effectiveStage}`
        : 'قطاع خاص';

    return [
      i + 1,
      `"${emp.name.replace(/"/g, '""')}"`,
      `"${emp.employeeNumber || ''}"`,
      `"${emp.department.replace(/"/g, '""')}"`,
      `"${emp.jobTitle.replace(/"/g, '""')}"`,
      emp.employmentType === 'government' ? 'حكومي' : 'خاص',
      `"${gradeStage}"`,
      b.effectiveBaseSalary,
      b.degreeAllowanceAmount,
      b.maritalAllowanceAmount,
      b.childrenAllowanceAmount,
      b.positionAllowanceAmount,
      b.hazardAllowanceAmount,
      b.transportAllowanceAmount,
      b.specialBonusAmount + b.otherAllowancesAmount,
      b.totalAllowances,
      b.grossSalary,
      b.retirementDeductionAmount,
      b.socialProtectionDeductionAmount,
      b.incomeTaxAmount,
      b.loansAndInstallmentsAmount,
      b.absenceDeductionAmount,
      b.punishmentDeductionAmount + b.syndicateDeductionAmount + b.otherDeductionsAmount,
      b.totalDeductions,
      b.netSalary,
      `"${b.netSalaryWords.replace(/"/g, '""')}"`,
      b.careerProgression.totalThanksCreditMonths,
      `"${b.careerProgression.nextIncrement.dueDate || '-'}"`,
      `"${b.careerProgression.nextIncrement.statusLabel}"`,
      `"${b.careerProgression.nextPromotion.dueDate || '-'}"`,
      `"${b.careerProgression.nextPromotion.statusLabel}"`,
      `"${(emp.notes || '').replace(/"/g, '""')}"`,
    ];
  });

  const csvContent =
    '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
