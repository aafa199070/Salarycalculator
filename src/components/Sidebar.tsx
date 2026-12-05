import React from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  TableProperties,
  Send,
  SlidersHorizontal,
  RotateCcw,
  FileSpreadsheet,
  X,
  Bell,
  BellRing,
  BellOff,
  Calendar,
  LogOut,
  CheckCircle2,
} from 'lucide-react';
import { BrowserNotificationPermission } from '../utils/notifications';

export type AppSection = 'overview' | 'progression' | 'scale' | 'reports';

interface SidebarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  totalEmployees: number;
  careerAlertCount: number;
  autoAdvancedCount: number;
  onOpenAppSettings: () => void;
  onResetDefaults: () => void;
  notificationPermission: BrowserNotificationPermission;
  notificationsEnabled: boolean;
  onToggleNotifications: () => void;
  customAlertEmployeeCount: number;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  isGoogleConnected: boolean;
  userDisplayName?: string | null;
  isLoggingIn: boolean;
  onLogin: () => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeSection,
  onSelectSection,
  isMobileOpen,
  onCloseMobile,
  totalEmployees,
  careerAlertCount,
  autoAdvancedCount,
  onOpenAppSettings,
  onResetDefaults,
  notificationPermission,
  notificationsEnabled,
  onToggleNotifications,
  customAlertEmployeeCount,
  selectedMonth,
  onSelectMonth,
  isGoogleConnected,
  userDisplayName,
  isLoggingIn,
  onLogin,
  onLogout,
}) => {
  const isNotifActive = notificationPermission === 'granted' && notificationsEnabled;
  const isNotifBlocked =
    notificationPermission === 'denied' || notificationPermission === 'unsupported';

  const navItems: Array<{
    id: AppSection;
    label: string;
    description: string;
    icon: React.ReactNode;
    counter?: string;
    counterTone?: 'neutral' | 'alert' | 'success';
  }> = [
    {
      id: 'overview',
      label: 'لوحة الرواتب والكشف',
      description: 'الملخص المالي وجدول الموظفين',
      icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
      counter: `${totalEmployees}`,
      counterTone: 'neutral',
    },
    {
      id: 'progression',
      label: 'العلاوات والترفيع',
      description: 'المواعيد والتحديثات التلقائية',
      icon: <TrendingUp className="w-4 h-4 shrink-0" />,
      counter:
        careerAlertCount > 0
          ? `${careerAlertCount} تنبيه`
          : autoAdvancedCount > 0
          ? `${autoAdvancedCount} محدّث`
          : undefined,
      counterTone: careerAlertCount > 0 ? 'alert' : 'success',
    },
    {
      id: 'scale',
      label: 'سلم الرواتب المعتمد',
      description: 'جدول الدرجات والمحاكاة التفاعلية',
      icon: <TableProperties className="w-4 h-4 shrink-0" />,
    },
    {
      id: 'reports',
      label: 'التقارير والإرسال الآلي',
      description: 'Google Sheets، PDF، والواتساب',
      icon: <Send className="w-4 h-4 shrink-0" />,
    },
  ];

  const handleNavClick = (section: AppSection) => {
    onSelectSection(section);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 select-none">
      {/* Brand Header inside Sidebar */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
              نظام الرواتب العراقي
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              قانون 22 لسنة 2008 · IQD
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          aria-label="إغلاق القائمة الجانبية"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Primary Workspace Navigation */}
      <nav aria-label="التنقل الرئيسي" className="flex-1 p-3 space-y-1 overflow-y-auto">
        <div className="px-2.5 pb-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500">
          أقسام النظام
        </div>
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full text-right px-3 py-2.5 rounded-xl flex items-start gap-2.5 transition-colors duration-150 cursor-pointer ${
                isActive
                  ? 'bg-emerald-50 dark:bg-emerald-950/55 text-emerald-900 dark:text-emerald-200 border border-emerald-200/80 dark:border-emerald-800/70'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 border border-transparent'
              }`}
            >
              <span
                className={`mt-0.5 ${
                  isActive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-400 dark:text-slate-500'
                }`}
              >
                {item.icon}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold truncate whitespace-nowrap">{item.label}</span>
                  {item.counter && (
                    <span
                      className={`text-[10px] font-bold tabular-nums shrink-0 ${
                        item.counterTone === 'alert'
                          ? 'text-red-700 dark:text-red-400'
                          : item.counterTone === 'success'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {item.counter}
                    </span>
                  )}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {item.description}
                </div>
              </div>
            </button>
          );
        })}

        {/* Quick System Tools */}
        <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 space-y-1">
          <div className="px-2.5 pb-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500">
            الإعدادات والتنبيهات
          </div>

          <button
            type="button"
            onClick={() => {
              onOpenAppSettings();
              onCloseMobile();
            }}
            className="w-full text-right px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              <SlidersHorizontal className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span className="truncate whitespace-nowrap">إعدادات مدة التنبيه</span>
            </span>
            {customAlertEmployeeCount > 0 && (
              <span className="text-[10px] font-bold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                {customAlertEmployeeCount} مخصص
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleNotifications}
            aria-pressed={notificationPermission === 'granted' ? notificationsEnabled : undefined}
            className="w-full text-right px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 flex items-center justify-between gap-2 transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2 min-w-0">
              {isNotifBlocked ? (
                <BellOff className="w-4 h-4 text-red-500 shrink-0" />
              ) : isNotifActive ? (
                <BellRing className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
              <span className="truncate whitespace-nowrap">إشعارات المتصفح</span>
            </span>
            <span
              className={`text-[10px] font-bold shrink-0 ${
                isNotifBlocked
                  ? 'text-red-600 dark:text-red-400'
                  : isNotifActive
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {isNotifBlocked ? 'محظورة' : isNotifActive ? 'مفعلة' : 'متوقفة'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onResetDefaults();
              onCloseMobile();
            }}
            className="w-full text-right px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-emerald-800 dark:hover:text-emerald-300 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
            <span className="truncate whitespace-nowrap">استعادة البيانات النموذجية</span>
          </button>
        </div>

        {/* Mobile-Only Month Picker & Google Account Control */}
        <div className="lg:hidden pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 px-1">
          <div className="px-1.5 text-[11px] font-bold text-slate-400 dark:text-slate-500">
            الشهر والحساب
          </div>
          <div className="flex items-center justify-between gap-2 bg-slate-100 dark:bg-slate-800 rounded-lg px-2.5 py-2 border border-slate-200 dark:border-slate-700 text-xs">
            <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
              <Calendar className="w-3.5 h-3.5 text-slate-500 shrink-0" />
              <span>الشهر:</span>
            </span>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onSelectMonth(e.target.value)}
              className="bg-transparent font-semibold text-slate-900 dark:text-slate-100 text-xs focus:outline-hidden"
              aria-label="اختيار شهر كشف الراتب"
            />
          </div>

          {isGoogleConnected ? (
            <div className="flex items-center justify-between gap-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 rounded-lg px-2.5 py-2 text-xs">
              <span className="flex items-center gap-1.5 text-emerald-900 dark:text-emerald-200 font-semibold truncate">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="truncate">{userDisplayName || 'حساب Google متصل'}</span>
              </span>
              <button
                type="button"
                onClick={onLogout}
                className="text-red-600 dark:text-red-400 p-1 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md cursor-pointer"
                aria-label="تسجيل الخروج"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onLogin}
              disabled={isLoggingIn}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <span>{isLoggingIn ? 'جاري الاتصال...' : 'ربط حساب Google'}</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 no-print">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex no-print"
          role="dialog"
          aria-modal="true"
          aria-label="القائمة الجانبية"
        >
          <div
            className="fixed inset-0 bg-slate-900/50 dark:bg-slate-950/75 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};
