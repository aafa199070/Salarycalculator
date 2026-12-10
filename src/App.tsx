/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  X,
  RotateCcw,
  Bell,
  BellRing,
  BellOff,
  Mail,
  MessageCircle,
  Send,
  SlidersHorizontal,
  ArrowLeft,
  Zap,
  CheckCircle2,
  History,
} from 'lucide-react';
import {
  BrowserNotificationPermission,
  buildCareerAlertNotificationPayload,
  dispatchCareerAlertNotification,
  getBrowserNotificationPermission,
  getStoredNotificationEnabled,
  requestBrowserNotificationPermission,
  saveNotificationEnabled,
} from './utils/notifications';
import {
  EmployeeSalaryInput,
  SalaryBreakdown,
} from './types/salary';
import {
  INITIAL_SAMPLE_EMPLOYEES,
  calculateEmployeeSalary,
  calculatePayrollSummary,
  formatArabicMonthsLabel,
} from './utils/salary';
import { exportToCSV } from './services/googleSheets';
import { initAuth, googleSignIn, logout, getFirebaseIdToken } from './services/firebaseAuth';

// Components
import { Sidebar, AppSection } from './components/Sidebar';
import { Header } from './components/Header';
import { SummaryCards } from './components/SummaryCards';
import { EmployeeTable } from './components/EmployeeTable';
import { EmployeeModal } from './components/EmployeeModal';
import { PayslipModal } from './components/PayslipModal';
import { GoogleSheetsExportModal } from './components/GoogleSheetsExportModal';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { DeliverySettingsModal } from './components/DeliverySettingsModal';
import { AppSettingsModal } from './components/AppSettingsModal';
import { ProgressionWorkspace } from './components/ProgressionWorkspace';
import { ScaleWorkspace } from './components/ScaleWorkspace';
import { ReportsWorkspace } from './components/ReportsWorkspace';
import { DeliveryPreferences } from './types/delivery';
import {
  appendDispatchLog,
  buildEmployeeCareerAlertKey,
  buildEmployeeMonthlyKey,
  buildEmployeeMonthlyWhatsAppMessage,
  evaluatePendingAutoDispatches,
  filterAdvanceCareerAlerts,
  isMonthlyAutoSummaryDue,
  isValidEmailAddress,
  loadDeliveryPreferences,
  normalizeWhatsAppNumber,
  saveDeliveryPreferences,
} from './utils/deliveryAlerts';
import {
  generatePayrollSummaryPdf,
  generateSingleEmployeePayslipPdf,
} from './services/payrollPdf';
import {
  buildEmployeeCareerWebhookPayload,
  buildMonthlyAdminWebhookPayload,
  dispatchAutomatedWebhook,
  sendCareerDueAlertEmail,
  sendEmployeeMonthlyPayslipEmail,
  sendPayrollSummaryEmail,
} from './services/gmailDelivery';

const MONTH_NAMES_AR: Record<string, string> = {
  '01': 'كانون الثاني (يناير)',
  '02': 'شباط (فبراير)',
  '03': 'آذار (مارس)',
  '04': 'نيسان (أبريل)',
  '05': 'أيار (مايو)',
  '06': 'حزيران (يونيو)',
  '07': 'تموز (يوليو)',
  '08': 'آب (أغسطس)',
  '09': 'أيلول (سبتمبر)',
  '10': 'تشرين الأول (أكتوبر)',
  '11': 'تشرين الثاني (نوفمبر)',
  '12': 'كانون الأول (ديسمبر)',
};

// Module-level guard prevents React StrictMode double-mount from firing duplicate startup notifications
let lastDispatchedAlertSignature: string | null = null;

