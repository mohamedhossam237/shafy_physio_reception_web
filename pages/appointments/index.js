import React, { useState, useEffect, useMemo } from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import {
  Search,
  Plus,
  MessageCircle,
} from 'lucide-react';
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  updateDoc,
  serverTimestamp,
  limit,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  formatCurrency,
  getTodayString,
  format12h,
  getStatusInfo,
} from '@/lib/utils';
import { sendOrOpenWhatsAppNotification } from '@/lib/wapilot';

export default function AppointmentsSchedulePage() {
  const { user, profile, centerId, centerName, centerDoctors } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(getTodayString());
  const [showAllDates, setShowAllDates] = useState(false);
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const loadSchedule = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const map = new Map();

      if (centerId) {
        const [snap1, snap2] = await Promise.all([
          getDocs(
            showAllDates
              ? query(collection(db, 'appointments'), where('centerId', '==', centerId), limit(150))
              : query(
                  collection(db, 'appointments'),
                  where('centerId', '==', centerId),
                  where('date', '==', selectedDate)
                )
          ).catch(() => ({ docs: [] })),
          getDocs(
            showAllDates
              ? query(collection(db, 'appointments'), where('center_id', '==', centerId), limit(150))
              : query(
                  collection(db, 'appointments'),
                  where('center_id', '==', centerId),
                  where('date', '==', selectedDate)
                )
          ).catch(() => ({ docs: [] })),
        ]);
        [...snap1.docs, ...snap2.docs].forEach((d) => map.set(d.id, { id: d.id, ...d.data() }));
      }

      const docIds = centerDoctors.map((d) => d.uid || d.id).filter(Boolean);
      for (const dId of docIds.slice(0, 10)) {
        const [snapD1, snapD2] = await Promise.all([
          getDocs(
            showAllDates
              ? query(collection(db, 'appointments'), where('doctorId', '==', dId), limit(80))
              : query(
                  collection(db, 'appointments'),
                  where('doctorId', '==', dId),
                  where('date', '==', selectedDate)
                )
          ).catch(() => ({ docs: [] })),
          getDocs(
            showAllDates
              ? query(collection(db, 'appointments'), where('doctorUID', '==', dId), limit(80))
              : query(
                  collection(db, 'appointments'),
                  where('doctorUID', '==', dId),
                  where('date', '==', selectedDate)
                )
          ).catch(() => ({ docs: [] })),
        ]);
        [...snapD1.docs, ...snapD2.docs].forEach((d) => {
          if (!map.has(d.id)) map.set(d.id, { id: d.id, ...d.data() });
        });
      }

      const list = Array.from(map.values())
        .filter((a) => {
          if (!centerId) return true;
          if (a.centerId && a.centerId !== centerId) return false;
          if (a.center_id && a.center_id !== centerId) return false;
          if (a.clinicId && a.clinicId !== centerId) return false;
          const matchesCenter = a.centerId === centerId || a.center_id === centerId || a.clinicId === centerId;
          const matchesDoc = docIds.length > 0 && (docIds.includes(a.doctorId) || docIds.includes(a.doctorUID) || docIds.includes(a.doctorID));
          return matchesCenter || matchesDoc;
        })
        .sort((a, b) => {
          const dComp = String(b.date || '').localeCompare(String(a.date || ''));
          if (dComp !== 0) return dComp;
          return String(a.time || '').localeCompare(String(b.time || ''));
        });
      setAppointments(list);
    } catch (err) {
      console.error('Error loading schedule:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSchedule();
  }, [user, centerId, selectedDate, showAllDates, centerDoctors.length]);

  const handleStatusChange = async (appt, newStatus) => {
    try {
      const updates = {
        status: newStatus,
        updatedByReceptionist: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'appointments', appt.id), updates).catch(() => {});
      await updateDoc(doc(db, 'sessions', appt.id), updates).catch(() => {});
      setAppointments((prev) =>
        prev.map((a) => (a.id === appt.id ? { ...a, ...updates } : a))
      );
      showToast(`تم تحديث حالة موعد "${appt.patientName}" بنجاح`);
    } catch (_) {}
  };

  const filtered = useMemo(() => {
    return appointments.filter((a) => {
      if (doctorFilter !== 'all' && (a.doctorId || a.doctorUID) !== doctorFilter) return false;
      if (statusFilter !== 'all' && (a.status || 'pending') !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = (a.patientName || '').toLowerCase().includes(q);
        const matchPhone = (a.patientPhone || a.patientMobile || '').includes(q);
        if (!matchName && !matchPhone) return false;
      }
      return true;
    });
  }, [appointments, doctorFilter, statusFilter, search]);

  return (
    <ReceptionLayout
      title="جدول المواعيد وسجل حجوزات المركز"
      subtitle="متابعة كافة المواعيد اليومية والسابقة لجميع أخصائيي العلاج الطبيعي بالمركز"
    >
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '24px',
            zIndex: 120,
            padding: '14px 22px',
            borderRadius: '14px',
            background: '#5b21b6',
            color: '#ffffff',
            fontWeight: 800,
            fontSize: '0.9rem',
          }}
        >
          {toastMsg}
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {/* Filter Bar */}
        <div
          className="glass-panel"
          style={{
            padding: '18px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <input
              type="date"
              className="form-input"
              value={selectedDate}
              disabled={showAllDates}
              onChange={(e) => setSelectedDate(e.target.value)}
              style={{ width: 'auto' }}
            />

            <button
              type="button"
              onClick={() => setShowAllDates(!showAllDates)}
              className={`btn ${showAllDates ? 'btn-primary' : 'btn-outline'}`}
              style={{ padding: '9px 14px', fontSize: '0.82rem' }}
            >
              {showAllDates ? 'عرض مواعيد يوم محدد' : 'عرض السجل الكامل'}
            </button>

            <select
              className="form-input"
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              style={{ width: 'auto', minWidth: '185px' }}
            >
              <option value="all">جميع الأخصائيين</option>
              {centerDoctors.map((d) => (
                <option key={d.uid || d.id} value={d.uid || d.id}>
                  {d.name_ar || d.name}
                </option>
              ))}
            </select>

            <select
              className="form-input"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ width: 'auto', minWidth: '150px' }}
            >
              <option value="all">جميع الحالات</option>
              <option value="pending">قيد الانتظار</option>
              <option value="confirmed">مؤكد</option>
              <option value="arrived">حضر بالاستقبال</option>
              <option value="in_progress">جارية الآن</option>
              <option value="completed">مكتملة</option>
              <option value="cancelled">ملغي</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div style={{ position: 'relative', minWidth: '220px' }}>
              <Search
                size={16}
                color="#94a3b8"
                style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)' }}
              />
              <input
                type="text"
                className="form-input"
                placeholder="بحث باسم المريض أو الهاتف..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ paddingRight: '36px' }}
              />
            </div>

            <Link href="/appointments/new" className="btn btn-primary">
              <Plus size={18} />
              <span>حجز جديد</span>
            </Link>
          </div>
        </div>

        {/* Appointments Cards */}
        <div className="glass-panel" style={{ padding: '20px' }}>
          {loading ? (
            <div style={{ padding: '44px', textAlign: 'center', color: '#64748b', fontWeight: 700 }}>
              جاري تحميل جدول المواعيد...
            </div>
          ) : filtered.length === 0 ? (
            <div style={{ padding: '44px', textAlign: 'center', color: '#64748b', fontWeight: 700 }}>
              لا توجد مواعيد مطابقة للبحث
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filtered.map((appt) => {
                const st = getStatusInfo(appt.status);
                const cost =
                  Number(appt.paidAmount ?? appt.totalCost ?? appt.fees ?? appt.packagePrice ?? 0) || 0;
                return (
                  <div
                    key={appt.id}
                    style={{
                      padding: '16px 18px',
                      borderRadius: '14px',
                      border: `1px solid ${st.border}`,
                      background: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1rem', color: '#0f172a' }}>
                          {appt.patientName}
                        </strong>
                        <span
                          style={{
                            padding: '3px 10px',
                            borderRadius: '999px',
                            background: st.bg,
                            color: st.text,
                            fontSize: '0.73rem',
                            fontWeight: 800,
                          }}
                        >
                          {st.label}
                        </span>
                        <span className="badge badge-blue">
                          {appt.date} • {format12h(appt.time)}
                        </span>
                      </div>

                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '14px',
                          flexWrap: 'wrap',
                          marginTop: '6px',
                          fontSize: '0.8rem',
                          color: '#64748b',
                          fontWeight: 700,
                        }}
                      >
                        <span>👨‍⚕️ {appt.doctorName || 'أخصائي المركز'}</span>
                        <span>📋 {appt.packageName || appt.bookingTypeLabel || 'جلسة علاج طبيعي'}</span>
                        {cost > 0 && <span>💳 {formatCurrency(cost)}</span>}
                        {(appt.patientPhone || appt.patientMobile) && (
                          <span style={{ direction: 'ltr' }}>
                            📞 {appt.patientPhone || appt.patientMobile}
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <select
                        className="form-input"
                        value={appt.status || 'pending'}
                        onChange={(e) => handleStatusChange(appt, e.target.value)}
                        style={{ width: 'auto', padding: '6px 12px', fontSize: '0.78rem', fontWeight: 800 }}
                      >
                        <option value="pending">قيد الانتظار</option>
                        <option value="confirmed">حجز مؤكد</option>
                        <option value="arrived">حضر بالاستقبال</option>
                        <option value="in_progress">في الجلسة الآن</option>
                        <option value="completed">جلسة مكتملة</option>
                        <option value="cancelled">ملغي</option>
                      </select>

                      {(appt.patientPhone || appt.patientMobile) && (
                        <button
                          type="button"
                          onClick={() =>
                            sendOrOpenWhatsAppNotification(
                              appt.patientPhone || appt.patientMobile,
                              `مرحباً ${appt.patientName}، نذكركم بموعدكم في ${centerName} بتاريخ ${appt.date} الساعة ${format12h(appt.time)}.`,
                              true
                            )
                          }
                          className="btn btn-outline"
                          style={{ padding: '7px 12px', fontSize: '0.78rem', color: '#15803d', borderColor: '#86efac' }}
                        >
                          <MessageCircle size={14} />
                          <span>واتساب</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </ReceptionLayout>
  );
}

