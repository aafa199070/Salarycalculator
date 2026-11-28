import { SalaryBreakdown } from '../types/salary';

export type BrowserNotificationPermission =
  | 'granted'
  | 'denied'
  | 'default'
  | 'unsupported';

export const NOTIFICATION_PREF_STORAGE_KEY = 'iraqi_payroll_browser_notifications';

export interface CareerAlertNotificationPayload {
  title: string;
  body: string;
  tag: string;
  alertedCount: number;
  signature: string;
}

export interface DispatchNotificationResult {
  sent: boolean;
  reason:
    | 'sent'
    | 'no_alerts'
    | 'unsupported'
    | 'permission_denied'
    | 'permission_default'
    | 'constructor_error';
  payload?: CareerAlertNotificationPayload;
  errorMessage?: string;
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function getBrowserNotificationPermission(): BrowserNotificationPermission {
  if (!isBrowserNotificationSupported()) {
    return 'unsupported';
  }
  return window.Notification.permission;
}

export function getStoredNotificationEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return localStorage.getItem(NOTIFICATION_PREF_STORAGE_KEY) !== 'disabled';
  } catch {
    return true;
  }
}

export function saveNotificationEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(NOTIFICATION_PREF_STORAGE_KEY, enabled ? 'enabled' : 'disabled');
  } catch {
    // Ignore storage errors
  }
}

export function buildCareerAlertNotificationPayload(
  alertedBreakdowns: SalaryBreakdown[]
): CareerAlertNotificationPayload | null {
  if (!alertedBreakdowns || alertedBreakdowns.length === 0) {
    return null;
  }

  const count = alertedBreakdowns.length;
  const title =
    count === 1
      ? `تنبيه استحقاق قريب: ${alertedBreakdowns[0].employee.name}`
      : count === 2
      ? 'تنبيه استحقاقات قريبة (موظفان)'
      : count <= 10
      ? `تنبيه استحقاقات قريبة (${count} موظفين)`
      : `تنبيه استحقاقات قريبة (${count} موظفاً)`;

  const maxLines = 4;
  const lines = alertedBreakdowns.slice(0, maxLines).map((b) => {
    const { nextIncrement, nextPromotion } = b.careerProgression;
    const parts: string[] = [];
    if (nextIncrement.isAlert) {
      parts.push(`علاوة: ${nextIncrement.statusLabel}`);
    }
    if (nextPromotion.isAlert) {
      parts.push(`ترفيع: ${nextPromotion.statusLabel}`);
    }
    return `• ${b.employee.name} (${parts.join(' | ')})`;
  });

  if (count > maxLines) {
    const remaining = count - maxLines;
    lines.push(
      `و ${remaining} ${remaining === 1 ? 'موظف آخر' : remaining === 2 ? 'موظفان آخران' : 'موظفين آخرين'} في كشف الرواتب.`
    );
  }

  const signature = alertedBreakdowns
    .map((b) => {
      const { nextIncrement, nextPromotion } = b.careerProgression;
      return `${b.id}:${nextIncrement.isAlert ? nextIncrement.dueDate || '1' : '0'}:${
        nextPromotion.isAlert ? nextPromotion.dueDate || '1' : '0'
      }`;
    })
    .sort()
    .join('|');

  return {
    title,
    body: lines.join('\n'),
    tag: 'iraqi-payroll-career-alerts',
    alertedCount: count,
    signature,
  };
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationPermission> {
  if (!isBrowserNotificationSupported()) {
    return 'unsupported';
  }
  try {
    const result = await window.Notification.requestPermission();
    return result;
  } catch {
    return getBrowserNotificationPermission();
  }
}

export function dispatchCareerAlertNotification(
  alertedBreakdowns: SalaryBreakdown[],
  options?: {
    onClick?: () => void;
    notificationCtor?: typeof Notification;
  }
): DispatchNotificationResult {
  const payload = buildCareerAlertNotificationPayload(alertedBreakdowns);
  if (!payload) {
    return { sent: false, reason: 'no_alerts' };
  }

  const Ctor =
    options?.notificationCtor ??
    (isBrowserNotificationSupported() ? window.Notification : undefined);

  if (!Ctor) {
    return { sent: false, reason: 'unsupported', payload };
  }

  const permission = Ctor.permission;
  if (permission === 'denied') {
    return { sent: false, reason: 'permission_denied', payload };
  }
  if (permission !== 'granted') {
    return { sent: false, reason: 'permission_default', payload };
  }

  try {
    const notification = new Ctor(payload.title, {
      body: payload.body,
      tag: payload.tag,
      lang: 'ar',
      dir: 'rtl',
    });

    notification.onclick = () => {
      if (typeof window !== 'undefined') {
        window.focus();
      }
      options?.onClick?.();
      if (typeof notification.close === 'function') {
        notification.close();
      }
    };

    return { sent: true, reason: 'sent', payload };
  } catch (err) {
    return {
      sent: false,
      reason: 'constructor_error',
      payload,
      errorMessage: err instanceof Error ? err.message : String(err),
    };
  }
}
