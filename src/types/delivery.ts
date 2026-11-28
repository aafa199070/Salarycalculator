import { SalaryBreakdown } from './salary';

export interface DeliveryPreferences {
  emailEnabled: boolean;
  recipientEmail: string;
  monthlyAutoPromptEnabled: boolean;
  monthlySendDay: number; // 1 - 28
  advanceAlertMonths: number; // 1, 2, or 3 months ahead
  includePdfAttachment: boolean;
  lastSentMonth?: string; // YYYY-MM
  lastSentAt?: string; // ISO string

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
