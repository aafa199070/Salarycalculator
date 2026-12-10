import {
  AdvanceAlertItem,
  EmailDeliveryResult,
  GeneratedPdfResult,
} from '../types/delivery';
import { PayrollSummary, SalaryBreakdown } from '../types/salary';
import { formatIQD, formatISODateDDMMYYYY } from '../utils/salary';
import {
  buildEmployeeCareerWhatsAppMessage,
  buildWhatsAppPayrollMessage,
  isValidWebhookUrl,
  normalizeWhatsAppNumber,
} from '../utils/deliveryAlerts';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function toBase64Url(text: string): string {
  return utf8ToBase64(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeWord(value: string): string {
  return `=?UTF-8?B?${utf8ToBase64(value)}?=`;
}

function chunkBase64Lines(base64: string, lineLength = 76): string {
  const lines: string[] = [];
  for (let i = 0; i < base64.length; i += lineLength) {
    lines.push(base64.slice(i, i + lineLength));
  }
  return lines.join('\r\n');
}

async function sendRawGmailMessage(params: {
  accessToken: string;
  recipientEmail: string;
  subject: string;
  htmlBody: string;
  pdfAttachment?: GeneratedPdfResult | null;
}): Promise<EmailDeliveryResult> {
  const { accessToken, recipientEmail, subject, htmlBody, pdfAttachment } = params;

  const cleanRecipient = recipientEmail.trim().replace(/[\r\n]/g, '');
  if (!cleanRecipient) {
    throw new Error('يرجى إدخال عنوان بريد إلكتروني صحيح.');
  }

  const boundary = `----=_IraqiPayroll_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const headers = [
    `To: ${cleanRecipient}`,
    `Subject: ${encodeMimeWord(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
  ];

  const parts: string[] = [
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    chunkBase64Lines(utf8ToBase64(htmlBody)),
  ];

  if (pdfAttachment) {
    const encodedName = encodeMimeWord(pdfAttachment.fileName);
    parts.push(
      `--${boundary}`,
      `Content-Type: application/pdf; name="${encodedName}"`,
      `Content-Disposition: attachment; filename="${encodedName}"`,
      'Content-Transfer-Encoding: base64',
      '',
      chunkBase64Lines(pdfAttachment.base64)
    );
  }

  parts.push(`--${boundary}--`, '');

  const rawMimeMessage = [...headers, '', ...parts].join('\r\n');
  const encodedRaw = toBase64Url(rawMimeMessage);

  const response = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: encodedRaw }),
  });

  if (!response.ok) {
    const errPayload = await response.json().catch(() => ({}));
    const apiMessage: string = errPayload?.error?.message || '';
    if (
      response.status === 401 ||
      response.status === 403 ||
      apiMessage.toLowerCase().includes('insufficient') ||
      apiMessage.toLowerCase().includes('scope')
    ) {
      throw new Error(
        'انتهت صلاحية الجلسة أو لم يتم منح صلاحية الإرسال عبر Gmail بعد. يرجى تسجيل الخروج ثم إعادة ربط حساب Google.'
      );
    }
    throw new Error(apiMessage || `تعذر إرسال البريد الإلكتروني عبر Gmail (${response.status}).`);
  }

  const data = await response.json();
  return {
    messageId: data.id || 'sent',
    recipientEmail: cleanRecipient,
    sentAt: new Date().toISOString(),
    attachedPdfName: pdfAttachment?.fileName,
  };
}

