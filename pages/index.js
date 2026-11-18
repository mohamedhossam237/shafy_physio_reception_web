import React, { useState, useEffect, useMemo } from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import {
  Users,
  Calendar,
  Clock,
  Bell,
  TrendingUp,
  Search,
  UserPlus,
  Plus,
  Sparkles,
  Wallet,
  CheckCircle2,
  DoorOpen,
  MessageCircle,
  Phone,
  Printer,
  RefreshCw,
  CreditCard,
  X,
  Stethoscope,
  Activity,
  ShieldCheck,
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

export default function ReceptionHomeDashboard() {
  const {
    user,
    profile,
    centerId,
    centerName,
    centerDoctors,
    centerRooms,
    centerDevices,
    centerSessionPrice,
  } = useAuth();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDoctorFilter, setSelectedDoctorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Payment & Receipt Modal State
  const [receiptModalItem, setReceiptModalItem] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [assignedRoomModal, setAssignedRoomModal] = useState('');
  const [savingAction, setSavingAction] = useState(false);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const loadTodayAppointments = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const today = getTodayString();
      const map = new Map();

      // 1. Fetch by centerId and center_id
      if (centerId) {
        const [snapApptCenter1, snapApptCenter2, snapSessCenter1, snapSessCenter2] = await Promise.all([
          getDocs(
            query(
              collection(db, 'appointments'),
              where('centerId', '==', centerId),
              where('date', '==', today)
            )
          ).catch(() => ({ docs: [] })),
          getDocs(
            query(
              collection(db, 'appointments'),
              where('center_id', '==', centerId),
              where('date', '==', today)
            )
          ).catch(() => ({ docs: [] })),
          getDocs(
            query(
              collection(db, 'sessions'),
              where('centerId', '==', centerId),
              where('date', '==', today)
            )
          ).catch(() => ({ docs: [] })),
          getDocs(
            query(
              collection(db, 'sessions'),
              where('center_id', '==', centerId),
              where('date', '==', today)
            )
          ).catch(() => ({ docs: [] })),
        ]);
        [...snapApptCenter1.docs, ...snapApptCenter2.docs, ...snapSessCenter1.docs, ...snapSessCenter2.docs].forEach((d) => {
          map.set(d.id, { id: d.id, ...d.data() });
        });
      }

      // 2. Also fetch for centerDoctors so appointments booked via Doctor App or Patient App appear immediately
      const doctorIds = centerDoctors.map((d) => d.uid || d.id).filter(Boolean);
      if (profile?.doctorUid && !doctorIds.includes(profile.doctorUid)) {
        doctorIds.push(profile.doctorUid);
      }

      for (const dId of doctorIds.slice(0, 10)) {
        const [sA, sB] = await Promise.all([
          getDocs(
            query(
              collection(db, 'appointments'),
              where('doctorId', '==', dId),
              where('date', '==', today)
            )
          ).catch(() => ({ docs: [] })),
          getDocs(
            query(
              collection(db, 'appointments'),
              where('doctorUID', '==', dId),
              where('date', '==', today)
            )
          ).catch(() => ({ docs: [] })),
        ]);
        [...sA.docs, ...sB.docs].forEach((d) => {
          if (!map.has(d.id)) {
            map.set(d.id, { id: d.id, ...d.data() });
          }
        });
      }

      // 3. Strict center filter: NEVER show appointments from another center
      const strictlyLinked = Array.from(map.values()).filter((appt) => {
        if (!centerId) return true;
        if (appt.centerId && appt.centerId !== centerId) return false;
        if (appt.center_id && appt.center_id !== centerId) return false;
        if (appt.clinicId && appt.clinicId !== centerId) return false;
        const matchesCenter = appt.centerId === centerId || appt.center_id === centerId || appt.clinicId === centerId;
        const matchesDoc = doctorIds.length > 0 && (doctorIds.includes(appt.doctorId) || doctorIds.includes(appt.doctorUID) || doctorIds.includes(appt.doctorID));
        return matchesCenter || matchesDoc;
      });

      const sorted = strictlyLinked.sort((a, b) =>
        String(a.time || '').localeCompare(String(b.time || ''))
      );
      setAppointments(sorted);
    } catch (err) {
      console.error('Error loading today appointments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTodayAppointments();
  }, [user, centerId, centerDoctors.length]);

  const stats = useMemo(() => {
    const total = appointments.length;
    const confirmed = appointments.filter((a) => a.status === 'confirmed').length;
    const waiting = appointments.filter(
      (a) => a.status === 'arrived' || a.status === 'in_progress'
    ).length;
    const pending = appointments.filter((a) => !a.status || a.status === 'pending').length;
    const completed = appointments.filter((a) => a.status === 'completed').length;
    const income = appointments
      .filter((a) => a.status !== 'cancelled')
      .reduce(
        (sum, a) =>
          sum +
          (Number(a.paidAmount || a.totalCost || a.fees || a.packagePrice || a.sessionPrice || 0) ||
            0),
        0
      );
    return { total, confirmed, waiting, pending, completed, income };
  }, [appointments]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((item) => {
      if (selectedDoctorFilter !== 'all') {
        const docId = item.doctorId || item.doctorUID;
        if (docId !== selectedDoctorFilter) return false;
      }
      if (statusFilter !== 'all') {
        const st = String(item.status || 'pending').toLowerCase();
        if (st !== statusFilter) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = (item.patientName || '').toLowerCase().includes(q);
        const matchPhone = (item.patientPhone || item.patientMobile || '').includes(q);
        const matchDoc = (item.doctorName || '').toLowerCase().includes(q);
        if (!matchName && !matchPhone && !matchDoc) return false;
      }
      return true;
    });
  }, [appointments, selectedDoctorFilter, statusFilter, searchQuery]);

  // Quick Reception Status Update (Check-in, Send to Room, Confirm, Complete, Cancel)
  const handleQuickStatusUpdate = async (appt, newStatus, customRoom) => {
    setSavingAction(true);
    try {
      const updates = {
        status: newStatus,
        ...(customRoom ? { assignedRoom: customRoom } : {}),
        ...(newStatus === 'arrived' ? { arrivedAt: new Date().toISOString() } : {}),
        updatedByReceptionist: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        updatedAt: serverTimestamp(),
      };

      await updateDoc(doc(db, 'appointments', appt.id), updates).catch(() => {});
      await updateDoc(doc(db, 'sessions', appt.id), updates).catch(() => {});
      if (appt.appointmentId) {
        await updateDoc(doc(db, 'appointments', appt.appointmentId), updates).catch(() => {});
      }

      setAppointments((prev) =>
        prev.map((a) => (a.id === appt.id ? { ...a, ...updates } : a))
      );

      const statusLabels = {
        confirmed: 'مؤكد',
        arrived: 'وصل للاستقبال وفي انتظار الدخول',
        in_progress: 'بدأت الجلسة داخل الغرفة العلاجية',
        completed: 'مكتمل',
        cancelled: 'ملغي',
      };

      showToast(
        `تم تحديث حالة موعد "${appt.patientName}" إلى: ${statusLabels[newStatus] || newStatus}`
      );

      // Send automatic WhatsApp status notification via WAPilot if confirmed or cancelled
      if (
        (newStatus === 'confirmed' || newStatus === 'cancelled') &&
        (appt.patientPhone || appt.patientMobile)
      ) {
        const msg = `مرحباً ${appt.patientName || ''}، تم تحديث حالة موعدك في ${centerName} بتاريخ ${appt.date} الساعة ${format12h(appt.time)} إلى: *${statusLabels[newStatus]}*.`;
        sendOrOpenWhatsAppNotification(
          appt.patientPhone || appt.patientMobile,
          msg,
          false
        ).catch(() => {});
      }
    } catch (err) {
      console.error('Error updating status:', err);
    } finally {
      setSavingAction(false);
    }
  };

  const handleOpenReceiptModal = (appt) => {
    setReceiptModalItem(appt);
    setPaymentAmount(
      String(
        appt.paidAmount ??
          appt.totalCost ??
          appt.fees ??
          appt.packagePrice ??
          appt.sessionPrice ??
          centerSessionPrice ??
          350
      )
    );
    setPaymentMethod(appt.paymentMethod || 'cash');
    setAssignedRoomModal(
      appt.assignedRoom || centerRooms[0]?.name || 'عيادة التقييم والكشف (1)'
    );
  };

  const handleSavePaymentAndCheckIn = async (e) => {
    e.preventDefault();
    if (!receiptModalItem) return;
    setSavingAction(true);
    try {
      const amount = Number(paymentAmount) || 0;
      const updates = {
        paid: true,
        paymentStatus: 'paid',
        paidAmount: amount,
        totalCost: amount,
        fees: amount,
        paymentMethod,
        assignedRoom: assignedRoomModal,
        status:
          receiptModalItem.status === 'pending' || !receiptModalItem.status
            ? 'arrived'
            : receiptModalItem.status,
        collectedBy: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        collectedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      };

      await updateDoc(doc(db, 'appointments', receiptModalItem.id), updates).catch(() => {});
      await updateDoc(doc(db, 'sessions', receiptModalItem.id), updates).catch(() => {});

      setAppointments((prev) =>
        prev.map((a) => (a.id === receiptModalItem.id ? { ...a, ...updates } : a))
      );
      setReceiptModalItem((prev) => ({ ...prev, ...updates }));
      showToast(`تم تحصيل ${formatCurrency(amount)} وتوجيه المريض إلى ${assignedRoomModal}`);
    } catch (err) {
      console.error('Error saving payment:', err);
    } finally {
      setSavingAction(false);
    }
  };

  const handleSendWhatsAppManual = async (appt) => {
    const phone = appt.patientPhone || appt.patientMobile;
    if (!phone) {
      alert('لا يوجد رقم هاتف مسجل لهذا المريض');
      return;
    }
    const msg =
      `مرحباً ${appt.patientName || ''} 👋\n` +
      `نذكركم بموعد جلستكم اليوم في *${centerName}*\n` +
      `👨‍⚕️ الأخصائي: *${appt.doctorName || 'أخصائي المركز'}*\n` +
      `⏰ الموعد: *${format12h(appt.time)}*\n` +
      `نسعد بتشريفكم 🌿`;

    const res = await sendOrOpenWhatsAppNotification(phone, msg, true);
    if (res.sentViaApi) {
      showToast(`تم إرسال تذكير واتساب تلقائي للمريض "${appt.patientName}" عبر WAPilot`);
    }
  };

  const activeDevicesInUse = centerDevices.filter((d) => d.status === 'in_use').length;

  return (
    <ReceptionLayout
      title="لوحة استقبال المركز وطابور الانتظار المباشر"
      subtitle="إدارة حجوزات اليوم، استقبال المرضى، التوجيه للغرف، التحصيل المالي، والتنسيق الفوري مع الأخصائيين"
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
            boxShadow: '0 10px 25px rgba(91, 33, 182, 0.35)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontWeight: 800,
            fontSize: '0.9rem',
          }}
        >
          <CheckCircle2 size={20} color="#ddd6fe" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Shafy Assistant Style Hero Header */}
        <div
          style={{
            background: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 50%, #7c3aed 100%)',
            borderRadius: '24px',
            padding: '28px 30px',
            color: '#ffffff',
            boxShadow: '0 16px 36px rgba(124, 58, 237, 0.22)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px',
              marginBottom: '24px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div
                style={{
                  width: '58px',
                  height: '58px',
                  borderRadius: '18px',
                  background: 'rgba(255,255,255,0.16)',
                  border: '1.5px solid rgba(255,255,255,0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '1.4rem',
                  fontWeight: 900,
                }}
              >
                {(profile?.name_ar || profile?.name || 'A')[0]}
              </div>
              <div>
                <div style={{ fontSize: '0.84rem', color: '#ddd6fe', fontWeight: 700 }}>
                  مرحباً بك في مكتب الاستقبال 👋
                </div>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 900, margin: '2px 0' }}>
                  {profile?.name_ar || profile?.name || 'مساعد الاستقبال'} — {centerName}
                </h2>
                <div style={{ fontSize: '0.8rem', color: '#ede9fe', fontWeight: 600 }}>
                  وردية العمل: {profile?.shiftStart || '09:00'} إلى {profile?.shiftEnd || '17:00'} •{' '}
                  {centerDoctors.length} أخصائي مرتبط بالمركز • {activeDevicesInUse} أجهزة قيد التشغيل الآن
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                onClick={loadTodayAppointments}
                style={{
                  background: 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  color: '#ffffff',
                  padding: '10px 16px',
                  borderRadius: '13px',
                  fontWeight: 800,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                  fontFamily: 'inherit',
                }}
              >
                <RefreshCw size={16} />
                <span>تحديث الطابور</span>
              </button>

              <Link
                href="/notifications"
                style={{
                  background: stats.pending > 0 ? '#f59e0b' : 'rgba(255,255,255,0.14)',
                  border: '1px solid rgba(255,255,255,0.28)',
                  color: '#ffffff',
                  padding: '10px 16px',
                  borderRadius: '13px',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '7px',
                }}
              >
                <Bell size={16} />
                <span>طلبات معلقة ({stats.pending})</span>
              </Link>
            </div>
          </div>

          {/* 4-Card Stats Row (Matching Shafy Assistant HomeScreen) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
              gap: '14px',
            }}
          >
            <div
              style={{
                background: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '18px',
                padding: '16px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
              }}
            >
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '13px',
                  background: 'rgba(255,255,255,0.18)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Users size={22} color="#ffffff" />
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: '#ede9fe', fontWeight: 700 }}>
                  إجمالي مواعيد اليوم
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 900 }}>{stats.total} موعد</div>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '18px',
                padding: '16px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
              }}
            >
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '13px',
                  background: 'rgba(16, 185, 129, 0.28)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <TrendingUp size={22} color="#6ee7b7" />
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: '#ede9fe', fontWeight: 700 }}>
                  مؤكد / مكتمل اليوم
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 900 }}>
                  {stats.confirmed + stats.completed} جلسة
                </div>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '18px',
                padding: '16px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
              }}
            >
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '13px',
                  background: 'rgba(245, 158, 11, 0.28)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Clock size={22} color="#fde68a" />
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: '#ede9fe', fontWeight: 700 }}>
                  في صالة الانتظار / الجلسات
                </div>
                <div style={{ fontSize: '1.45rem', fontWeight: 900 }}>{stats.waiting} مريض</div>
              </div>
            </div>

            <div
              style={{
                background: 'rgba(255,255,255,0.12)',
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: '18px',
                padding: '16px 18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
              }}
            >
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '13px',
                  background: 'rgba(94, 234, 212, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Wallet size={22} color="#5eead4" />
              </div>
              <div>
                <div style={{ fontSize: '0.78rem', color: '#ede9fe', fontWeight: 700 }}>
                  تحصيل الاستقبال اليوم
                </div>
                <div style={{ fontSize: '1.35rem', fontWeight: 900 }}>
                  {formatCurrency(stats.income)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Quick Actions Grid (Same as Shafy Assistant HomeScreen: Book, Patient, Search, Schedule, Doctors) */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '12px',
            }}
          >
            <Sparkles size={18} color="#7c3aed" />
            <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              إجراءات الاستقبال السريعة (Quick Actions)
            </h3>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '14px',
            }}
          >
            <Link
              href="/appointments/new"
              className="glass-panel"
              style={{
                padding: '18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                textDecoration: 'none',
                border: '1.5px solid #ddd6fe',
                background: 'linear-gradient(135deg, #ffffff 0%, #f5f3ff 100%)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: '#7c3aed',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Plus size={24} />
              </div>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#5b21b6' }}>
                  حجز موعد / جلسة
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>
                  حجز كشف أو جلسة مع أخصائي
                </div>
              </div>
            </Link>

            <Link
              href="/patients/new"
              className="glass-panel"
              style={{
                padding: '18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                textDecoration: 'none',
                border: '1.5px solid #fde68a',
                background: 'linear-gradient(135deg, #ffffff 0%, #fffbeb 100%)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: '#d97706',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <UserPlus size={24} />
              </div>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#92400e' }}>
                  تسجيل مريض جديد
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>
                  إنشاء ملف دائم وربط الباقة
                </div>
              </div>
            </Link>

            <Link
              href="/patients"
              className="glass-panel"
              style={{
                padding: '18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                textDecoration: 'none',
                border: '1.5px solid #a7f3d0',
                background: 'linear-gradient(135deg, #ffffff 0%, #f0fdf4 100%)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: '#059669',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Search size={24} />
              </div>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#065f46' }}>
                  بحث المرضى والباقات
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>
                  الاستعلام عن رصيد الجلسات
                </div>
              </div>
            </Link>

            <Link
              href="/appointments"
              className="glass-panel"
              style={{
                padding: '18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                textDecoration: 'none',
                border: '1.5px solid #c7d2fe',
                background: 'linear-gradient(135deg, #ffffff 0%, #eef2ff 100%)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: '#4f46e5',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Calendar size={24} />
              </div>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#3730a3' }}>
                  جدول مواعيد المركز
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>
                  عرض وتعديل جميع الحجوزات
                </div>
              </div>
            </Link>

            <Link
              href="/treasury"
              className="glass-panel"
              style={{
                padding: '18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                textDecoration: 'none',
                border: '1.5px solid #99f6e4',
                background: 'linear-gradient(135deg, #ffffff 0%, #f0fdfa 100%)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: '#0d9488',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Wallet size={24} />
              </div>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#0f766e' }}>
                  الخزينة والمالية (صادر ووارد)
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>
                  المقبوضات والمدفوعات والوردية
                </div>
              </div>
            </Link>

            <Link
              href="/daily-setup"
              className="glass-panel"
              style={{
                padding: '18px',
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                textDecoration: 'none',
                border: '1.5px solid #a7f3d0',
                background: 'linear-gradient(135deg, #ffffff 0%, #ecfdf5 100%)',
              }}
            >
              <div
                style={{
                  width: '48px',
                  height: '48px',
                  borderRadius: '14px',
                  background: '#059669',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <ShieldCheck size={24} />
              </div>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 900, color: '#065f46' }}>
                  ضبط جودة الفريق والتقرير اليومي
                </div>
                <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>
                  Staff Quality Control & Daily Report
                </div>
              </div>
            </Link>
          </div>
        </div>

        {/* Today's Appointments & Live Waiting Room Queue */}
        <div className="glass-panel" style={{ padding: '22px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '14px',
              marginBottom: '18px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <Activity size={20} color="#7c3aed" />
              <div>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                  طابور مواعيد وجلسات اليوم ({filteredAppointments.length})
                </h3>
                <p style={{ fontSize: '0.78rem', color: '#64748b', margin: 0, fontWeight: 600 }}>
                  أي تحديث لحالة حضور المريض هنا يظهر لحظياً على شاشة الأخصائي المعالج (الويب والموبايل)
                </p>
              </div>
            </div>

            {/* Filters */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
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
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ paddingRight: '36px', paddingTop: '8px', paddingBottom: '8px', fontSize: '0.82rem' }}
                />
              </div>

              <select
                className="form-input"
                value={selectedDoctorFilter}
                onChange={(e) => setSelectedDoctorFilter(e.target.value)}
                style={{ width: 'auto', minWidth: '180px', paddingTop: '8px', paddingBottom: '8px', fontSize: '0.82rem' }}
              >
                <option value="all">جميع أخصائيي المركز ({centerDoctors.length})</option>
                {centerDoctors.map((docItem) => (
                  <option key={docItem.uid || docItem.id} value={docItem.uid || docItem.id}>
                    {docItem.name_ar || docItem.name}
                  </option>
                ))}
              </select>

              <select
                className="form-input"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ width: 'auto', minWidth: '145px', paddingTop: '8px', paddingBottom: '8px', fontSize: '0.82rem' }}
              >
                <option value="all">كل الحالات</option>
                <option value="pending">قيد الانتظار</option>
                <option value="confirmed">حجز مؤكد</option>
                <option value="arrived">حضر بالاستقبال</option>
                <option value="in_progress">في الجلسة الآن</option>
                <option value="completed">جلسة مكتملة</option>
                <option value="cancelled">ملغي</option>
              </select>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: '44px', textAlign: 'center', color: '#64748b', fontWeight: 700 }}>
              جاري تحميل مواعيد اليوم وطابور الاستقبال...
            </div>
          ) : filteredAppointments.length === 0 ? (
            <div style={{ padding: '48px 20px', textAlign: 'center' }}>
              <Calendar size={44} color="#cbd5e1" style={{ margin: '0 auto 10px' }} />
              <h4 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0f172a' }}>
                لا توجد مواعيد مسجلة اليوم مطابقة للفلتر
              </h4>
              <p style={{ fontSize: '0.84rem', color: '#64748b', marginTop: '4px', marginBottom: '16px' }}>
                يمكنك إضافة حجز جديد للمريض وربطه بالأخصائي المعالج والغرفة الآن.
              </p>
              <Link href="/appointments/new" className="btn btn-primary">
                <Plus size={18} />
                <span>حجز موعد / جلسة جديدة</span>
              </Link>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {filteredAppointments.map((appt) => {
                const stInfo = getStatusInfo(appt.status);
                const cost =
                  Number(
                    appt.paidAmount ??
                      appt.totalCost ??
                      appt.fees ??
                      appt.packagePrice ??
                      appt.sessionPrice ??
                      0
                  ) || 0;
                const isPaid = appt.paid === true || appt.paymentStatus === 'paid';

                return (
                  <div
                    key={appt.id}
                    style={{
                      padding: '16px 18px',
                      borderRadius: '16px',
                      border: `1.5px solid ${stInfo.border}`,
                      background: appt.status === 'arrived' ? '#f5f3ff' : '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '14px',
                    }}
                  >
                    {/* Right Info */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: '1 1 300px' }}>
                      <div
                        style={{
                          width: '50px',
                          height: '50px',
                          borderRadius: '14px',
                          background: stInfo.bg,
                          color: stInfo.text,
                          border: `1px solid ${stInfo.border}`,
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 900,
                          fontSize: '0.78rem',
                          flexShrink: 0,
                        }}
                      >
                        <Clock size={15} />
                        <span>{format12h(appt.time)}</span>
                      </div>

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '1.02rem', fontWeight: 900, color: '#0f172a' }}>
                            {appt.patientName || 'مريض'}
                          </span>
                          <span
                            style={{
                              padding: '3px 10px',
                              borderRadius: '999px',
                              background: stInfo.bg,
                              color: stInfo.text,
                              border: `1px solid ${stInfo.border}`,
                              fontSize: '0.72rem',
                              fontWeight: 900,
                            }}
                          >
                            ● {stInfo.label}
                          </span>
                          {isPaid ? (
                            <span className="badge badge-emerald">✓ خالص ({formatCurrency(cost)})</span>
                          ) : cost > 0 ? (
                            <span className="badge badge-amber">غير محصل ({formatCurrency(cost)})</span>
                          ) : null}
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '14px',
                            flexWrap: 'wrap',
                            marginTop: '6px',
                            fontSize: '0.8rem',
                            color: '#475569',
                            fontWeight: 700,
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#5b21b6' }}>
                            <Stethoscope size={14} />
                            <span>{appt.doctorName || 'أخصائي المركز'}</span>
                          </span>
                          {appt.assignedRoom && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#0f766e' }}>
                              <DoorOpen size={14} />
                              <span>{appt.assignedRoom}</span>
                            </span>
                          )}
                          <span>📋 {appt.packageName || appt.bookingTypeLabel || 'جلسة علاج طبيعي'}</span>
                          {(appt.patientPhone || appt.patientMobile) && (
                            <span style={{ direction: 'ltr' }}>
                              📞 {appt.patientPhone || appt.patientMobile}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Left Receptionist Quick Actions */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      {appt.status !== 'arrived' &&
                        appt.status !== 'in_progress' &&
                        appt.status !== 'completed' && (
                          <button
                            type="button"
                            onClick={() => handleQuickStatusUpdate(appt, 'arrived')}
                            disabled={savingAction}
                            style={{
                              padding: '8px 13px',
                              borderRadius: '10px',
                              border: '1px solid #c7d2fe',
                              background: '#e0e7ff',
                              color: '#3730a3',
                              fontWeight: 900,
                              fontSize: '0.78rem',
                              cursor: 'pointer',
                              fontFamily: 'inherit',
                            }}
                          >
                            👋 تسجيل حضور بالاستقبال
                          </button>
                        )}

                      {appt.status === 'arrived' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickStatusUpdate(
                              appt,
                              'in_progress',
                              appt.assignedRoom || centerRooms[0]?.name
                            )
                          }
                          disabled={savingAction}
                          style={{
                            padding: '8px 13px',
                            borderRadius: '10px',
                            border: '1px solid #99f6e4',
                            background: '#ccfbf1',
                            color: '#0f766e',
                            fontWeight: 900,
                            fontSize: '0.78rem',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                          }}
                        >
                          🚪 إدخال للغرفة وبدء الجلسة
                        </button>
                      )}

                      {(!appt.status || appt.status === 'pending') && (
                        <button
                          type="button"
                          onClick={() => handleQuickStatusUpdate(appt, 'confirmed')}
                          disabled={savingAction}
                          style={{
                            padding: '8px 12px',
                            borderRadius: '10px',
                            border: '1px solid #86efac',
                            background: '#dcfce7',
                            color: '#166534',
                            fontWeight: 800,
                            fontSize: '0.78rem',
                            cursor: 'pointer',
                            fontFamily: 'inherit',
                          }}
                        >
                          ✓ تأكيد الموعد
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleOpenReceiptModal(appt)}
                        style={{
                          padding: '8px 12px',
                          borderRadius: '10px',
                          border: '1px solid #cbd5e1',
                          background: '#f8fafc',
                          color: '#0f172a',
                          fontWeight: 800,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          fontFamily: 'inherit',
                        }}
                      >
                        <CreditCard size={14} color="#7c3aed" />
                        <span>{isPaid ? 'الإيصال والغرفة' : 'تحصيل وإيصال'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSendWhatsAppManual(appt)}
                        style={{
                          padding: '8px 11px',
                          borderRadius: '10px',
                          border: '1px solid #bbf7d0',
                          background: '#f0fdf4',
                          color: '#15803d',
                          fontWeight: 800,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          fontFamily: 'inherit',
                        }}
                        title="إرسال رسالة واتساب للمريض"
                      >
                        <MessageCircle size={14} />
                        <span>واتساب</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Payment Collection, Room Assignment & Receipt Modal */}
      {receiptModalItem && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 110,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '520px',
              padding: '26px',
              background: '#ffffff',
              borderRadius: '22px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                تحصيل الرسوم وتوجيه الغرفة وإيصال الاستقبال
              </h3>
              <button
                type="button"
                onClick={() => setReceiptModalItem(null)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '7px', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Printable Receipt Box */}
            <div
              style={{
                background: '#f8fafc',
                border: '1.5px dashed #94a3b8',
                borderRadius: '14px',
                padding: '16px',
                marginBottom: '16px',
                fontSize: '0.84rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <div style={{ fontWeight: 900, color: '#5b21b6', fontSize: '0.95rem', textAlign: 'center', marginBottom: '4px' }}>
                {centerName} — إيصال استقبال وجلسة علاج طبيعي
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>اسم المريض:</span>
                <strong>{receiptModalItem.patientName}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>الأخصائي المعالج:</span>
                <strong>{receiptModalItem.doctorName || 'أخصائي المركز'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>التاريخ والوقت:</span>
                <strong>
                  {receiptModalItem.date} • {format12h(receiptModalItem.time)}
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: '#64748b' }}>نوع الخدمة / الباقة:</span>
                <strong>{receiptModalItem.packageName || 'جلسة علاج طبيعي'}</strong>
              </div>
            </div>

            <form onSubmit={handleSavePaymentAndCheckIn} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label className="form-label">المبلغ المحصل (ج.م)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">طريقة الدفع</label>
                  <select
                    className="form-input"
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  >
                    <option value="cash">نقدي (Cash)</option>
                    <option value="instapay">إنستا باي (InstaPay)</option>
                    <option value="card">بطاقة بنكية (POS / Visa)</option>
                    <option value="wallet">محفظة إلكترونية</option>
                    <option value="package_balance">خصم من رصيد باقة سابقة</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">توجيه المريض إلى الغرفة / العيادة</label>
                <select
                  className="form-input"
                  value={assignedRoomModal}
                  onChange={(e) => setAssignedRoomModal(e.target.value)}
                >
                  {centerRooms.map((r) => (
                    <option key={r.id || r.name} value={r.name}>
                      {r.name} ({r.type || 'علاج طبيعي'})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => window.print()}
                >
                  <Printer size={16} />
                  <span>طباعة الإيصال</span>
                </button>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setReceiptModalItem(null)}
                  >
                    إغلاق
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={savingAction}>
                    {savingAction ? 'جاري الحفظ...' : 'تأكيد التحصيل وتوجيه المريض'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </ReceptionLayout>
  );
}
