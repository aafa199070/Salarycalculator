/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { User } from 'firebase/auth';
import {
  AlertTriangle,
  X,
  RotateCcw,
  Bell,
  BellRing,
  BellOff,
  Calendar,
  Award,
  Mail,
  MessageCircle,
  Send,
  SlidersHorizontal,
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
  PayrollSummary,
} from './types/salary';
import {
  INITIAL_SAMPLE_EMPLOYEES,
  calculateEmployeeSalary,
  calculatePayrollSummary,
  formatIQD,
  formatArabicMonthsLabel,
} from './utils/salary';
import { exportToCSV } from './services/googleSheets';
import { initAuth, googleSignIn, logout } from './services/firebaseAuth';

// Components
import { Header } from './components/Header';
import { SummaryCards } from './components/SummaryCards';
import { EmployeeTable } from './components/EmployeeTable';
import { EmployeeModal } from './components/EmployeeModal';
import { PayslipModal } from './components/PayslipModal';
import { GoogleSheetsExportModal } from './components/GoogleSheetsExportModal';
import { IraqiSalaryScaleGuide } from './components/IraqiSalaryScaleGuide';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { DeliverySettingsModal } from './components/DeliverySettingsModal';
import { AppSettingsModal } from './components/AppSettingsModal';
import { DeliveryPreferences } from './types/delivery';
import {
  isMonthlyAutoSummaryDue,
  isValidEmailAddress,
  loadDeliveryPreferences,
  normalizeWhatsAppNumber,
  saveDeliveryPreferences,
} from './utils/deliveryAlerts';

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
      // Check v2 key first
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
      // If only old v1 exists, remove it so the new official scale takes precedence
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

  const [isPayslipModalOpen, setIsPayslipModalOpen] = useState(false);
  const [activePayslip, setActivePayslip] = useState<SalaryBreakdown | null>(null);

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isScaleGuideOpen, setIsScaleGuideOpen] = useState(false);
  const [isDeliveryModalOpen, setIsDeliveryModalOpen] = useState(false);
  const [isAppSettingsOpen, setIsAppSettingsOpen] = useState(false);
  const [deliveryModalInitialTab, setDeliveryModalInitialTab] = useState<'email' | 'whatsapp'>('email');
  const [deliveryModalConfirmSend, setDeliveryModalConfirmSend] = useState(false);

  const [deliveryPrefs, setDeliveryPrefs] = useState<DeliveryPreferences>(() =>
    loadDeliveryPreferences()
  );

  const handleUpdateDeliveryPrefs = useCallback((next: DeliveryPreferences) => {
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

  const careerAlertEmployees = useMemo(() => {
    return breakdowns.filter((b) => b.careerProgression.hasAnyRedAlert);
  }, [breakdowns]);

  const isMonthlyReportDue = useMemo(
    () => isMonthlyAutoSummaryDue(deliveryPrefs, selectedMonth),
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
    (tab: 'email' | 'whatsapp' = 'email', confirmSend = false) => {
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

  const scrollToAlertsBanner = useCallback(() => {
    const el = document.getElementById('career-alerts-banner');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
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
      onClick: scrollToAlertsBanner,
    });
    if (res.sent) {
      lastDispatchedAlertSignature = payload.signature;
    }
  }, [careerAlertEmployees, notificationPermission, notificationsEnabled, scrollToAlertsBanner]);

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
      onClick: scrollToAlertsBanner,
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
        message: 'تعذر عرض إشعار المتصفح في هذا المتصفح، ولكن التنبيهات ظاهرة أدناه في الكشف.',
      });
    }
  }, [careerAlertEmployees, scrollToAlertsBanner]);

  const handleToggleNotifications = useCallback(async () => {
    if (notificationPermission === 'granted') {
      const nextEnabled = !notificationsEnabled;
      setNotificationsEnabled(nextEnabled);
      saveNotificationEnabled(nextEnabled);
      if (nextEnabled) {
        if (careerAlertEmployees.length > 0) {
          const res = dispatchCareerAlertNotification(careerAlertEmployees, {
            onClick: scrollToAlertsBanner,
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
    scrollToAlertsBanner,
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

  // Handlers for employee CRUD
  const handleOpenAddModal = () => {
    setEditingEmployee(null);
    setIsEmployeeModalOpen(true);
  };

  const handleEditEmployee = (emp: EmployeeSalaryInput) => {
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
    window.print();
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-['Cairo',sans-serif] transition-colors duration-150">
      <div className="app-main-shell min-h-screen flex flex-col">
        {/* Header */}
      <Header
        user={user}
        token={token}
        onLogin={handleLogin}
        onLogout={handleLogout}
        isLoggingIn={isLoggingIn}
        onOpenAddModal={handleOpenAddModal}
        onOpenExportModal={() => setIsExportModalOpen(true)}
        onOpenScaleGuide={() => setIsScaleGuideOpen(true)}
        onExportCSV={handleExportCSV}
        onPrintAll={handlePrintAll}
        onResetDefaults={handleResetDefaults}
        selectedMonth={selectedMonth}
        onSelectMonth={setSelectedMonth}
        totalEmployees={employees.length}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        notificationPermission={notificationPermission}
        notificationsEnabled={notificationsEnabled}
        careerAlertCount={careerAlertEmployees.length}
        onToggleNotifications={handleToggleNotifications}
        onOpenDeliveryModal={() => openDeliveryModal('email', false)}
        isDeliveryConfigured={isDeliveryConfigured}
        onOpenAppSettings={() => setIsAppSettingsOpen(true)}
        defaultAlertMonths={deliveryPrefs.advanceAlertMonths}
        customAlertEmployeeCount={customAlertEmployeeCount}
      />

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5">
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

        {/* 1. Summary Cards */}
        <SummaryCards summary={summary} />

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

        {/* Automatic Monthly PDF & Advance Career Alerts Due Banner */}
        {isMonthlyReportDue && (
          <div className="no-print rounded-xl border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50/90 dark:bg-emerald-950/35 p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>تأكيد إرسال التقرير PDF</span>
              </button>
              {deliveryPrefs.whatsappEnabled &&
                normalizeWhatsAppNumber(deliveryPrefs.whatsappNumber) && (
                  <button
                    type="button"
                    onClick={() => openDeliveryModal('whatsapp', false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-green-600 hover:bg-green-700 text-white shadow-xs transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>فتح واتساب</span>
                  </button>
                )}
            </div>
          </div>
        )}

        {/* Red Pre-Alert Banner for Upcoming Increments & Promotions */}
        {careerAlertEmployees.length > 0 && (
          <div
            id="career-alerts-banner"
            className="no-print rounded-xl border border-red-300 dark:border-red-800/70 bg-red-50/90 dark:bg-red-950/35 p-3.5 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 text-red-900 dark:text-red-200">
                <div className="w-7 h-7 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0">
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-xs font-extrabold text-red-950 dark:text-red-200">
                    تنبيه مسبق: استحقاق علاوات وترفيعات قادمة ({careerAlertEmployees.length} موظف)
                  </h3>
                  <p className="text-[11px] text-red-700 dark:text-red-300">
                    تنبيه تلقائي للموظفين المتبقي على علاوتهم أو ترفيعهم{' '}
                    {formatArabicMonthsLabel(deliveryPrefs.advanceAlertMonths)} فأقل
                    {customAlertEmployeeCount > 0 ? ' (أو حسب المدة المخصصة لكل موظف)' : ''} بعد احتساب قِدَم كتب الشكر
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsAppSettingsOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-red-200 dark:border-red-800/70 hover:bg-red-100/70 dark:hover:bg-red-950/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>تخصيص مدة التنبيه</span>
                </button>

                <button
                  type="button"
                  onClick={() => openDeliveryModal('email', false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border border-red-200 dark:border-red-800/70 hover:bg-red-100/70 dark:hover:bg-red-950/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Mail className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>إرسال بالبريد / واتساب</span>
                </button>

                {notificationPermission === 'granted' && notificationsEnabled ? (
                  <button
                    type="button"
                    onClick={handleSendNotificationNow}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-red-800 dark:text-red-200 border border-red-200 dark:border-red-800/70 hover:bg-red-100/70 dark:hover:bg-red-950/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <BellRing className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>إرسال إشعار متصفح الآن</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSendNotificationNow}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-red-600 hover:bg-red-700 text-white shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>
                      {notificationPermission === 'denied'
                        ? 'إشعارات المتصفح محظورة'
                        : 'تفعيل إشعارات المتصفح عند فتح التطبيق'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
              {careerAlertEmployees.map((b) => {
                const { nextIncrement, nextPromotion, totalThanksCreditMonths } = b.careerProgression;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => handleEditEmployee(b.employee)}
                    className="text-right bg-white dark:bg-slate-900 hover:bg-red-50/60 dark:hover:bg-red-950/50 border border-red-200 dark:border-red-800/60 rounded-lg p-2.5 transition-colors cursor-pointer flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                        {b.employee.name}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        {b.careerProgression.addedService.hasAddedService && (
                          <span className="text-[10px] font-bold text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/70 border border-teal-200 dark:border-teal-800/70 px-1.5 py-0.5 rounded-sm">
                            خدمة: {b.careerProgression.addedService.formattedDuration}
                          </span>
                        )}
                        {b.careerProgression.isCustomAlertThreshold &&
                          b.careerProgression.alertThresholdMonths && (
                            <span className="text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/70 border border-amber-200 dark:border-amber-800/70 px-1.5 py-0.5 rounded-sm">
                              تنبيه: {formatArabicMonthsLabel(b.careerProgression.alertThresholdMonths)}
                            </span>
                          )}
                        {totalThanksCreditMonths > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-800/70 px-1.5 py-0.5 rounded-sm">
                            <Award className="w-3 h-3" />
                            قدم {totalThanksCreditMonths} شهر
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="space-y-0.5 text-[11px]">
                      {nextIncrement.isAlert && (
                        <div className="flex items-center justify-between text-red-700 dark:text-red-400 font-bold">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 shrink-0" />
                            <span>العلاوة ({nextIncrement.dueDate}):</span>
                          </span>
                          <span>{nextIncrement.statusLabel}</span>
                        </div>
                      )}
                      {nextPromotion.isAlert && (
                        <div className="flex items-center justify-between text-red-800 dark:text-red-300 font-bold">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 shrink-0" />
                            <span>الترفيع ({nextPromotion.dueDate}):</span>
                          </span>
                          <span>{nextPromotion.statusLabel}</span>
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 2. Employee Table */}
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
      </main>

      {/* Footer */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 py-4 text-center text-xs text-slate-500 dark:text-slate-400 no-print mt-auto transition-colors duration-150">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <p>
            نظام حساب الرواتب بالدينار العراقي © {new Date().getFullYear()} - متوافق مع قانون رواتب موظفي الدولة رقم 22 لسنة 2008 وتعديلاته
          </p>
          <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300">
            <span>مزامنة مباشرة مع Google Sheets</span>
            <span>•</span>
            <span>تفقيط العملة بالدينار العراقي</span>
          </div>
        </div>
      </footer>
      </div>

      {/* Modals */}
      <EmployeeModal
        isOpen={isEmployeeModalOpen}
        onClose={() => setIsEmployeeModalOpen(false)}
        onSave={handleSaveEmployee}
        initialEmployee={editingEmployee}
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

      <IraqiSalaryScaleGuide
        isOpen={isScaleGuideOpen}
        onClose={() => setIsScaleGuideOpen(false)}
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