function buildPayrollEmailHtml(params: {
  summary: PayrollSummary;
  monthLabel: string;
  alertItems: AdvanceAlertItem[];
  advanceAlertMonths: number;
  hasPdfAttachment: boolean;
}): string {
  const { summary, monthLabel, alertItems, advanceAlertMonths, hasPdfAttachment } = params;

  const alertsHtml =
    alertItems.length > 0
      ? `
        <div style="margin-top:18px;border:1px solid #fca5a5;background:#fef2f2;border-radius:10px;padding:14px;">
          <h3 style="margin:0 0 8px 0;font-size:14px;color:#991b1b;">
            تنبيه مسبق للاستحقاقات الوظيفية (خلال ${advanceAlertMonths} أشهر قادمة): ${alertItems.length} موظف
          </h3>
          <ul style="margin:0;padding-right:18px;font-size:13px;color:#7f1d1d;line-height:1.7;">
            ${alertItems
              .map(({ breakdown, incrementSoon, promotionSoon }) => {
                const cp = breakdown.careerProgression;
                const details: string[] = [];
                if (incrementSoon) {
                  details.push(
                    `علاوة (${escapeHtml(formatISODateDDMMYYYY(cp.nextIncrement.dueDate))} - ${escapeHtml(cp.nextIncrement.statusLabel)})`
                  );
                }
                if (promotionSoon) {
                  details.push(
                    `ترفيع (${escapeHtml(formatISODateDDMMYYYY(cp.nextPromotion.dueDate))} - ${escapeHtml(cp.nextPromotion.statusLabel)})`
                  );
                }
                return `<li><strong>${escapeHtml(breakdown.employee.name)}</strong>: ${details.join(' | ')}</li>`;
              })
              .join('')}
          </ul>
        </div>
      `
      : `
        <p style="margin-top:16px;font-size:13px;color:#475569;">
          لا توجد استحقاقات علاوة أو ترفيع قريبة خلال نافذة التنبيه المحددة (${advanceAlertMonths} أشهر).
        </p>
      `;

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="UTF-8" /></head>
<body style="font-family:Tahoma,Arial,sans-serif;background:#f8fafc;color:#0f172a;padding:20px;direction:rtl;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;">
    <div style="background:#065f46;color:#ffffff;padding:16px 20px;">
      <h2 style="margin:0;font-size:18px;">الملخص الشهري لكشف الرواتب العراقي</h2>
      <p style="margin:4px 0 0 0;font-size:13px;color:#d1fae5;">لشهر: ${escapeHtml(monthLabel)}</p>
    </div>
    <div style="padding:20px;">
      <p style="margin-top:0;font-size:13px;color:#334155;">
        تحية طيبة، مرفق لكم ملخص رواتب الموظفين لشهر <strong>${escapeHtml(monthLabel)}</strong>${
    hasPdfAttachment ? ' مع ملف التقرير الكامل بصيغة PDF' : ''
  }.
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-top:12px;">
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:8px;color:#64748b;">عدد الموظفين:</td>
          <td style="padding:8px;font-weight:bold;">${summary.totalEmployees} موظف</td>
        </tr>
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:8px;color:#64748b;">إجمالي الرواتب الاسمية:</td>
          <td style="padding:8px;font-weight:bold;direction:ltr;text-align:left;">${escapeHtml(formatIQD(summary.totalBaseSalaries))}</td>
        </tr>
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:8px;color:#64748b;">مجموع المخصصات:</td>
          <td style="padding:8px;font-weight:bold;color:#047857;direction:ltr;text-align:left;">+${escapeHtml(formatIQD(summary.totalAllowances))}</td>
        </tr>
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:8px;color:#64748b;">إجمالي الاستقطاعات (تقاعد، حماية، ضريبة، سلف):</td>
          <td style="padding:8px;font-weight:bold;color:#b91c1c;direction:ltr;text-align:left;">-${escapeHtml(formatIQD(summary.totalDeductions))}</td>
        </tr>
        <tr style="background:#ecfdf5;">
          <td style="padding:10px 8px;font-weight:bold;color:#065f46;">صافي الرواتب المستحقة للصرف:</td>
          <td style="padding:10px 8px;font-weight:bold;color:#065f46;font-size:15px;direction:ltr;text-align:left;">${escapeHtml(formatIQD(summary.totalNetSalaries))}</td>
        </tr>
      </table>
      ${alertsHtml}
    </div>
  </div>
</body>
</html>`;
}

export async function sendPayrollSummaryEmail(params: {
  accessToken: string;
  recipientEmail: string;
  summary: PayrollSummary;
  monthLabel: string;
  alertItems: AdvanceAlertItem[];
  advanceAlertMonths: number;
  pdfAttachment?: GeneratedPdfResult | null;
}): Promise<EmailDeliveryResult> {
  const {
    accessToken,
    recipientEmail,
    summary,
    monthLabel,
    alertItems,
    advanceAlertMonths,
    pdfAttachment,
  } = params;

  const alertSuffix =
    alertItems.length > 0 ? ` وتنبيه ${alertItems.length} استحقاقات وظيفية` : '';
  const subject = `ملخص رواتب الموظفين (${monthLabel})${alertSuffix}`;

  const htmlBody = buildPayrollEmailHtml({
    summary,
    monthLabel,
    alertItems,
    advanceAlertMonths,
    hasPdfAttachment: Boolean(pdfAttachment),
  });

  return sendRawGmailMessage({
    accessToken,
    recipientEmail,
    subject,
    htmlBody,
    pdfAttachment,
  });
}

export async function sendEmployeeMonthlyPayslipEmail(params: {
  accessToken: string;
  breakdown: SalaryBreakdown;
  monthLabel: string;
  pdfAttachment?: GeneratedPdfResult | null;
}): Promise<EmailDeliveryResult> {
  const { accessToken, breakdown, monthLabel, pdfAttachment } = params;
  const emp = breakdown.employee;
  const recipientEmail = (emp.email || '').trim();
  const cp = breakdown.careerProgression;

  const gradeText =
    emp.employmentType === 'government'
      ? `الدرجة ${breakdown.effectiveGrade} / المرحلة ${breakdown.effectiveStage}`
      : 'عقد / قطاع خاص';

  const htmlBody = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="UTF-8" /></head>
<body style="font-family:Tahoma,Arial,sans-serif;background:#f8fafc;color:#0f172a;padding:20px;direction:rtl;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-radius:12px;overflow:hidden;">
    <div style="background:#065f46;color:#ffffff;padding:16px 20px;">
      <h2 style="margin:0;font-size:17px;">قسيمة الراتب الشهري — ${escapeHtml(emp.name)}</h2>
      <p style="margin:4px 0 0 0;font-size:12px;color:#d1fae5;">لشهر: ${escapeHtml(monthLabel)} • ${escapeHtml(gradeText)}</p>
    </div>
    <div style="padding:20px;font-size:13px;">
      <p style="margin-top:0;color:#334155;">
        تحية طيبة <strong>${escapeHtml(emp.name)}</strong>، مرفق لكم تفاصيل قسيمة الراتب الشهري لشهر <strong>${escapeHtml(monthLabel)}</strong>${
    pdfAttachment ? ' مع نسخة القسيمة الرسمية بصيغة PDF' : ''
  }.
      </p>
      <table style="width:100%;border-collapse:collapse;margin-top:10px;">
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:8px;color:#64748b;">الراتب الاسمي:</td>
          <td style="padding:8px;font-weight:bold;direction:ltr;text-align:left;">${escapeHtml(formatIQD(breakdown.effectiveBaseSalary))}</td>
        </tr>
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:8px;color:#64748b;">إجمالي المخصصات:</td>
          <td style="padding:8px;font-weight:bold;color:#047857;direction:ltr;text-align:left;">+${escapeHtml(formatIQD(breakdown.totalAllowances))}</td>
        </tr>
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:8px;color:#64748b;">إجمالي الاستقطاعات:</td>
          <td style="padding:8px;font-weight:bold;color:#b91c1c;direction:ltr;text-align:left;">-${escapeHtml(formatIQD(breakdown.totalDeductions))}</td>
        </tr>
        <tr style="background:#ecfdf5;">
          <td style="padding:10px 8px;font-weight:bold;color:#065f46;">صافي الراتب المستحق:</td>
          <td style="padding:10px 8px;font-weight:bold;color:#065f46;font-size:15px;direction:ltr;text-align:left;">${escapeHtml(formatIQD(breakdown.netSalary))}</td>
        </tr>
      </table>
      <p style="margin-top:10px;font-size:12px;color:#065f46;font-weight:bold;">
        (${escapeHtml(breakdown.netSalaryWords)})
      </p>
      ${
        emp.employmentType === 'government' &&
        (cp.nextIncrement.dueDate || cp.nextPromotion.dueDate)
          ? `<div style="margin-top:14px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;font-size:12px;color:#334155;">
              <div>العلاوة القادمة: <strong>${escapeHtml(formatISODateDDMMYYYY(cp.nextIncrement.dueDate))}</strong> (${escapeHtml(cp.nextIncrement.statusLabel)})</div>
              <div style="margin-top:4px;">الترفيع القادم: <strong>${escapeHtml(formatISODateDDMMYYYY(cp.nextPromotion.dueDate))}</strong> (${escapeHtml(cp.nextPromotion.statusLabel)})</div>
            </div>`
          : ''
      }
    </div>
  </div>
</body>
</html>`;

  return sendRawGmailMessage({
    accessToken,
    recipientEmail,
    subject: `قسيمة الراتب الشهري (${monthLabel}) - ${emp.name}`,
    htmlBody,
    pdfAttachment,
  });
}

