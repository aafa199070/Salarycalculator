import React from 'react';
import { User } from 'firebase/auth';
import {
  FileSpreadsheet,
  Plus,
  Printer,
  Download,
  Calendar,
  LogOut,
  CheckCircle2,
  TableProperties,
  RotateCcw,
  Moon,
  Sun,
  Bell,
  BellRing,
  BellOff,
  Mail,
  SlidersHorizontal,
} from 'lucide-react';
import { BrowserNotificationPermission } from '../utils/notifications';

interface HeaderProps {
  user: User | null;
  token: string | null;
  onLogin: () => void;
  onLogout: () => void;
  isLoggingIn: boolean;
  onOpenAddModal: () => void;
  onOpenExportModal: () => void;
  onOpenScaleGuide: () => void;
  onExportCSV: () => void;
  onPrintAll: () => void;
  onResetDefaults: () => void;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  totalEmployees: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  notificationPermission: BrowserNotificationPermission;
  notificationsEnabled: boolean;
  careerAlertCount: number;
  onToggleNotifications: () => void;
  onOpenDeliveryModal: () => void;
  isDeliveryConfigured: boolean;
  onOpenAppSettings: () => void;
  defaultAlertMonths: number;
  customAlertEmployeeCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  token,
  onLogin,
  onLogout,
  isLoggingIn,
  onOpenAddModal,
  onOpenExportModal,
  onOpenScaleGuide,
  onExportCSV,
  onPrintAll,
  onResetDefaults,
  selectedMonth,
  onSelectMonth,
  totalEmployees,
  theme,
  onToggleTheme,
  notificationPermission,
  notificationsEnabled,
  careerAlertCount,
  onToggleNotifications,
  onOpenDeliveryModal,
  isDeliveryConfigured,
  onOpenAppSettings,
  defaultAlertMonths,
  customAlertEmployeeCount,
}) => {
  const isDark = theme === 'dark';
  const isNotifActive = notificationPermission === 'granted' && notificationsEnabled;
  const isNotifBlocked =
    notificationPermission === 'denied' || notificationPermission === 'unsupported';

  return (
    <header className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 shadow-xs no-print transition-colors duration-150">
      {/* Top Banner with Iraq identity and system title */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between py-3 gap-3">
          {/* Logo & Title */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-800 flex items-center justify-center text-white shadow-md shadow-emerald-700/20 ring-2 ring-emerald-500/20 shrink-0">
              <FileSpreadsheet className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                  نظام كشف الرواتب العراقي
                </h1>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse"></span>
                  بالدينار العراقي (IQD)
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                حساب الرواتب وفق قانون الخدمة والتقاعد العراقي مع المزامنة المباشرة مع Google Sheets
              </p>
            </div>
          </div>

          {/* Month Selector, Notifications, Dark Mode Toggle & Google Auth */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {/* Browser Notifications Toggle */}
            <button
              type="button"
              onClick={onToggleNotifications}
              aria-pressed={notificationPermission === 'granted' ? notificationsEnabled : undefined}
              aria-label={
                notificationPermission === 'unsupported'
                  ? 'إشعارات المتصفح غير مدعومة'
                  : notificationPermission === 'denied'
                  ? 'إشعارات المتصفح محظورة من إعدادات المتصفح'
                  : isNotifActive
                  ? 'إيقاف إشعارات الاستحقاق التلقائية'
                  : 'تفعيل إشعارات المتصفح للاستحقاقات القريبة'
              }
              title={
                notificationPermission === 'unsupported'
                  ? 'المتصفح لا يدعم إشعارات سطح المكتب'
                  : notificationPermission === 'denied'
                  ? 'تم حظر الإشعارات — يرجى السماح بها من إعدادات الموقع في المتصفح'
                  : isNotifActive
                  ? 'إشعارات المتصفح مفعلة عند فتح التطبيق (اضغط للإيقاف المؤقت)'
                  : 'تفعيل إشعارات المتصفح التلقائية للعلاوات والترفيعات القريبة'
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isNotifBlocked
                  ? 'border-red-200 dark:border-red-900/70 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60'
                  : isNotifActive
                  ? 'border-emerald-200 dark:border-emerald-800/80 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-950/80'
                  : 'border-amber-200 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-950/70'
              }`}
            >
              {isNotifBlocked ? (
                <>
                  <BellOff className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                  <span>
                    {notificationPermission === 'unsupported' ? 'غير مدعومة' : 'الإشعارات محظورة'}
                  </span>
                </>
              ) : isNotifActive ? (
                <>
                  <BellRing className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    الإشعارات مفعلة{careerAlertCount > 0 ? ` · ${careerAlertCount}` : ''}
                  </span>
                </>
              ) : (
                <>
                  <Bell className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>
                    {notificationPermission === 'granted' ? 'الإشعارات متوقفة' : 'تفعيل الإشعارات'}
                  </span>
                </>
              )}
            </button>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-pressed={isDark}
              aria-label={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              title={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {isDark ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>الوضع الفاتح</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-600" />
                  <span>الوضع الداكن</span>
                </>
              )}
            </button>

            {/* Month Picker */}
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg p-1 border border-slate-200 dark:border-slate-700 text-xs">
              <Calendar className="w-4 h-4 text-slate-500 dark:text-slate-400 mx-1.5" />
              <label htmlFor="month-selector" className="text-slate-600 dark:text-slate-300 font-medium ml-1">
                الشهر:
              </label>
              <input
                id="month-selector"
                type="month"
                value={selectedMonth}
                onChange={(e) => onSelectMonth(e.target.value)}
                className="bg-transparent font-medium text-slate-800 dark:text-slate-100 text-xs focus:outline-hidden cursor-pointer px-1"
                aria-label="اختيار شهر كشف الراتب"
              />
            </div>

            {/* Google Sheets Connection / Auth Status */}
            {user && token ? (
              <div className="flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 rounded-lg py-1 px-2.5">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'المستخدم'}
                    className="w-6 h-6 rounded-full ring-1 ring-emerald-400"
                  />
                ) : (
                  <div className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center font-bold">
                    {user.displayName ? user.displayName[0] : 'U'}
                  </div>
                )}
                <div className="text-right">
                  <div className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>متصل بحساب Google</span>
                  </div>
                  <div className="text-[10px] text-emerald-700 dark:text-emerald-300 max-w-[130px] truncate" title={user.email || ''}>
                    {user.email}
                  </div>
                </div>
                <button
                  onClick={onLogout}
                  title="تسجيل الخروج"
                  className="p-1 text-emerald-800 dark:text-emerald-300 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-emerald-100/50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                  aria-label="تسجيل الخروج من حساب Google"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              /* Google Sign-in standard button styled according to brand guidelines */
              <button
                type="button"
                onClick={onLogin}
                disabled={isLoggingIn}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 hover:border-slate-400 dark:hover:border-slate-600 shadow-xs transition-all active:scale-95 disabled:opacity-60 cursor-pointer"
                aria-label="تسجيل الدخول باستخدام Google للمزامنة وإرسال التقارير"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48">
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                </svg>
                <span>{isLoggingIn ? 'جاري الاتصال...' : 'ربط Google'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between py-2.5 border-t border-slate-100 dark:border-slate-800 gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onOpenAddModal}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg shadow-sm hover:shadow-md transition-all active:scale-95 cursor-pointer"
              aria-label="إضافة موظف جديد إلى كشف الراتب"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة موظف</span>
            </button>

            <button
              onClick={onOpenExportModal}
              className="inline-flex items-center gap-1.5 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 border border-teal-300 dark:border-teal-800/70 text-xs font-semibold px-3 py-2 rounded-lg transition-colors cursor-pointer"
              aria-label="تصدير كشف الرواتب إلى Google Sheets"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>تصدير إلى Google Sheets</span>
            </button>

            <button
              type="button"
              onClick={onOpenDeliveryModal}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                isDeliveryConfigured
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800/70'
                  : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
              aria-label="إعدادات البريد الإلكتروني PDF والواتساب"
            >
              <Mail className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>البريد PDF والواتساب</span>
            </button>

            <button
              type="button"
              onClick={onOpenAppSettings}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                customAlertEmployeeCount > 0 || defaultAlertMonths !== 3
                  ? 'bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-200 border-amber-300 dark:border-amber-800/70'
                  : 'bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
              }`}
              aria-label="إعدادات التطبيق وتخصيص مدة التنبيه المسبق"
              title="تخصيص مدة التنبيه المسبق للاستحقاقات الوظيفية لكل موظف"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
              <span>إعدادات التطبيق</span>
              {customAlertEmployeeCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-sm bg-amber-600 text-white text-[10px] font-bold">
                  {customAlertEmployeeCount}
                </span>
              )}
            </button>

            <button
              onClick={onExportCSV}
              className="inline-flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-medium px-3 py-2 rounded-lg transition-colors cursor-pointer"
              aria-label="تحميل ملف كشف الرواتب بصيغة CSV أو Excel"
            >
              <Download className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>تصدير Excel / CSV</span>
            </button>

            <button
              onClick={onPrintAll}
              className="inline-flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-medium px-3 py-2 rounded-lg transition-colors cursor-pointer"
              aria-label="طباعة كشف الرواتب بالكامل"
            >
              <Printer className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>طباعة الكشف</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onOpenScaleGuide}
              className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
              aria-label="دليل سلم الرواتب والدرجات الوظيفية في العراق"
              title="عرض جدول درجات سلم الرواتب وقرار مجلس الوزراء 366 لسنة 2015"
            >
              <TableProperties className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>سلم الرواتب المعتمد</span>
            </button>

            <button
              onClick={onResetDefaults}
              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-emerald-800 dark:hover:text-emerald-300 bg-slate-100 dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-transparent hover:border-emerald-200 dark:hover:border-emerald-800/70 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
              aria-label="إعادة تعيين بيانات الموظفين وفق السلم الرسمي المحدث"
              title="إعادة تعيين الموظفين النموذجيين بالسلم الحكومي المعتمد"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">تحديث النموذج</span>
            </button>

            <span className="text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-md font-medium">
              إجمالي الكشف: <strong className="text-slate-900 dark:text-slate-100">{totalEmployees}</strong> موظف
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
