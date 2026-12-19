import { useNutritionAccess } from '@/lib/centerNutrition';
import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '@/context/AuthContext';
import {
  Activity,
  LayoutDashboard,
  CalendarPlus,
  CalendarDays,
  Users,
  UserPlus,
  Stethoscope,
  ShieldCheck,
  Bell,
  Wallet,
  LogOut,
  Menu,
  X,
  Sparkles,
  Clock,
  Building2,
  Dumbbell,
  Search,
  Moon,
  Sun,
} from 'lucide-react';
import InstallAppButton from '@/components/common/InstallAppButton';
import ShafyAiAssistant from '@/components/common/ShafyAiAssistant';
import SidebarNav from './SidebarNav';

// New booking and new patient live in the header buttons.
const MENU_GROUPS = [
  {
    title: '',
    items: [
      { label: 'الرئيسية', path: '/', icon: LayoutDashboard },
      { label: 'المواعيد والجلسات', path: '/appointments', icon: CalendarDays },
      { label: 'المرضى والباقات', path: '/patients', icon: Users },
      { label: 'الخزينة', path: '/treasury', icon: Wallet },
      { label: 'التنبيهات', path: '/notifications', icon: Bell },
    ],
  },
  {
    title: 'المركز',
    items: [
      { label: 'التقرير اليومي والجودة', path: '/daily-setup', icon: ShieldCheck },
      { label: 'الأخصائيون والغرف', path: '/doctors', icon: Stethoscope },
    ],
  },
  {
    title: 'العلاج',
    collapsible: true,
    items: [
      { label: 'التمارين المنزلية', path: '/exercises', icon: Dumbbell },
      { label: 'التغذية والوزن', path: '/nutrition', icon: Activity },
    ],
  },
];

export default function ReceptionLayout({ children, title }) {
  const router = useRouter();
  const nutritionEnabled = useNutritionAccess() === 'enabled';
  const { user, profile, centerName, centerLogo, logout } = useAuth();
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = window.localStorage.getItem('shafy_reception_theme') === 'dark';
    if (saved) Promise.resolve().then(() => setDarkMode(true));
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
    try {
      window.localStorage.setItem('shafy_reception_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleRouteChange = () => setMobileOpen(false);
    router.events.on('routeChangeComplete', handleRouteChange);
    return () => {
      router.events.off('routeChangeComplete', handleRouteChange);
    };
  }, [router.events]);

  const currentCenterName = centerName || 'مركز شافي للعلاج الطبيعي والتأهيل';
  const pageTabTitle = title
    ? `${title} | ${currentCenterName} • شافي مساعد الاستقبال (Reception)`
    : `${currentCenterName} | شافي مساعد استقبال المركز (Shafy Assistant)`;

  const visibleGroups = MENU_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.path !== '/nutrition' || nutritionEnabled),
  }));

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#f8fafc' }}>
      <Head>
        <title>{pageTabTitle}</title>
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
        <link rel="icon" type="image/png" href="/shafy-reception-icon.png" />
        <link rel="shortcut icon" type="image/png" href="/favicon.png" />
        <link rel="apple-touch-icon" href="/shafy-reception-icon.png" />
      </Head>

      {/* Mobile Backdrop */}
      <div
        className={`mobile-backdrop ${mobileOpen ? 'show' : ''}`}
        onClick={() => setMobileOpen(false)}
      />

      {/* Right Sidebar */}
      <aside className={`reception-sidebar ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="side-brand">
          <div className="side-brand-main">
            <span className="side-logo">
              <img src={centerLogo || '/shafy-reception-icon.png'} alt="" />
            </span>
            <div style={{ minWidth: 0 }}>
              <h2 className="side-title">{currentCenterName}</h2>
              <span className="side-subtitle">استقبال المركز</span>
            </div>
          </div>
          <button type="button" className="mobile-menu-close-btn" onClick={() => setMobileOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <SidebarNav groups={visibleGroups} pathname={router.pathname} onNavigate={() => setMobileOpen(false)} />

        <InstallAppButton />

        <div className="side-footer">
          <div className="side-avatar">{(profile?.name_ar || profile?.name || 'م')[0]}</div>
          <div className="side-user">
            <div className="side-user-name">{profile?.name_ar || profile?.name || 'مساعد الاستقبال'}</div>
            <span className="side-subtitle">{profile?.assignedDesk || 'مكتب الاستقبال'}</span>
          </div>
          <button type="button" className="side-logout" onClick={logout} title="تسجيل الخروج" aria-label="تسجيل الخروج">
            <LogOut size={17} />
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-content-wrapper">
        {/* Top Header */}
        <header className="app-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 className="rx-title">
                {title || 'بوابة استقبال المركز (Shafy Reception Assistant)'}
              </h1>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              title={darkMode ? 'التبديل للوضع النهاري' : 'التبديل للوضع الليلي'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                borderRadius: '11px',
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                color: darkMode ? '#f59e0b' : '#475569',
                cursor: 'pointer',
              }}
            >
              {darkMode ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <button type="button" className="header-icon-btn" onClick={() => window.dispatchEvent(new CustomEvent('shafy:open-command-palette'))} title="بحث سريع (Ctrl+K)" aria-label="بحث سريع">
              <Search size={17} />
            </button>
            <Link href="/patients/new" className="btn btn-outline rx-action" aria-label="مريض جديد">
              <UserPlus size={16} />
              <span>مريض جديد</span>
            </Link>
            <Link href="/appointments/new" className="btn btn-primary rx-action" aria-label="حجز جديد">
              <CalendarPlus size={16} />
              <span>حجز جديد</span>
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className="app-main">{children}</main>
      </div>

      <ShafyAiAssistant />
    </div>
  );
}