export async function sendCareerDueAlertEmail(params: {
  accessToken: string;
  recipientEmail: string;
  mode: 'admin' | 'employee';
  alertItems: AdvanceAlertItem[];
  advanceAlertMonths: number;
}): Promise<EmailDeliveryResult> {
  const { accessToken, recipientEmail, mode, alertItems, advanceAlertMonths } = params;
  if (alertItems.length === 0) {
    throw new Error('لا توجد تنبيهات استحقاق لإرسالها.');
  }

  const singleEmployee = mode === 'employee' ? alertItems[0] : null;
  const subject = singleEmployee
    ? `إشعار موعد العلاوة والترفيع القادم — ${singleEmployee.breakdown.employee.name}`
    : `تنبيه استحقاقات العلاوة والترفيع القادمة (${alertItems.length} موظف)`;

  const rowsHtml = alertItems
    .map(({ breakdown, incrementSoon, promotionSoon }) => {
      const emp = breakdown.employee;
      const cp = breakdown.careerProgression;
      return `
        <tr style="border-bottom:1px solid #fecaca;">
          <td style="padding:8px;font-weight:bold;color:#0f172a;">
            ${escapeHtml(emp.name)}
            <div style="font-weight:normal;font-size:11px;color:#64748b;">د ${breakdown.effectiveGrade} / م ${breakdown.effectiveStage} • ${escapeHtml(emp.department)}</div>
          </td>
          <td style="padding:8px;color:${incrementSoon ? '#b91c1c' : '#334155'};font-weight:${incrementSoon ? 'bold' : 'normal'};">
            ${escapeHtml(formatISODateDDMMYYYY(cp.nextIncrement.dueDate))}<br/>
            <span style="font-size:11px;">${escapeHtml(cp.nextIncrement.statusLabel)}</span>
          </td>
          <td style="padding:8px;color:${promotionSoon ? '#b91c1c' : '#334155'};font-weight:${promotionSoon ? 'bold' : 'normal'};">
            ${escapeHtml(formatISODateDDMMYYYY(cp.nextPromotion.dueDate))}<br/>
            <span style="font-size:11px;">${escapeHtml(cp.nextPromotion.statusLabel)}</span>
          </td>
        </tr>
      `;
    })
    .join('');

  const htmlBody = `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="UTF-8" /></head>
<body style="font-family:Tahoma,Arial,sans-serif;background:#f8fafc;color:#0f172a;padding:20px;direction:rtl;">
  <div style="max-width:640px;margin:0 auto;background:#ffffff;border:1px solid #fca5a5;border-radius:12px;overflow:hidden;">
    <div style="background:#991b1b;color:#ffffff;padding:16px 20px;">
      <h2 style="margin:0;font-size:17px;">إشعار تلقائي بموعد العلاوة والترفيع القادم</h2>
      <p style="margin:4px 0 0 0;font-size:12px;color:#fee2e2;">
        ${
          singleEmployee
            ? `الموظف المعني: ${escapeHtml(singleEmployee.breakdown.employee.name)}`
            : `الاستحقاقات القريبة خلال ${advanceAlertMonths} أشهر (${alertItems.length} موظفين)`
        }
      </p>
    </div>
    <div style="padding:20px;font-size:13px;">
      <p style="margin-top:0;color:#334155;">
        ${
          singleEmployee
            ? `مرحباً <strong>${escapeHtml(singleEmployee.breakdown.employee.name)}</strong>، نود إشعاركم باقتراب أو حلول موعد الاستحقاق الوظيفي القادم الخاص بكم:`
            : 'تحية طيبة، فيما يلي قائمة الموظفين الذين اقترب أو حلّ موعد علاوتهم أو ترفيعهم الوظيفي:'
        }
      </p>
      <table style="width:100%;border-collapse:collapse;font-size:12px;border:1px solid #fecaca;">
        <thead>
          <tr style="background:#fef2f2;color:#7f1d1d;">
            <th style="padding:8px;text-align:right;">الموظف والدرجة</th>
            <th style="padding:8px;text-align:right;">العلاوة القادمة</th>
            <th style="padding:8px;text-align:right;">الترفيع القادم</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
      <p style="margin-top:14px;font-size:11px;color:#64748b;">
        تم إرسال هذا الإشعار تلقائياً من نظام كشف الرواتب العراقي لمتابعة الاستحقاقات دون تأخير.
      </p>
    </div>
  </div>
</body>
</html>`;

  return sendRawGmailMessage({
    accessToken,
    recipientEmail,
    subject,
    htmlBody,
  });
}

