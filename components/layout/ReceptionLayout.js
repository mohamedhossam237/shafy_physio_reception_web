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
  ChevronLeft,
  Sparkles,
  Clock,
  Building2,
  Dumbbell,
  Search,
  Moon,
  Sun,
} from 'lucide-react';

const MENU_ITEMS = [
  { label: 'الرئيسية وطابور الاستقبال', path: '/', icon: LayoutDashboard },
  { label: 'حجز موعد / جلسة جديدة', path: '/appointments/new', icon: CalendarPlus },
  { label: 'جدول المواعيد والجلسات', path: '/appointments', icon: CalendarDays },
  { label: 'سجل المرضى والباقات', path: '/patients', icon: Users },
  { label: 'تسجيل مريض جديد', path: '/patients/new', icon: UserPlus },
  { label: 'مكتبة التمارين والتأهيل المنزلي', path: '/exercises', icon: Dumbbell },
  { label: 'التغذية وإدارة الوزن', path: '/nutrition', icon: Activity },
  { label: 'ضبط جودة الفريق والتقرير اليومي', path: '/daily-setup', icon: ShieldCheck },
  { label: 'الأخصائيون والغرف والأجهزة', path: '/doctors', icon: Stethoscope },
  { label: 'الخزينة والمالية (صادر ووارد)', path: '/treasury', icon: Wallet },
  { label: 'الحجوزات المعلقة والتنبيهات', path: '/notifications', icon: Bell },
];

export default function ReceptionLayout({ children, title, subtitle }) {
  const router = useRouter();
  const nutritionEnabled = useNutritionAccess() === 'enabled';
  const { user, profile, centerName, centerLogo, centerDoctors, logout } = useAuth();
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

  const isActive = (path) => {
    if (path === '/') return router.pathname === '/';
    if (path === '/appointments' && router.pathname === '/appointments/new') return false;
    if (path === '/patients' && router.pathname === '/patients/new') return false;
    return router.pathname.startsWith(path);
  };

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
        {/* Brand Header */}
        <div
          style={{
            padding: '22px 20px',
            borderBottom: '1px solid #f1f5f9',
            background: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 55%, #7c3aed 100%)',
            color: '#ffffff',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: '#ffffff',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 6px 16px rgba(0,0,0,0.18)',
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                <img
                  src={centerLogo || '/shafy-reception-icon.png'}
                  alt="Shafy Reception Logo"
                  style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                />
              </div>
              <div>
                <div style={{ fontSize: '0.7rem', color: '#ddd6fe', fontWeight: 800 }}>
                  SHAFY RECEPTION ASSISTANT
                </div>
                <div style={{ fontSize: '0.96rem', fontWeight: 900, lineHeight: 1.3 }}>
                  {currentCenterName}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="mobile-menu-close-btn"
              onClick={() => setMobileOpen(false)}
              style={{ color: '#ffffff' }}
            >
              <X size={20} />
            </button>
          </div>

          {/* Receptionist Info Badge */}
          <div
            style={{
              marginTop: '14px',
              padding: '10px 12px',
              borderRadius: '12px',
              background: 'rgba(255,255,255,0.12)',
              border: '1px solid rgba(255,255,255,0.2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.76rem',
            }}
          >
            <div>
              <div style={{ fontWeight: 900, color: '#ffffff' }}>
                {profile?.name_ar || profile?.name || 'مساعد الاستقبال'}
              </div>
              <div style={{ color: '#e9d5ff', fontSize: '0.7rem', fontWeight: 700 }}>
                {profile?.assignedDesk || 'مكتب الاستقبال الرئيسي'}
              </div>
            </div>
            <span
              style={{
                background: 'rgba(16, 185, 129, 0.25)',
                color: '#a7f3d0',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                padding: '3px 8px',
                borderRadius: '999px',
                fontWeight: 800,
                fontSize: '0.68rem',
              }}
            >
              ● متصل
            </span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav style={{ flex: 1, padding: '16px 12px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#94a3b8', padding: '4px 12px 6px' }}>
            مهام الاستقبال والحجوزات
          </div>

          {MENU_ITEMS.filter(item => item.path !== '/nutrition' || nutritionEnabled).map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '11px 14px',
                  borderRadius: '13px',
                  textDecoration: 'none',
                  fontWeight: active ? 900 : 700,
                  fontSize: '0.88rem',
                  color: active ? '#5b21b6' : '#475569',
                  background: active ? 'linear-gradient(90deg, #f5f3ff 0%, #ede9fe 100%)' : 'transparent',
                  border: active ? '1px solid #ddd6fe' : '1px solid transparent',
                  transition: 'all 0.2s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '11px' }}>
                  <Icon size={19} color={active ? '#7c3aed' : '#64748b'} />
                  <span>{item.label}</span>
                </div>
                {active && <ChevronLeft size={16} color="#7c3aed" />}
              </Link>
            );
          })}
        </nav>

        {/* Footer Info & Logout */}
        <div style={{ padding: '14px 16px', borderTop: '1px solid #f1f5f9', background: '#f8fafc' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontSize: '0.75rem',
              color: '#64748b',
              fontWeight: 700,
              marginBottom: '10px',
            }}
          >
            <span>أخصائيو المركز المرتبطون:</span>
            <span style={{ color: '#6d28d9', fontWeight: 900 }}>{centerDoctors.length} أخصائي</span>
          </div>

          <button
            type="button"
            onClick={logout}
            style={{
              width: '100%',
              padding: '10px 14px',
              borderRadius: '12px',
              border: '1px solid #fecaca',
              background: '#fef2f2',
              color: '#dc2626',
              fontWeight: 800,
              fontSize: '0.84rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              fontFamily: 'inherit',
            }}
          >
            <LogOut size={16} />
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-content-wrapper">
        {/* Top Header */}
        <header className="app-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileOpen(true)}
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 style={{ fontSize: '1.18rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                {title || 'بوابة استقبال المركز (Shafy Reception Assistant)'}
              </h1>
              {subtitle && (
                <p style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 600, margin: 0 }}>
                  {subtitle}
                </p>
              )}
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

            {/* Quick Global Search Trigger (Ctrl+K) */}
            <button
              type="button"
              onClick={() => window.dispatchEvent(new CustomEvent('shafy:open-command-palette'))}
              title="بحث سريع (Ctrl+K)"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '7px 11px',
                borderRadius: '11px',
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                color: '#475569',
                fontSize: '0.78rem',
                fontWeight: 700,
                cursor: 'pointer',
                fontFamily: 'inherit',
              }}
            >
              <Search size={14} color="#7c3aed" />
              <span>بحث</span>
              <span style={{ fontSize: '0.66rem', fontWeight: 800, background: '#fff', border: '1px solid #cbd5e1', borderRadius: '5px', padding: '1px 5px' }}>
                Ctrl+K
              </span>
            </button>

            <Link
              href="/appointments/new"
              className="btn btn-primary"
              style={{ padding: '9px 16px', fontSize: '0.82rem' }}
            >
              <CalendarPlus size={16} />
              <span>حجز جلسة / كشف</span>
            </Link>
            <Link
              href="/patients/new"
              className="btn btn-outline"
              style={{ padding: '9px 14px', fontSize: '0.82rem' }}
            >
              <UserPlus size={16} />
              <span>مريض جديد</span>
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className="app-main">{children}</main>
      </div>
    </div>
  );
}
