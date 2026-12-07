import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Search, X, User, LayoutDashboard, CalendarDays, CalendarPlus,
  Users, UserPlus, Wallet, Stethoscope, Bell, Dumbbell, Activity, ArrowLeft
} from 'lucide-react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from '@/context/AuthContext';
import { useNutritionAccess } from '@/lib/centerNutrition';

const RECEPTION_COMMANDS = [
  { id: 'rec_dash', label: 'لوحة الاستقبال وطابور الانتظار', sub: 'الرئيسية و Check-In المرضى', path: '/', icon: LayoutDashboard, keywords: 'dashboard queue طابور رئيسية' },
  { id: 'rec_new_appt', label: 'حجز جلسة / كشف جديد', sub: 'إضافة موعد جديد بالجدول', path: '/appointments/new', icon: CalendarPlus, keywords: 'appointment new حجز موعد' },
  { id: 'rec_appts', label: 'جدول المواعيد والحجوزات', sub: 'إدارة مواعيد المركز', path: '/appointments', icon: CalendarDays, keywords: 'appointments مواعيد' },
  { id: 'rec_new_pat', label: 'تسجيل مريض جديد', sub: 'فتح ملف مريض جديد', path: '/patients/new', icon: UserPlus, keywords: 'patient new مريض جديد' },
  { id: 'rec_pats', label: 'سجلات المرضى', sub: 'ملفات المرضى وباقاتهم', path: '/patients', icon: Users, keywords: 'patients مرضى' },
  { id: 'rec_treasury', label: 'الخزينة والتحصيل اليومي', sub: 'المدفوعات وتقفيل الوردية', path: '/treasury', icon: Wallet, keywords: 'treasury cash خزينة تحصيل' },
  { id: 'rec_docs', label: 'الأخصائيون والغرف', sub: 'حالة أطباء المركز', path: '/doctors', icon: Stethoscope, keywords: 'doctors اطباء' },
  { id: 'rec_ex', label: 'مكتبة التمارين', sub: 'تمارين التأهيل المنزلي', path: '/exercises', icon: Dumbbell, keywords: 'exercises تمارين' },
  { id: 'rec_nut', label: 'التغذية وإدارة الوزن', sub: 'برامج التغذية', path: '/nutrition', icon: Activity, keywords: 'nutrition تغذية' },
  { id: 'rec_notif', label: 'الإشعارات والتذكيرات', sub: 'متابعة تنبيهات المركز', path: '/notifications', icon: Bell, keywords: 'notifications اشعارات' },
];

export default function CommandPalette() {
  const router = useRouter();
  const { user, profile } = useAuth();
  const nutritionEnabled = useNutritionAccess() === 'enabled';

  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [patients, setPatients] = useState([]);
  const [patientsLoaded, setPatientsLoaded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((prev) => {
          if (!prev) {
            setSearchTerm('');
            setActiveIndex(0);
          }
          return !prev;
        });
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    const onCustomOpen = () => {
      setSearchTerm('');
      setActiveIndex(0);
      setOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('shafy:open-command-palette', onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('shafy:open-command-palette', onCustomOpen);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 40);
    const cId = profile?.center_id || profile?.centerId || profile?.clinicId;
    if (!patientsLoaded && user && cId) {
      getDocs(query(collection(db, 'patients'), where('center_id', '==', cId), limit(60)))
        .then((snap) => {
          setPatients(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          setPatientsLoaded(true);
        })
        .catch(() => setPatientsLoaded(true));
    }
    return () => clearTimeout(timer);
  }, [open, patientsLoaded, user, profile]);

  const results = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const pages = RECEPTION_COMMANDS.filter((item) => {
      if (item.path === '/nutrition' && !nutritionEnabled) return false;
      if (!q) return true;
      return item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q) || item.keywords.includes(q);
    }).map((item) => ({ ...item, group: 'pages' }));

    const matchedPatients = patients
      .filter((p) => {
        if (!q) return true;
        return (
          String(p.name || p.name_ar || '').toLowerCase().includes(q) ||
          String(p.phone || p.mobile || '').toLowerCase().includes(q)
        );
      })
      .slice(0, q ? 8 : 4)
      .map((p) => ({
        id: `pat_${p.id}`,
        patientId: p.id,
        label: p.name || p.name_ar || 'مريض بدون اسم',
        sub: [p.phone || p.mobile, p.diagnosis || p.injury].filter(Boolean).join(' • ') || 'ملف مريض',
        path: `/patients/${p.id}`,
        icon: User,
        group: 'patients',
      }));

    return [...matchedPatients, ...pages];
  }, [searchTerm, patients, nutritionEnabled]);

  const handleSelect = (item) => {
    if (!item) return;
    setOpen(false);
    router.push(item.path);
  };

  if (!open || !user) return null;

  return (
    <div
      onClick={() => setOpen(false)}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9990,
        background: 'rgba(15, 23, 42, 0.48)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '10vh 16px 24px',
        direction: 'rtl',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '580px',
          background: '#ffffff',
          borderRadius: '20px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 24px 60px rgba(15, 23, 42, 0.28)',
          overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '14px 18px', borderBottom: '1px solid #f1f5f9' }}>
          <Search size={19} color="#7c3aed" />
          <input
            ref={inputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((p) => (results.length ? (p + 1) % results.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((p) => (results.length ? (p - 1 + results.length) % results.length : 0));
              } else if (e.key === 'Enter' && results[activeIndex]) {
                e.preventDefault();
                handleSelect(results[activeIndex]);
              }
            }}
            placeholder="ابحث عن مريض بالاسم/الهاتف أو انتقل لأي شاشة استقبال فوراً..."
            style={{ flex: 1, border: 'none', outline: 'none', fontSize: '0.94rem', fontWeight: 700, color: '#0f172a', fontFamily: 'inherit' }}
          />
          <button type="button" onClick={() => setOpen(false)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '5px 8px', color: '#64748b', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem', fontWeight: 800 }}>
            <span>ESC</span>
            <X size={14} />
          </button>
        </div>

        <div style={{ maxHeight: '380px', overflowY: 'auto', padding: '10px' }}>
          {results.map((item, idx) => {
            const Icon = item.icon;
            const isSelected = idx === activeIndex;
            return (
              <div
                key={item.id}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(item)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '12px',
                  cursor: 'pointer',
                  background: isSelected ? '#f5f3ff' : 'transparent',
                  border: isSelected ? '1px solid #ddd6fe' : '1px solid transparent',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                  <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: item.group === 'patients' ? '#ede9fe' : '#f1f5f9', color: item.group === 'patients' ? '#5b21b6' : '#475569', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={16} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f172a' }}>{item.label}</div>
                    <div style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600 }}>{item.sub}</div>
                  </div>
                </div>
                <ArrowLeft size={15} color={isSelected ? '#7c3aed' : '#cbd5e1'} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