export interface AutomatedWebhookPayload {
  event: 'monthly_payroll_report' | 'career_due_alert' | 'webhook_test';
  triggeredAt: string;
  month?: string;
  monthLabel?: string;
  recipient?: {
    role: 'admin' | 'employee';
    name: string;
    email?: string;
    whatsappNumber?: string;
  };
  messageText: string;
  summary?: {
    totalEmployees: number;
    totalNetSalaries: number;
    totalBaseSalaries: number;
    totalAllowances: number;
    totalDeductions: number;
  };
  alerts?: Array<{
    employeeId: string;
    employeeName: string;
    email?: string;
    whatsappNumber?: string;
    incrementSoon: boolean;
    incrementDueDate: string;
    promotionSoon: boolean;
    promotionDueDate: string;
  }>;
}

export async function dispatchAutomatedWebhook(params: {
  webhookUrl: string;
  payload: AutomatedWebhookPayload;
  firebaseIdToken?: string | null;
}): Promise<{ ok: boolean; status: number }> {
  const { webhookUrl, payload, firebaseIdToken } = params;
  const trimmed = webhookUrl.trim();
  if (!isValidWebhookUrl(trimmed)) {
    throw new Error('رابط Webhook غير صالح. يجب أن يبدأ بـ https:// أو http://');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (firebaseIdToken) {
    const parsed = new URL(trimmed);
    const isLocalhost =
      parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !isLocalhost) {
      throw new Error(
        'لأسباب أمنية، لا يمكن إرسال رمز تحقق Firebase إلا إلى رابط مشفّر (https://) أو localhost.'
      );
    }
    headers['Authorization'] = `Bearer ${firebaseIdToken}`;
  }

  const response = await fetch(trimmed, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`فشل إرسال Webhook الآلي (رمز الحالة: ${response.status}).`);
  }

  return { ok: true, status: response.status };
}