export default function App() {
  // Active workspace navigation & mobile drawer
  const [activeSection, setActiveSection] = useState<AppSection>('overview');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Theme state synced with localStorage & html.dark
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('iraqi_payroll_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch (e) {
      console.warn('Could not read theme preference:', e);
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('iraqi_payroll_theme', theme);
    } catch (e) {
      console.warn('Could not persist theme preference:', e);
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  // Current month: YYYY-MM
  const [selectedMonth, setSelectedMonth] = useState('2026-11');

  // Employee data state with version migration
  const [employees, setEmployees] = useState<EmployeeSalaryInput[]>(() => {
    try {
      const savedV2 = localStorage.getItem('iraqi_payroll_employees_v2');
      if (savedV2) {
        const parsed = JSON.parse(savedV2);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const sampleById = new Map(INITIAL_SAMPLE_EMPLOYEES.map((s) => [s.id, s]));
          return parsed.map((emp: EmployeeSalaryInput) => {
            const sample = sampleById.get(emp.id);
            if (sample) {
              const needsCareerDates =
                emp.lastIncrementDate === undefined && emp.lastPromotionDate === undefined;
              const needsThanksDate =
                emp.lastThanksLetterDate === undefined && sample.lastThanksLetterDate !== undefined;
              if (needsCareerDates || needsThanksDate) {
                return {
                  ...emp,
                  lastIncrementDate: emp.lastIncrementDate ?? sample.lastIncrementDate,
                  lastPromotionDate: emp.lastPromotionDate ?? sample.lastPromotionDate,
                  thanksLettersCount: emp.thanksLettersCount ?? sample.thanksLettersCount,
                  pmThanksLettersCount: emp.pmThanksLettersCount ?? sample.pmThanksLettersCount,
                  lastThanksLetterDate: emp.lastThanksLetterDate ?? sample.lastThanksLetterDate,
                };
              }
            }
            return emp;
          });
        }
      }
      localStorage.removeItem('iraqi_payroll_employees');
    } catch (e) {
      console.warn('Could not read from localStorage:', e);
    }
    return INITIAL_SAMPLE_EMPLOYEES;
  });

  // Save employees to local persistence
  useEffect(() => {
    try {
      localStorage.setItem('iraqi_payroll_employees_v2', JSON.stringify(employees));
    } catch (e) {
      console.warn('Could not write to localStorage:', e);
    }
  }, [employees]);

  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const handleResetDefaults = () => {
    setIsResetConfirmOpen(true);
  };

  const confirmResetDefaults = () => {
    setEmployees(INITIAL_SAMPLE_EMPLOYEES);
    try {
      localStorage.setItem('iraqi_payroll_employees_v2', JSON.stringify(INITIAL_SAMPLE_EMPLOYEES));
    } catch (e) {
      console.warn('Could not reset localStorage:', e);
    }
    setIsResetConfirmOpen(false);
  };

  // Auth state for Google Workspace Integration
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<{ type: 'info' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const unsubscribe = initAuth(
      (currentUser, accessToken) => {
        setUser(currentUser);
        setToken(accessToken);
        setAuthNotice(null);
      },
      () => {
        setUser(null);
        setToken(null);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const res = await googleSignIn();
      if (res.status === 'success') {
        setUser(res.user);
        setToken(res.accessToken);
        setAuthNotice(null);
      } else if (res.status === 'cancelled') {
        setAuthNotice({ type: 'info', message: res.message });
      } else {
        setAuthNotice({ type: 'error', message: res.message });
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setToken(null);
    setAuthNotice(null);
  };

  // Modals state
  const [isEmployeeModalOpen, setIsEmployeeModalOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeSalaryInput | null>(null);
  const [prefillGradeStage, setPrefillGradeStage] = useState<{ grade: number; stage: number } | null>(null);

  const [isPayslipModalOpen, setIsPayslipModalOpen] = useState(false);
  const [activePayslip, setActivePayslip] = useState<SalaryBreakdown | null>(null);

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isDeliveryModalOpen, setIsDeliveryModalOpen] = useState(false);
  const [isAppSettingsOpen, setIsAppSettingsOpen] = useState(false);
  const [deliveryModalInitialTab, setDeliveryModalInitialTab] = useState<
    'email' | 'whatsapp' | 'logs'
  >('email');
  const [deliveryModalConfirmSend, setDeliveryModalConfirmSend] = useState(false);

  const [deliveryPrefs, setDeliveryPrefs] = useState<DeliveryPreferences>(() =>
    loadDeliveryPreferences()
  );
  const deliveryPrefsRef = useRef(deliveryPrefs);
  deliveryPrefsRef.current = deliveryPrefs;

  const isAutoDispatchRunningRef = useRef(false);
  const [isAutoDispatching, setIsAutoDispatching] = useState(false);
  const [autoDispatchNotice, setAutoDispatchNotice] = useState<{
    type: 'success' | 'warning';
    message: string;
  } | null>(null);

  const handleUpdateDeliveryPrefs = useCallback((next: DeliveryPreferences) => {
    deliveryPrefsRef.current = next;
    setDeliveryPrefs(next);
    saveDeliveryPreferences(next);
  }, []);

  useEffect(() => {
    if (user?.email && !deliveryPrefs.recipientEmail.trim()) {
      handleUpdateDeliveryPrefs({
        ...deliveryPrefs,
        recipientEmail: user.email,
      });
    }
  }, [user?.email, deliveryPrefs, handleUpdateDeliveryPrefs]);

  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  // Calculate full salary breakdowns using global default alert duration + per-employee overrides
  const breakdowns = useMemo(() => {
    return employees.map((emp) =>
      calculateEmployeeSalary(emp, undefined, deliveryPrefs.advanceAlertMonths)
    );
  }, [employees, deliveryPrefs.advanceAlertMonths]);

  const customAlertEmployeeCount = useMemo(() => {
    return employees.filter(
      (emp) => typeof emp.customAlertMonths === 'number' && emp.customAlertMonths >= 1
    ).length;
  }, [employees]);

  const concernedEmailCount = useMemo(() => {
    return employees.filter(
      (emp) => emp.autoNotifyEnabled !== false && isValidEmailAddress(emp.email || '')
    ).length;
  }, [employees]);

  const concernedWhatsAppCount = useMemo(() => {
    return employees.filter(
      (emp) =>
        emp.autoNotifyEnabled !== false &&
        Boolean(normalizeWhatsAppNumber(emp.whatsappNumber || ''))
    ).length;
  }, [employees]);

  const careerAlertEmployees = useMemo(() => {
    return breakdowns.filter((b) => b.careerProgression.hasAnyRedAlert);
  }, [breakdowns]);

  const autoAdvancedCount = useMemo(() => {
    return breakdowns.filter((b) => b.autoAdvancement.hasAutoAdvanced).length;
  }, [breakdowns]);

  const pendingAutoPlan = useMemo(
    () =>
      evaluatePendingAutoDispatches({
        prefs: deliveryPrefs,
        breakdowns,
        selectedMonth,
      }),
    [deliveryPrefs, breakdowns, selectedMonth]
  );

  const isMonthlyReportDue = useMemo(
    () =>
      !deliveryPrefs.autoDispatchAuthorized &&
      isMonthlyAutoSummaryDue(deliveryPrefs, selectedMonth),
    [deliveryPrefs, selectedMonth]
  );

  const isDeliveryConfigured = useMemo(
    () =>
      (deliveryPrefs.emailEnabled && isValidEmailAddress(deliveryPrefs.recipientEmail)) ||
      (deliveryPrefs.whatsappEnabled &&
        Boolean(normalizeWhatsAppNumber(deliveryPrefs.whatsappNumber))),
    [deliveryPrefs]
  );

  const openDeliveryModal = useCallback(
    (tab: 'email' | 'whatsapp' | 'logs' = 'email', confirmSend = false) => {
      setDeliveryModalInitialTab(tab);
      setDeliveryModalConfirmSend(confirmSend);
      setIsDeliveryModalOpen(true);
    },
    []
  );

  // Browser Notifications state for upcoming increments & promotions
  const [notificationPermission, setNotificationPermission] =
    useState<BrowserNotificationPermission>(() => getBrowserNotificationPermission());
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() =>
    getStoredNotificationEnabled()
  );
  const [notificationNotice, setNotificationNotice] = useState<{
    type: 'success' | 'info' | 'warning';
    message: string;
  } | null>(null);

  const focusAlertsView = useCallback(() => {
    setActiveSection('progression');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Listen to browser permission changes when Permissions API is supported
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    let status: PermissionStatus | null = null;
    let cancelled = false;
    const handlePermChange = () => {
      if (!cancelled) {
        setNotificationPermission(getBrowserNotificationPermission());
      }
    };
    navigator.permissions
      .query({ name: 'notifications' as PermissionName })
      .then((permStatus) => {
        if (cancelled) return;
        status = permStatus;
        permStatus.addEventListener('change', handlePermChange);
      })
      .catch(() => {
        // Permissions API for 'notifications' may not be available in all browsers
      });

    return () => {
      cancelled = true;
      if (status) {
        status.removeEventListener('change', handlePermChange);
      }
    };
  }, []);

  // Automatically dispatch a Browser Notification on app open (and if new alerts appear) when permission is granted
  useEffect(() => {
    if (notificationPermission !== 'granted' || !notificationsEnabled) return;
    if (careerAlertEmployees.length === 0) return;

    const payload = buildCareerAlertNotificationPayload(careerAlertEmployees);
    if (!payload) return;

    if (lastDispatchedAlertSignature === payload.signature) return;

    const res = dispatchCareerAlertNotification(careerAlertEmployees, {
      onClick: focusAlertsView,
    });
    if (res.sent) {
      lastDispatchedAlertSignature = payload.signature;
    }
  }, [careerAlertEmployees, notificationPermission, notificationsEnabled, focusAlertsView]);

  const handleSendNotificationNow = useCallback(async () => {
    let currentPermission = getBrowserNotificationPermission();
    setNotificationPermission(currentPermission);

    if (currentPermission === 'unsupported') {
      setNotificationNotice({
        type: 'warning',
        message: 'المتصفح الحالي لا يدعم إشعارات سطح المكتب (Browser Notifications).',
      });
      return;
    }

    if (currentPermission === 'default') {
      currentPermission = await requestBrowserNotificationPermission();
      setNotificationPermission(currentPermission);
    }

    if (currentPermission === 'denied') {
      setNotificationNotice({
        type: 'warning',
        message:
          'تم حظر إشعارات المتصفح. يرجى السماح بالإشعارات من أيقونة الإعدادات بجانب رابط الموقع ثم المحاولة مجدداً.',
      });
      return;
    }

    if (currentPermission !== 'granted') {
      setNotificationNotice({
        type: 'info',
        message: 'لم يتم منح صلاحية إشعارات المتصفح بعد.',
      });
      return;
    }

    setNotificationsEnabled(true);
    saveNotificationEnabled(true);

    if (careerAlertEmployees.length === 0) {
      setNotificationNotice({
        type: 'success',
        message:
          'تم تفعيل إشعارات المتصفح. لا توجد استحقاقات قريبة حالياً، وسيتم إشعارك تلقائياً عند وجود أي علاوة أو ترفيع قريب.',
      });
      return;
    }

    const res = dispatchCareerAlertNotification(careerAlertEmployees, {
      onClick: focusAlertsView,
    });

    if (res.sent && res.payload) {
      lastDispatchedAlertSignature = res.payload.signature;
      const count = res.payload.alertedCount;
      const countPhrase =
        count === 1
          ? 'موظف واحد لديه استحقاق قريب'
          : count === 2
          ? 'موظفين اثنين لديهما استحقاق قريب'
          : count <= 10
          ? `${count} موظفين لديهم استحقاق قريب`
          : `${count} موظفاً لديهم استحقاق قريب`;
      setNotificationNotice({
        type: 'success',
        message: `تم إرسال إشعار المتصفح بنجاح لـ ${countPhrase}.`,
      });
    } else if (res.reason === 'constructor_error') {
      setNotificationNotice({
        type: 'warning',
        message: 'تعذر عرض إشعار المتصفح في هذا المتصفح، ولكن التنبيهات ظاهرة في قسم العلاوات والترفيع.',
      });
    }
  }, [careerAlertEmployees, focusAlertsView]);

  const handleToggleNotifications = useCallback(async () => {
    if (notificationPermission === 'granted') {
      const nextEnabled = !notificationsEnabled;
      setNotificationsEnabled(nextEnabled);
      saveNotificationEnabled(nextEnabled);
      if (nextEnabled) {
        if (careerAlertEmployees.length > 0) {
          const res = dispatchCareerAlertNotification(careerAlertEmployees, {
            onClick: focusAlertsView,
          });
          if (res.sent && res.payload) {
            lastDispatchedAlertSignature = res.payload.signature;
          }
        }
        setNotificationNotice({
          type: 'success',
          message: 'تم تفعيل إشعارات المتصفح التلقائية للاستحقاقات القريبة عند فتح التطبيق.',
        });
      } else {
        setNotificationNotice({
          type: 'info',
          message: 'تم إيقاف إشعارات المتصفح التلقائية مؤقتاً. يمكنك إعادة تفعيلها في أي وقت.',
        });
      }
      return;
    }

    await handleSendNotificationNow();
  }, [
    careerAlertEmployees,
    handleSendNotificationNow,
    notificationPermission,
    notificationsEnabled,
    focusAlertsView,
  ]);

  // Month label in Arabic
  const monthLabel = useMemo(() => {
    const [year, month] = selectedMonth.split('-');
    const mName = MONTH_NAMES_AR[month] || month;
    return `${mName} ${year}`;
  }, [selectedMonth]);

  // Calculate payroll summary
  const summary = useMemo(() => {
    return calculatePayrollSummary(breakdowns, selectedMonth);
  }, [breakdowns, selectedMonth]);

  // Hands-free Automatic Dispatch Engine (Monthly Reports + Per-Employee Payslips + Upcoming Career Alerts)
  const runAutoDispatchCycle = useCallback(async () => {
    const currentPrefs = deliveryPrefsRef.current;
    if (!currentPrefs.autoDispatchAuthorized || isAutoDispatchRunningRef.current) return;
    if (breakdowns.length === 0) return;

    const plan = evaluatePendingAutoDispatches({
      prefs: currentPrefs,
      breakdowns,
      selectedMonth,
    });

    const canSendEmailNow = Boolean(token) && plan.totalPendingEmailCount > 0;
    const canSendWebhookNow = plan.totalPendingWebhookCount > 0;

    if (!canSendEmailNow && !canSendWebhookNow) return;

    isAutoDispatchRunningRef.current = true;
    setIsAutoDispatching(true);

    let nextPrefs: DeliveryPreferences = {
      ...currentPrefs,
      sentCareerAlertKeys: { ...(currentPrefs.sentCareerAlertKeys || {}) },
      sentEmployeeMonthlyKeys: { ...(currentPrefs.sentEmployeeMonthlyKeys || {}) },
      dispatchLogs: [...(currentPrefs.dispatchLogs || [])],
    };

    let sentCount = 0;
    let failedCount = 0;
    const alertItems = filterAdvanceCareerAlerts(breakdowns, currentPrefs.advanceAlertMonths);

    try {
      // 1) Automated Gmail dispatches (when session token is active)
      if (canSendEmailNow && token) {
        if (plan.adminMonthlyEmailDue) {
          try {
            const pdf = currentPrefs.includePdfAttachment
              ? await generatePayrollSummaryPdf({
                  breakdowns,
                  summary,
                  monthLabel,
                  selectedMonth,
                  alertItems,
                  advanceAlertMonths: currentPrefs.advanceAlertMonths,
                })
              : null;
            const res = await sendPayrollSummaryEmail({
              accessToken: token,
              recipientEmail: currentPrefs.recipientEmail,
              summary,
              monthLabel,
              alertItems,
              advanceAlertMonths: currentPrefs.advanceAlertMonths,
              pdfAttachment: pdf,
            });
            nextPrefs.lastSentMonth = selectedMonth;
            nextPrefs.lastSentAt = res.sentAt;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'monthly_admin_summary',
              channel: 'gmail',
              recipientName: 'الإدارة / مسؤول الرواتب',
              recipientTarget: res.recipientEmail,
              status: 'sent',
              summary: `إرسال تلقائي لملخص شهر ${monthLabel}`,
            });
            sentCount++;
          } catch (err: any) {
            failedCount++;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'monthly_admin_summary',
              channel: 'gmail',
              recipientName: 'الإدارة / مسؤول الرواتب',
              recipientTarget: currentPrefs.recipientEmail,
              status: 'failed',
              summary: err?.message || 'فشل الإرسال التلقائي عبر Gmail',
            });
          }
        }

        for (const empBreakdown of plan.employeeMonthlyEmailsDue) {
          const emp = empBreakdown.employee;
          const mKey = buildEmployeeMonthlyKey(empBreakdown.id, selectedMonth);
          try {
            const pdf = currentPrefs.includePdfAttachment
              ? await generateSingleEmployeePayslipPdf({
                  breakdown: empBreakdown,
                  monthLabel,
                  selectedMonth,
                })
              : null;
            const res = await sendEmployeeMonthlyPayslipEmail({
              accessToken: token,
              breakdown: empBreakdown,
              monthLabel,
              pdfAttachment: pdf,
            });
            nextPrefs.sentEmployeeMonthlyKeys[`email:${mKey}`] = res.sentAt;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'monthly_employee_payslip',
              channel: 'gmail',
              recipientName: emp.name,
              recipientTarget: res.recipientEmail,
              status: 'sent',
              summary: `إرسال تلقائي لقسيمة شهر ${monthLabel}`,
            });
            sentCount++;
          } catch (err: any) {
            failedCount++;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'monthly_employee_payslip',
              channel: 'gmail',
              recipientName: emp.name,
              recipientTarget: emp.email || '',
              status: 'failed',
              summary: err?.message || 'فشل إرسال قسيمة الموظف',
            });
          }
        }

        if (
          plan.adminCareerAlertsDue.length > 0 &&
          currentPrefs.emailEnabled &&
          isValidEmailAddress(currentPrefs.recipientEmail)
        ) {
          try {
            const res = await sendCareerDueAlertEmail({
              accessToken: token,
              recipientEmail: currentPrefs.recipientEmail,
              mode: 'admin',
              alertItems: plan.adminCareerAlertsDue,
              advanceAlertMonths: currentPrefs.advanceAlertMonths,
            });
            for (const item of plan.adminCareerAlertsDue) {
              const cp = item.breakdown.careerProgression;
              const kind =
                item.incrementSoon && item.promotionSoon
                  ? 'both'
                  : item.incrementSoon
                  ? 'increment'
                  : 'promotion';
              const adminKey = `admin:${buildEmployeeCareerAlertKey(
                item.breakdown.id,
                kind,
                item.incrementSoon ? cp.nextIncrement.dueDate : null,
                item.promotionSoon ? cp.nextPromotion.dueDate : null
              )}`;
              nextPrefs.sentCareerAlertKeys[adminKey] = res.sentAt;
            }
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'career_admin_digest',
              channel: 'gmail',
              recipientName: 'الإدارة / مسؤول الرواتب',
              recipientTarget: res.recipientEmail,
              status: 'sent',
              summary: `تنبيه تلقائي لـ ${plan.adminCareerAlertsDue.length} موظفين باقتراب العلاوة/الترفيع`,
            });
            sentCount++;
          } catch (err: any) {
            failedCount++;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'career_admin_digest',
              channel: 'gmail',
              recipientName: 'الإدارة / مسؤول الرواتب',
              recipientTarget: currentPrefs.recipientEmail,
              status: 'failed',
              summary: err?.message || 'فشل إرسال تنبيه الاستحقاقات للإدارة',
            });
          }
        }

        for (const item of plan.employeeCareerAlertEmailsDue) {
          const emp = item.breakdown.employee;
          const cp = item.breakdown.careerProgression;
          const kind =
            item.incrementSoon && item.promotionSoon
              ? 'both'
              : item.incrementSoon
              ? 'increment'
              : 'promotion';
          const empKey = `emp:${buildEmployeeCareerAlertKey(
            item.breakdown.id,
            kind,
            item.incrementSoon ? cp.nextIncrement.dueDate : null,
            item.promotionSoon ? cp.nextPromotion.dueDate : null
          )}`;
          try {
            const res = await sendCareerDueAlertEmail({
              accessToken: token,
              recipientEmail: emp.email || '',
              mode: 'employee',
              alertItems: [item],
              advanceAlertMonths: emp.customAlertMonths ?? currentPrefs.advanceAlertMonths,
            });
            nextPrefs.sentCareerAlertKeys[`email:${empKey}`] = res.sentAt;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'career_employee_alert',
              channel: 'gmail',
              recipientName: emp.name,
              recipientTarget: res.recipientEmail,
              status: 'sent',
              summary: `تنبيه تلقائي للموظف بموعد العلاوة/الترفيع القادم`,
            });
            sentCount++;
          } catch (err: any) {
            failedCount++;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'career_employee_alert',
              channel: 'gmail',
              recipientName: emp.name,
              recipientTarget: emp.email || '',
              status: 'failed',
              summary: err?.message || 'فشل إرسال تنبيه الاستحقاق للموظف',
            });
          }
        }
      }

      // 2) Automated Webhook dispatches (WhatsApp Business / Make / n8n / External)
      if (canSendWebhookNow) {
        const nowIso = new Date().toISOString();
        const webhookIdToken = currentPrefs.webhookSendFirebaseToken
          ? await getFirebaseIdToken()
          : null;

        if (currentPrefs.webhookSendFirebaseToken && !webhookIdToken) {
          failedCount++;
          nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
            kind: 'monthly_admin_summary',
            channel: 'webhook',
            recipientName: 'خادم Webhook الخاص',
            recipientTarget: currentPrefs.webhookUrl,
            status: 'failed',
            summary: 'تم إيقاف الإرسال: يرجى تسجيل الدخول بحساب Google لإرفاق Firebase ID Token.',
          });
        } else {
        if (plan.adminMonthlyWebhookDue) {
          try {
            await dispatchAutomatedWebhook({
              webhookUrl: currentPrefs.webhookUrl,
              firebaseIdToken: webhookIdToken,
              payload: buildMonthlyAdminWebhookPayload({
                summary,
                breakdowns,
                monthLabel,
                selectedMonth,
                alertItems,
                recipientEmail: currentPrefs.recipientEmail,
                whatsappNumber: currentPrefs.whatsappNumber,
              }),
            });
            nextPrefs.sentWebhookMonthlyMonth = selectedMonth;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'monthly_admin_summary',
              channel: 'webhook',
              recipientName: 'الإدارة (Webhook آلي)',
              recipientTarget: currentPrefs.whatsappNumber || currentPrefs.webhookUrl,
              status: 'sent',
              summary: `إرسال آلي لملخص شهر ${monthLabel} عبر Webhook`,
            });
            sentCount++;
          } catch (err: any) {
            failedCount++;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'monthly_admin_summary',
              channel: 'webhook',
              recipientName: 'الإدارة (Webhook آلي)',
              recipientTarget: currentPrefs.webhookUrl,
              status: 'failed',
              summary: err?.message || 'فشل إرسال الملخص الشهري عبر Webhook',
            });
          }
        }

        for (const empBreakdown of plan.employeeMonthlyWebhooksDue) {
          const emp = empBreakdown.employee;
          const mKey = buildEmployeeMonthlyKey(empBreakdown.id, selectedMonth);
          const waPhone = normalizeWhatsAppNumber(emp.whatsappNumber || '');
          try {
            await dispatchAutomatedWebhook({
              webhookUrl: currentPrefs.webhookUrl,
              firebaseIdToken: webhookIdToken,
              payload: {
                event: 'monthly_payroll_report',
                triggeredAt: nowIso,
                month: selectedMonth,
                monthLabel,
                recipient: {
                  role: 'employee',
                  name: emp.name,
                  email: emp.email || undefined,
                  whatsappNumber: waPhone || undefined,
                },
                messageText: buildEmployeeMonthlyWhatsAppMessage(empBreakdown, monthLabel),
              },
            });
            nextPrefs.sentEmployeeMonthlyKeys[`wh:${mKey}`] = nowIso;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'monthly_employee_payslip',
              channel: 'webhook',
              recipientName: emp.name,
              recipientTarget: `+${waPhone}`,
              status: 'sent',
              summary: `إرسال آلي لقسيمة شهر ${monthLabel} عبر Webhook/واتساب`,
            });
            sentCount++;
          } catch (err: any) {
            failedCount++;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'monthly_employee_payslip',
              channel: 'webhook',
              recipientName: emp.name,
              recipientTarget: `+${waPhone}`,
              status: 'failed',
              summary: err?.message || 'فشل إرسال القسيمة عبر Webhook',
            });
          }
        }

        for (const item of plan.employeeCareerAlertWebhooksDue) {
          const emp = item.breakdown.employee;
          const cp = item.breakdown.careerProgression;
          const kind =
            item.incrementSoon && item.promotionSoon
              ? 'both'
              : item.incrementSoon
              ? 'increment'
              : 'promotion';
          const empKey = `emp:${buildEmployeeCareerAlertKey(
            item.breakdown.id,
            kind,
            item.incrementSoon ? cp.nextIncrement.dueDate : null,
            item.promotionSoon ? cp.nextPromotion.dueDate : null
          )}`;
          const waPhone = normalizeWhatsAppNumber(emp.whatsappNumber || '');
          try {
            await dispatchAutomatedWebhook({
              webhookUrl: currentPrefs.webhookUrl,
              firebaseIdToken: webhookIdToken,
              payload: buildEmployeeCareerWebhookPayload(item),
            });
            nextPrefs.sentCareerAlertKeys[`wh:${empKey}`] = nowIso;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'career_employee_alert',
              channel: 'webhook',
              recipientName: emp.name,
              recipientTarget: `+${waPhone}`,
              status: 'sent',
              summary: `إرسال آلي لتنبيه العلاوة/الترفيع عبر Webhook/واتساب`,
            });
            sentCount++;
          } catch (err: any) {
            failedCount++;
            nextPrefs.dispatchLogs = appendDispatchLog(nextPrefs.dispatchLogs, {
              kind: 'career_employee_alert',
              channel: 'webhook',
              recipientName: emp.name,
              recipientTarget: `+${waPhone}`,
              status: 'failed',
              summary: err?.message || 'فشل إرسال تنبيه الاستحقاق عبر Webhook',
            });
          }
        }
        }
      }

      handleUpdateDeliveryPrefs(nextPrefs);

      if (sentCount > 0) {
        setAutoDispatchNotice({
          type: 'success',
          message: `تم الإرسال التلقائي لـ ${sentCount} ${
            sentCount === 1 ? 'إشعار/تقرير' : 'إشعارات وتقارير'
          } بنجاح دون تدخل يدوي${failedCount > 0 ? ` (وتعذر ${failedCount})` : ''}.`,
        });
      } else if (failedCount > 0) {
        setAutoDispatchNotice({
          type: 'warning',
          message: `تعذر إكمال ${failedCount} عملية إرسال تلقائي. راجع سجل الإرسال للتفاصيل.`,
        });
      }
    } finally {
      isAutoDispatchRunningRef.current = false;
      setIsAutoDispatching(false);
    }
  }, [breakdowns, handleUpdateDeliveryPrefs, monthLabel, selectedMonth, summary, token]);

  useEffect(() => {
    if (!deliveryPrefs.autoDispatchAuthorized) return;
    runAutoDispatchCycle();
  }, [
    deliveryPrefs.autoDispatchAuthorized,
    deliveryPrefs.autoSendMonthlyReport,
    deliveryPrefs.autoSendCareerAlerts,
    deliveryPrefs.autoSendToEmployees,
    deliveryPrefs.autoSendToAdmin,
    deliveryPrefs.monthlySendDay,
    deliveryPrefs.advanceAlertMonths,
    deliveryPrefs.webhookEnabled,
    deliveryPrefs.webhookUrl,
    token,
    selectedMonth,
    breakdowns,
    runAutoDispatchCycle,
  ]);

  // Handlers for employee CRUD
  const handleOpenAddModal = () => {
    setEditingEmployee(null);
    setPrefillGradeStage(null);
    setIsEmployeeModalOpen(true);
  };

  const handleAddWithGradeStage = (grade: number, stage: number) => {
    setEditingEmployee(null);
    setPrefillGradeStage({ grade, stage });
    setIsEmployeeModalOpen(true);
  };

  const handleEditEmployee = (emp: EmployeeSalaryInput) => {
    setPrefillGradeStage(null);
    setEditingEmployee(emp);
    setIsEmployeeModalOpen(true);
  };

  const handleSaveEmployee = (emp: EmployeeSalaryInput) => {
    setEmployees((prev) => {
      const existingIdx = prev.findIndex((e) => e.id === emp.id);
      if (existingIdx >= 0) {
        const next = [...prev];
        next[existingIdx] = emp;
        return next;
      } else {
        return [emp, ...prev];
      }
    });
  };

  const handleDeleteEmployeePrompt = (id: string, name: string) => {
    setDeleteTarget({ id, name });
  };

  const handleConfirmDelete = () => {
    if (deleteTarget) {
      setEmployees((prev) => prev.filter((e) => e.id !== deleteTarget.id));
      setDeleteTarget(null);
    }
  };

  const handleUpdateEmployeeAlertMonths = (
    employeeId: string,
    customAlertMonths: number | undefined
  ) => {
    setEmployees((prev) =>
      prev.map((emp) =>
        emp.id === employeeId ? { ...emp, customAlertMonths } : emp
      )
    );
  };

  const handleResetAllEmployeeAlertMonths = () => {
    setEmployees((prev) =>
      prev.map((emp) => {
        if (emp.customAlertMonths === undefined) return emp;
        const { customAlertMonths: _removed, ...rest } = emp;
        return rest;
      })
    );
  };

  const handleViewPayslip = (breakdown: SalaryBreakdown) => {
    setActivePayslip(breakdown);
    setIsPayslipModalOpen(true);
  };

  const handleExportCSV = () => {
    exportToCSV(breakdowns, `كشف_رواتب_العراق_${selectedMonth}.csv`);
  };

  const handlePrintAll = () => {
    if (activeSection !== 'overview') {
      setActiveSection('overview');
      setTimeout(() => {
        window.print();
      }, 100);
    } else {
      window.print();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-['Cairo',sans-serif] transition-colors duration-150">
      <div className="app-main-shell min-h-screen flex">
        {/* RTL Navigation Sidebar (Right Rail on Desktop, Drawer on Mobile) */}
        <Sidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          isMobileOpen={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
          totalEmployees={employees.length}
          careerAlertCount={careerAlertEmployees.length}
          autoAdvancedCount={autoAdvancedCount}
          onOpenAppSettings={() => setIsAppSettingsOpen(true)}
          onResetDefaults={handleResetDefaults}
          notificationPermission={notificationPermission}
          notificationsEnabled={notificationsEnabled}
          onToggleNotifications={handleToggleNotifications}
          customAlertEmployeeCount={customAlertEmployeeCount}
          selectedMonth={selectedMonth}
          onSelectMonth={setSelectedMonth}
          isGoogleConnected={Boolean(user && token)}
          userDisplayName={user?.displayName || user?.email}
          isLoggingIn={isLoggingIn}
          onLogin={handleLogin}
          onLogout={handleLogout}
        />

        {/* Workspace Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          <Header
            activeSection={activeSection}
            onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
            user={user}
            token={token}
            onLogin={handleLogin}
            onLogout={handleLogout}
            isLoggingIn={isLoggingIn}
            onOpenAddModal={handleOpenAddModal}
            selectedMonth={selectedMonth}
            onSelectMonth={setSelectedMonth}
            monthLabel={monthLabel}
            totalEmployees={employees.length}
            theme={theme}
            onToggleTheme={handleToggleTheme}
          />

          <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5">
            {/* Auth Notice Banner (shown when popup closed/blocked outside export modal) */}
            {authNotice && !isExportModalOpen && (
              <div
                className={`no-print rounded-xl border p-3 flex items-center justify-between gap-3 text-xs ${
                  authNotice.type === 'error'
                    ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-200'
                    : 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{authNotice.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthNotice(null)}
                  className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="إغلاق التنبيه"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Notification Feedback Notice */}
            {notificationNotice && (
              <div
                role="status"
                className={`no-print rounded-xl border p-3 flex items-center justify-between gap-3 text-xs ${
                  notificationNotice.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'
                    : notificationNotice.type === 'warning'
                    ? 'bg-red-50 dark:bg-red-950/60 border-red-200 dark:border-red-800/70 text-red-800 dark:text-red-200'
                    : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  {notificationNotice.type === 'warning' ? (
                    <BellOff className="w-4 h-4 shrink-0" />
                  ) : (
                    <BellRing className="w-4 h-4 shrink-0" />
                  )}
                  <span>{notificationNotice.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setNotificationNotice(null)}
                  className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="إغلاق إشعار الحالة"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Automated Dispatch Status Notice */}
            {autoDispatchNotice && (
              <div
                role="status"
                className={`no-print rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                  autoDispatchNotice.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/70 text-emerald-900 dark:text-emerald-200'
                    : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span className="font-semibold">{autoDispatchNotice.message}</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openDeliveryModal('logs', false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/80 dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-[11px] font-bold hover:bg-white cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>عرض سجل الإرسال</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutoDispatchNotice(null)}
                    className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                    aria-label="إغلاق إشعار الإرسال التلقائي"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Pending Automated Gmail Reconnect Banner (when authorized & items due but Gmail session ended) */}
            {deliveryPrefs.autoDispatchAuthorized &&
              pendingAutoPlan.totalPendingEmailCount > 0 &&
              !token && (
                <div className="no-print rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/85 dark:bg-amber-950/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-extrabold text-amber-950 dark:text-amber-200">
                        يوجد {pendingAutoPlan.totalPendingEmailCount} تقارير / تنبيهات جاهزة للإرسال التلقائي عبر Gmail
                      </h3>
                      <p className="text-[11px] text-amber-800 dark:text-amber-300 mt-0.5">
                        اضغط لربط جلسة Google وسيقوم النظام فوراً بإرسال جميع الرسائل المستحقة للشخص المعني والإدارة تلقائياً.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogin}
                    disabled={isLoggingIn}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isLoggingIn ? 'جاري الاتصال...' : 'ربط Google وإرسال المعلق تلقائياً'}</span>
                  </button>
                </div>
              )}

            {/* Manual Monthly PDF Dispatch Banner (shown only when hands-free auto-dispatch is not yet enabled) */}
            {isMonthlyReportDue && (
              <div className="no-print rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/80 dark:bg-emerald-950/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-extrabold text-emerald-950 dark:text-emerald-200">
                      التلخيص الشهري التلقائي جاهز للإرسال ({monthLabel})
                    </h3>
                    <p className="text-[11px] text-emerald-800 dark:text-emerald-300 mt-0.5">
                      حلّ موعد إرسال ملخص الرواتب الشهري بصيغة PDF إلى{' '}
                      <strong dir="ltr">{deliveryPrefs.recipientEmail}</strong>
                      {careerAlertEmployees.length > 0
                        ? ` مع ${careerAlertEmployees.length} تنبيهات مسبقة للاستحقاقات الوظيفية.`
                        : '.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openDeliveryModal('email', true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>تأكيد إرسال التقرير PDF</span>
                  </button>
                  {deliveryPrefs.whatsappEnabled &&
                    normalizeWhatsAppNumber(deliveryPrefs.whatsappNumber) && (
                      <button
                        type="button"
                        onClick={() => openDeliveryModal('whatsapp', false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-green-600 hover:bg-green-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>فتح واتساب</span>
                      </button>
                    )}
                </div>
              </div>
            )}

            {/* Printable Official Sheet Header (shown only when printing full sheet) */}
            <div className="hidden print-only text-center border-b-2 border-slate-900 pb-4 mb-4">
              <div className="flex justify-between items-center text-xs text-right">
                <div>
                  <p className="font-bold">جمهورية العراق</p>
                  <p>دائرة الشؤون المالية والحسابات</p>
                  <p>شعبة تدقيق الرواتب والأجور</p>
                </div>
                <div className="text-center">
                  <h1 className="text-lg font-black text-slate-900">
                    كشف رواتب ومستحقات الموظفين بالدينار العراقي (IQD)
                  </h1>
                  <p className="text-sm font-bold text-emerald-900 mt-1">
                    لشهر: {monthLabel}
                  </p>
                </div>
                <div className="text-left font-mono">
                  <p>التاريخ: {new Date().toLocaleDateString('ar-IQ')}</p>
                  <p>عدد الموظفين: {breakdowns.length}</p>
                </div>
              </div>
            </div>

            {/* Section 1: Overview (KPI Cards + Allocation Bar + Compact Alert Strip + Employee Table) */}
            {activeSection === 'overview' && (
              <>
                <SummaryCards summary={summary} />

                {/* Compact Pre-Alert Strip (keeps Employee Table immediately scannable) */}
                {careerAlertEmployees.length > 0 && (
                  <div
                    id="career-alerts-banner"
                    className="no-print rounded-xl border border-red-200 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/30 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                  >
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0">
                        <Bell className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-red-950 dark:text-red-200">
                          استحقاقات وظيفية قريبة ({careerAlertEmployees.length} موظف خلال{' '}
                          {formatArabicMonthsLabel(deliveryPrefs.advanceAlertMonths)})
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-red-800 dark:text-red-300 mt-0.5">
                          {careerAlertEmployees.slice(0, 4).map((b, idx) => (
                            <React.Fragment key={b.id}>
                              {idx > 0 && <span aria-hidden="true">·</span>}
                              <button
                                type="button"
                                onClick={() => handleEditEmployee(b.employee)}
                                className="font-semibold hover:underline cursor-pointer"
                              >
                                {b.employee.name}
                              </button>
                            </React.Fragment>
                          ))}
                          {careerAlertEmployees.length > 4 && (
                            <span className="text-red-700 dark:text-red-400">
                              +{careerAlertEmployees.length - 4} آخرين
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setActiveSection('progression')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span>تفاصيل العلاوات والترفيع</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openDeliveryModal('email', false)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-red-200 dark:border-red-800/70 hover:bg-red-50 dark:hover:bg-red-950/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Mail className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                        <span>إرسال بالبريد / واتساب</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setIsAppSettingsOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-red-200 dark:border-red-800/70 hover:bg-red-50 dark:hover:bg-red-950/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                        <span>تخصيص التنبيه</span>
                      </button>
                    </div>
                  </div>
                )}

                <EmployeeTable
                  breakdowns={breakdowns}
                  onEditEmployee={handleEditEmployee}
                  onDeleteEmployee={handleDeleteEmployeePrompt}
                  onViewPayslip={handleViewPayslip}
                />

                {/* Printable Signatures block for full sheet print */}
                <div className="hidden print-only pt-8 mt-6 border-t border-slate-400">
                  <div className="grid grid-cols-4 gap-4 text-center text-xs font-bold text-slate-800">
                    <div>
                      <p className="mb-10">منظم الكشف (المحاسب المسؤول)</p>
                      <p className="border-t border-slate-600 pt-1">التوقيع والاسم</p>
                    </div>
                    <div>
                      <p className="mb-10">مدقق الحسابات</p>
                      <p className="border-t border-slate-600 pt-1">التوقيع والاسم</p>
                    </div>
                    <div>
                      <p className="mb-10">مدير قسم الشؤون المالية</p>
                      <p className="border-t border-slate-600 pt-1">التوقيع والاسم</p>
                    </div>
                    <div>
                      <p className="mb-10">مصادقة المدير العام / الإدارة العليا</p>
                      <p className="border-t border-slate-600 pt-1">التوقيع والختم</p>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Section 2: Career Progression & Increments */}
            {activeSection === 'progression' && (
              <ProgressionWorkspace
                breakdowns={breakdowns}
                defaultAlertMonths={deliveryPrefs.advanceAlertMonths}
                onEditEmployee={handleEditEmployee}
                onSaveEmployee={handleSaveEmployee}
                onViewPayslip={handleViewPayslip}
                onOpenAppSettings={() => setIsAppSettingsOpen(true)}
              />
            )}

            {/* Section 3: Interactive Iraqi Salary Scale Explorer */}
            {activeSection === 'scale' && (
              <ScaleWorkspace onAddWithGradeStage={handleAddWithGradeStage} />
            )}

            {/* Section 4: Reports, Exports & Automated Dispatch */}
            {activeSection === 'reports' && (
              <ReportsWorkspace
                user={user}
                token={token}
                monthLabel={monthLabel}
                totalEmployees={employees.length}
                careerAlertCount={careerAlertEmployees.length}
                deliveryPrefs={deliveryPrefs}
                isDeliveryConfigured={isDeliveryConfigured}
                customAlertEmployeeCount={customAlertEmployeeCount}
                concernedEmailCount={concernedEmailCount}
                concernedWhatsAppCount={concernedWhatsAppCount}
                onOpenExportModal={() => setIsExportModalOpen(true)}
                onOpenDeliveryEmail={() => openDeliveryModal('email', false)}
                onOpenDeliveryWhatsApp={() => openDeliveryModal('whatsapp', false)}
                onOpenDeliveryLogs={() => openDeliveryModal('logs', false)}
                onExportCSV={handleExportCSV}
                onPrintAll={handlePrintAll}
                onOpenAppSettings={() => setIsAppSettingsOpen(true)}
              />
            )}
          </main>

          {/* Clean Workspace Footer */}
          <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-3.5 text-xs text-slate-500 dark:text-slate-400 no-print mt-auto transition-colors duration-150">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2">
              <p>
                نظام حساب الرواتب بالدينار العراقي © {new Date().getFullYear()} · متوافق مع قانون رواتب موظفي الدولة رقم 22 لسنة 2008
              </p>
              <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 tabular-nums">
                <span>{monthLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{employees.length} موظف</span>
              </div>
            </div>
          </footer>
        </div>
      </div>

      {/* Modals */}
      <EmployeeModal
        isOpen={isEmployeeModalOpen}
        onClose={() => {
          setIsEmployeeModalOpen(false);
          setPrefillGradeStage(null);
        }}
        onSave={handleSaveEmployee}
        initialEmployee={editingEmployee}
        prefillGradeStage={prefillGradeStage}
        defaultAlertMonths={deliveryPrefs.advanceAlertMonths}
      />

      <PayslipModal
        isOpen={isPayslipModalOpen}
        onClose={() => setIsPayslipModalOpen(false)}
        breakdown={activePayslip}
        monthLabel={monthLabel}
        selectedMonth={selectedMonth}
      />

      <GoogleSheetsExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        user={user}
        token={token}
        onLogin={handleLogin}
        isLoggingIn={isLoggingIn}
        authNotice={authNotice}
        breakdowns={breakdowns}
        summary={summary}
        monthLabel={monthLabel}
      />

      <DeliverySettingsModal
        isOpen={isDeliveryModalOpen}
        initialTab={deliveryModalInitialTab}
        initialOpenConfirmSend={deliveryModalConfirmSend}
        onClose={() => setIsDeliveryModalOpen(false)}
        user={user}
        token={token}
        onLogin={handleLogin}
        isLoggingIn={isLoggingIn}
        authNotice={authNotice}
        preferences={deliveryPrefs}
        onUpdatePreferences={handleUpdateDeliveryPrefs}
        breakdowns={breakdowns}
        summary={summary}
        monthLabel={monthLabel}
        selectedMonth={selectedMonth}
        onTriggerAutoDispatchNow={runAutoDispatchCycle}
        isAutoDispatching={isAutoDispatching}
        onEditEmployee={(emp) => {
          setIsDeliveryModalOpen(false);
          handleEditEmployee(emp);
        }}
      />

      <AppSettingsModal
        isOpen={isAppSettingsOpen}
        onClose={() => setIsAppSettingsOpen(false)}
        defaultAlertMonths={deliveryPrefs.advanceAlertMonths}
        onChangeDefaultAlertMonths={(months) =>
          handleUpdateDeliveryPrefs({
            ...deliveryPrefs,
            advanceAlertMonths: months,
          })
        }
        employees={employees}
        onChangeEmployeeAlertMonths={handleUpdateEmployeeAlertMonths}
        onResetAllEmployeeAlertMonths={handleResetAllEmployeeAlertMonths}
      />

      <DeleteConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        employeeName={deleteTarget?.name || ''}
      />

      {isResetConfirmOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsResetConfirmOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/75 backdrop-blur-xs no-print"
        >
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 w-full max-w-md p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  إعادة تعيين النماذج الافتراضية
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  هل تود إعادة تعيين قائمة الموظفين إلى النماذج الافتراضية وفق سلم الرواتب العراقي المعتمد؟
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmResetDefaults}
                className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
              >
                تأكيد التحديث
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
