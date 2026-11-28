import {
  AdvanceAlertItem,
  EmailDeliveryResult,
  GeneratedPdfResult,
} from '../types/delivery';
import { PayrollSummary } from '../types/salary';
import { formatIQD } from '../utils/salary';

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
                    `علاوة (${escapeHtml(cp.nextIncrement.dueDate || '—')} - ${escapeHtml(cp.nextIncrement.statusLabel)})`
                  );
                }
                if (promotionSoon) {
                  details.push(
                    `ترفيع (${escapeHtml(cp.nextPromotion.dueDate || '—')} - ${escapeHtml(cp.nextPromotion.statusLabel)})`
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

  const cleanRecipient = recipientEmail.trim().replace(/[\r\n]/g, '');
  if (!cleanRecipient) {
    throw new Error('يرجى إدخال عنوان بريد إلكتروني صحيح.');
  }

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

  const boundary = `----=_IraqiPayroll_${Date.now().toString(36)}`;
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