export function buildMonthlyAdminWebhookPayload(params: {
  summary: PayrollSummary;
  breakdowns: SalaryBreakdown[];
  monthLabel: string;
  selectedMonth: string;
  alertItems: AdvanceAlertItem[];
  recipientEmail: string;
  whatsappNumber: string;
}): AutomatedWebhookPayload {
  const {
    summary,
    breakdowns,
    monthLabel,
    selectedMonth,
    alertItems,
    recipientEmail,
    whatsappNumber,
  } = params;
  const normalizedWa = normalizeWhatsAppNumber(whatsappNumber);

  return {
    event: 'monthly_payroll_report',
    triggeredAt: new Date().toISOString(),
    month: selectedMonth,
    monthLabel,
    recipient: {
      role: 'admin',
      name: 'الإدارة / مسؤول الرواتب',
      email: recipientEmail || undefined,
      whatsappNumber: normalizedWa || undefined,
    },
    messageText: buildWhatsAppPayrollMessage(summary, breakdowns, monthLabel, alertItems, true),
    summary: {
      totalEmployees: summary.totalEmployees,
      totalNetSalaries: summary.totalNetSalaries,
      totalBaseSalaries: summary.totalBaseSalaries,
      totalAllowances: summary.totalAllowances,
      totalDeductions: summary.totalDeductions,
    },
    alerts: alertItems.map(({ breakdown, incrementSoon, promotionSoon }) => ({
      employeeId: breakdown.id,
      employeeName: breakdown.employee.name,
      email: breakdown.employee.email,
      whatsappNumber: normalizeWhatsAppNumber(breakdown.employee.whatsappNumber || '') || undefined,
      incrementSoon,
      incrementDueDate: formatISODateDDMMYYYY(breakdown.careerProgression.nextIncrement.dueDate),
      promotionSoon,
      promotionDueDate: formatISODateDDMMYYYY(breakdown.careerProgression.nextPromotion.dueDate),
    })),
  };
}

export function buildEmployeeCareerWebhookPayload(
  item: AdvanceAlertItem
): AutomatedWebhookPayload {
  const emp = item.breakdown.employee;
  const cp = item.breakdown.careerProgression;
  return {
    event: 'career_due_alert',
    triggeredAt: new Date().toISOString(),
    recipient: {
      role: 'employee',
      name: emp.name,
      email: emp.email || undefined,
      whatsappNumber: normalizeWhatsAppNumber(emp.whatsappNumber || '') || undefined,
    },
    messageText: buildEmployeeCareerWhatsAppMessage(item),
    alerts: [
      {
        employeeId: item.breakdown.id,
        employeeName: emp.name,
        email: emp.email,
        whatsappNumber: normalizeWhatsAppNumber(emp.whatsappNumber || '') || undefined,
        incrementSoon: item.incrementSoon,
        incrementDueDate: formatISODateDDMMYYYY(cp.nextIncrement.dueDate),
        promotionSoon: item.promotionSoon,
        promotionDueDate: formatISODateDDMMYYYY(cp.nextPromotion.dueDate),
      },
    ],
  };
}
