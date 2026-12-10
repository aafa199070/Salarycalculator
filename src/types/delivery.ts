import { SalaryBreakdown } from './salary';

export type AutoDispatchChannel = 'gmail' | 'webhook' | 'whatsapp';
export type AutoDispatchKind =
  | 'monthly_admin_summary'
  | 'monthly_employee_payslip'
  | 'career_admin_digest'
  | 'career_employee_alert';

export interface AutoDispatchLogEntry {
  id: string;
  timestamp: string;
  kind: AutoDispatchKind;
  channel: AutoDispatchChannel;
  recipientName: string;
  recipientTarget: string;
  status: 'sent' | 'failed';
  summary: string;
}

export interface DeliveryPreferences {
  emailEnabled: boolean;
  recipientEmail: string;
  monthlyAutoPromptEnabled: boolean;
  monthlySendDay: number; // 1 - 28
  advanceAlertMonths: number; // 1, 2, or 3 months ahead
  includePdfAttachment: boolean;
  lastSentMonth?: string; // YYYY-MM
  lastSentAt?: string; // ISO string

  // Hands-free automation rules
  autoDispatchAuthorized: boolean;
  autoDispatchAuthorizedAt?: string;
  autoSendMonthlyReport: boolean;
  autoSendCareerAlerts: boolean;
  autoSendToEmployees: boolean;
  autoSendToAdmin: boolean;

  // Deduplication logs to avoid duplicate automated dispatches
  sentCareerAlertKeys: Record<string, string>; // key -> ISO timestamp
  sentEmployeeMonthlyKeys: Record<string, string>; // key -> ISO timestamp
  sentWebhookMonthlyMonth?: string;

  // Optional automated Webhook bridge (Make / n8n / Zapier / Google Apps Script / WhatsApp Gateway)
  webhookEnabled: boolean;
  webhookUrl: string;
  webhookSendFirebaseToken: boolean;

  // Dispatch audit trail
  dispatchLogs: AutoDispatchLogEntry[];

  whatsappEnabled: boolean;
  whatsappNumber: string;
  whatsappIncludeAlerts: boolean;
  whatsappLastOpenedAt?: string;
}

export const DEFAULT_DELIVERY_PREFERENCES: DeliveryPreferences = {
  emailEnabled: false,
  recipientEmail: '',
  monthlyAutoPromptEnabled: true,
  monthlySendDay: 25,
  advanceAlertMonths: 3,
  includePdfAttachment: true,
  autoDispatchAuthorized: false,
  autoSendMonthlyReport: true,
  autoSendCareerAlerts: true,
  autoSendToEmployees: true,
  autoSendToAdmin: true,
  sentCareerAlertKeys: {},
  sentEmployeeMonthlyKeys: {},
  webhookEnabled: false,
  webhookUrl: '',
  webhookSendFirebaseToken: false,
  dispatchLogs: [],
  whatsappEnabled: false,
  whatsappNumber: '',
  whatsappIncludeAlerts: true,
};

export interface AdvanceAlertItem {
  breakdown: SalaryBreakdown;
  incrementSoon: boolean;
  promotionSoon: boolean;
}

export interface GeneratedPdfResult {
  blob: Blob;
  base64: string;
  fileName: string;
  pageCount: number;
}

export interface EmailDeliveryResult {
  messageId: string;
  recipientEmail: string;
  sentAt: string;
  attachedPdfName?: string;
}
