import React from 'react';
import { User } from 'firebase/auth';
import {
  Plus,
  Calendar,
  LogOut,
  CheckCircle2,
  Moon,
  Sun,
  Menu,
} from 'lucide-react';
import { AppSection } from './Sidebar';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderProps {
  activeSection: AppSection;
  onOpenMobileMenu: () => void;
  user: User | null;
  token: string | null;
  onLogin: () => void;
  onLogout: () => void;
  isLoggingIn: boolean;
  onOpenAddModal: () => void;
  selectedMonth: string;
  onSelectMonth: (month: string) => void;
  monthLabel: string;
  totalEmployees: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const SECTION_META: Record<AppSection, { title: string; subtitle: string }> = {
  overview: {
    title: 'لوحة الرواتب والكشف الشهري',
    subtitle: 'كشف رواتب الموظفين والحسابات المالية',
  },
  progression: {
    title: 'متابعة العلاوات والترفيع',
    subtitle: 'المواعيد القانونية والتحديث التلقائي للدرجة والمرحلة',
  },
  scale: {
    title: 'سلم الرواتب المعتمد',
    subtitle: 'جدول الدرجات (1 - 10) والمراحل (1 - 11) والمحاكاة',
  },
  reports: {
    title: 'التقارير والتصدير والإرسال الآلي',
    subtitle: 'Google Sheets، ملفات PDF الشهرية، والواتساب',
  },
};

export const Header: React.FC<HeaderProps> = ({
  activeSection,
  onOpenMobileMenu,
  user,
  token,
  onLogin,
  onLogout,
  isLoggingIn,
  onOpenAddModal,
  selectedMonth,
  onSelectMonth,
  monthLabel,
  totalEmployees,
  theme,
  onToggleTheme,
}) => {
  const isDark = theme === 'dark';
  const meta = SECTION_META[activeSection];

  return (
    <header className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs border-b border-slate-200 dark:border-slate-800 sticky top-0 z-30 no-print transition-colors duration-150">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Zone 1: Context Breadcrumb & Mobile Menu Trigger */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            aria-label="فتح القائمة الجانبية"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="min-w-0">
            <h1 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100 truncate">
              {meta.title}
            </h1>
            <p className="hidden sm:flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
              <span>{meta.subtitle}</span>
              <span aria-hidden="true">·</span>
              <span>{monthLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{totalEmployees} موظف</span>
            </p>
          </div>
        </div>

        {/* Zone 2: Focused Utility Controls + Primary CTA */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Month Selector */}
          <div className="hidden md:flex items-center bg-slate-100 dark:bg-slate-800 rounded-lg px-2 py-1.5 border border-slate-200 dark:border-slate-700 text-xs whitespace-nowrap shrink-0">
            <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 ml-1.5 shrink-0" />
            <label htmlFor="month-selector" className="text-slate-600 dark:text-slate-300 font-medium ml-1">
              الشهر:
            </label>
            <input
              id="month-selector"
              type="month"
              value={selectedMonth}
              onChange={(e) => onSelectMonth(e.target.value)}
              className="bg-transparent font-semibold text-slate-800 dark:text-slate-100 text-xs focus:outline-hidden cursor-pointer"
              aria-label="اختيار شهر كشف الراتب"
            />
          </div>

          {/* PWA / Android APK Install Trigger */}
          <PWAInstallButton />

          {/* Theme Toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-pressed={isDark}
            aria-label={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            title={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isDark ? (
              <Sun className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600 shrink-0" />
            )}
            <span className="hidden xl:inline">{isDark ? 'الوضع الفاتح' : 'الوضع الداكن'}</span>
          </button>

          {/* Google Account Status */}
          {user && token ? (
            <div className="hidden sm:flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 rounded-lg py-1 px-2.5 whitespace-nowrap shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 max-w-[110px] truncate" title={user.email || ''}>
                {user.displayName || user.email}
              </span>
              <button
                type="button"
                onClick={onLogout}
                title="تسجيل الخروج"
                className="p-1 text-emerald-800 dark:text-emerald-300 hover:text-red-600 dark:hover:text-red-400 rounded-md transition-colors cursor-pointer"
                aria-label="تسجيل الخروج من حساب Google"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onLogin}
              disabled={isLoggingIn}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
              aria-label="تسجيل الدخول باستخدام Google للمزامنة وإرسال التقارير"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48">
                <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
              </svg>
              <span>{isLoggingIn ? 'جاري الاتصال...' : 'ربط Google'}</span>
            </button>
          )}

          {/* Primary Action CTA */}
          <button
            type="button"
            onClick={onOpenAddModal}
            className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            aria-label="إضافة موظف جديد إلى كشف الراتب"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>إضافة موظف</span>
          </button>
        </div>
      </div>
    </header>
  );
};
