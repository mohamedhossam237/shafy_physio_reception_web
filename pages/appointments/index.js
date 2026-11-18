import React, { useState, useEffect, useMemo } from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import {
  Search,
  Plus,
  MessageCircle,
  Tag,
  DollarSign,
  X,
  CheckCircle2,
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
import {
  PATIENT_DISCOUNT_REASONS,
  calculateDiscountValues,
  applyPatientDiscount,
} from '@/lib/discountService';

export default function AppointmentsSchedulePage() {
  const { user, profile, centerId, centerName, centerDoctors, centerSessionPrice } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(getTodayString());
  const [showAllDates, setShowAllDates] = useState(false);
  const [doctorFilter, setDoctorFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Discount Modal State
  const [discountModalOpen, setDiscountModalOpen] = useState(false);
  const [selectedApptForDiscount, setSelectedApptForDiscount] = useState(null);
  const [modalDiscountType, setModalDiscountType] = useState('fixed');
  const [modalDiscountValue, setModalDiscountValue] = useState('50');
  const [modalDiscountReason, setModalDiscountReason] = useState(PATIENT_DISCOUNT_REASONS[0]);
  const [modalCustomReason, setModalCustomReason] = useState('');
  const [modalAuthorizedBy, setModalAuthorizedBy] = useState('');
  const [modalNotes, setModalNotes] = useState('');
  const [submittingDiscount, setSubmittingDiscount] = useState(false);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const handleOpenDiscountModal = (appt) => {
    setSelectedApptForDiscount(appt);
    setModalDiscountType(appt.discountType || 'fixed');
    setModalDiscountValue(String(appt.discountValue || appt.discountAmount || 50));
    setModalDiscountReason(appt.discountReason || PATIENT_DISCOUNT_REASONS[0]);
    setModalCustomReason('');
    setModalAuthorizedBy(appt.discountAuthorizedBy || '');
    setModalNotes(appt.discountNotes || '');
    setDiscountModalOpen(true);
  };

  const handleSaveDiscount = async (e) => {
    if (e) e.preventDefault();
    if (!selectedApptForDiscount) return;

    const baseCost = Number(
      selectedApptForDiscount.originalAmount ||
      selectedApptForDiscount.basePrice ||
      selectedApptForDiscount.totalCost ||
      selectedApptForDiscount.fees ||
      centerSessionPrice ||
      350
    );

    const effReason = modalDiscountReason === 'بند مخصص آخر' ? (modalCustomReason.trim() || 'بند مخصص') : modalDiscountReason;
    const effAuth = modalAuthorizedBy.trim() || profile?.name_ar || profile?.name || 'موظف الاستقبال';

    setSubmittingDiscount(true);
    try {
      const res = await applyPatientDiscount({
        centerId: centerId || selectedApptForDiscount.centerId || selectedApptForDiscount.center_id,
        appointmentId: selectedApptForDiscount.id,
        sessionId: selectedApptForDiscount.sessionId || selectedApptForDiscount.id,
        patientId: selectedApptForDiscount.patientId,
        patientName: selectedApptForDiscount.patientName,
        patientPhone: selectedApptForDiscount.patientPhone || selectedApptForDiscount.patientMobile,
        doctorId: selectedApptForDiscount.doctorId || selectedApptForDiscount.doctorUID,
        doctorName: selectedApptForDiscount.doctorName,
        serviceName: selectedApptForDiscount.packageName || selectedApptForDiscount.bookingTypeLabel || 'جلسة علاج طبيعي',
        originalAmount: baseCost,
        discountType: modalDiscountType,
        discountValue: Number(modalDiscountValue) || 0,
        discountReason: effReason,
        discountNotes: modalNotes,
        authorizedBy: effAuth,
        receptionistName: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        receptionistUid: user?.uid,
      });

      setAppointments((prev) =>
        prev.map((a) => {
          if (a.id === selectedApptForDiscount.id) {
            return {
              ...a,
              hasDiscount: res.discountRecord.discountAmount > 0,
              discountAmount: res.discountRecord.discountAmount,
              discountType: res.discountRecord.discountType,
              discountValue: res.discountRecord.discountValue,
              discountReason: res.discountRecord.discountReason,
              discountNotes: res.discountRecord.discountNotes,
              originalAmount: baseCost,
              fees: res.discountRecord.finalAmount,
              totalCost: res.discountRecord.finalAmount,
              paidAmount: res.discountRecord.finalAmount,
            };
          }
          return a;
        })
      );

      showToast(`تم تطبيق خصم بقيمة ${formatCurrency(res.discountRecord.discountAmount)} للمريض بنجاح 🏷️`);
      setDiscountModalOpen(false);
    } catch (err) {
      alert('خطأ أثناء حفظ الخصم: ' + err.message);
    } finally {
      setSubmittingDiscount(false);
    }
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
                        {appt.serviceName ? (
                          <span
                            style={{
                              background: '#f0fdfa',
                              color: '#0f766e',
                              border: '1px solid #99f6e4',
                              padding: '2px 8px',
                              borderRadius: '8px',
                              fontSize: '0.74rem',
                              fontWeight: 800,
                            }}
                          >
                            ✨ {appt.serviceName}
                          </span>
                        ) : (
                          <span>📋 {appt.packageName || appt.bookingTypeLabel || 'جلسة علاج طبيعي'}</span>
                        )}
                        {cost > 0 && (
                          <span>
                            💳 {formatCurrency(cost)}
                            {appt.hasDiscount && appt.originalAmount > cost && (
                              <del style={{ marginRight: '4px', color: '#94a3b8', fontSize: '0.74rem' }}>
                                {formatCurrency(appt.originalAmount)}
                              </del>
                            )}
                          </span>
                        )}
                        {appt.hasDiscount && appt.discountAmount > 0 && (
                          <span
                            style={{
                              background: '#dcfce7',
                              color: '#166534',
                              border: '1px solid #86efac',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              fontSize: '0.73rem',
                              fontWeight: 800,
                            }}
                          >
                            🏷️ خصم: -{formatCurrency(appt.discountAmount)} {appt.discountReason ? `(${appt.discountReason})` : ''}
                          </span>
                        )}
                        {(appt.patientPhone || appt.patientMobile) && (
                          <span style={{ direction: 'ltr' }}>
                            📞 {appt.patientPhone || appt.patientMobile}
                          </span>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => handleOpenDiscountModal(appt)}
                        className="btn btn-outline"
                        style={{
                          padding: '7px 11px',
                          fontSize: '0.78rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          color: appt.hasDiscount ? '#15803d' : '#475569',
                          borderColor: appt.hasDiscount ? '#86efac' : '#cbd5e1',
                          background: appt.hasDiscount ? '#f0fdf4' : '#ffffff',
                          fontWeight: 800,
                        }}
                      >
                        <Tag size={13} />
                        <span>{appt.hasDiscount ? 'تعديل الخصم' : 'خصم للمريض'}</span>
                      </button>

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

      {/* MODAL: APPLY OR EDIT PATIENT DISCOUNT FROM SCHEDULE */}
      {discountModalOpen && selectedApptForDiscount && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(6px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            className="mobile-modal-dialog"
            style={{
              background: '#ffffff',
              borderRadius: '20px',
              maxWidth: '520px',
              width: '100%',
              padding: '28px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              maxHeight: '90vh',
              overflowY: 'auto',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '42px', height: '42px', borderRadius: '12px', background: '#dcfce7', color: '#166534', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Tag size={24} />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                    تطبيق / تعديل خصم للمريض 🏷️
                  </h3>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    {selectedApptForDiscount.patientName} • {selectedApptForDiscount.packageName || selectedApptForDiscount.bookingTypeLabel || 'جلسة علاج'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDiscountModalOpen(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveDiscount} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Type Switcher */}
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  طريقة احتساب الخصم
                </label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setModalDiscountType('fixed')}
                    style={{
                      flex: 1,
                      padding: '8px',
                      borderRadius: '10px',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: modalDiscountType === 'fixed' ? '1.5px solid #059669' : '1px solid #cbd5e1',
                      background: modalDiscountType === 'fixed' ? '#059669' : '#ffffff',
                      color: modalDiscountType === 'fixed' ? '#ffffff' : '#475569',
                    }}
                  >
                    مبلغ نقدي ثابت (ج.م)
                  </button>
                  <button
                    type="button"
                    onClick={() => setModalDiscountType('percentage')}
                    style={{
                      flex: 1,
                      padding: '8px',
                      borderRadius: '10px',
                      fontSize: '0.82rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: modalDiscountType === 'percentage' ? '1.5px solid #059669' : '1px solid #cbd5e1',
                      background: modalDiscountType === 'percentage' ? '#059669' : '#ffffff',
                      color: modalDiscountType === 'percentage' ? '#ffffff' : '#475569',
                    }}
                  >
                    نسبة مئوية من السعر (%)
                  </button>
                </div>
              </div>

              {/* Amount / Percentage Input with Quick Chips */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '0.82rem', fontWeight: 800, color: '#334155' }}>
                    {modalDiscountType === 'percentage' ? 'نسبة الخصم (%) *' : 'قيمة الخصم (ج.م) *'}
                  </label>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    {(modalDiscountType === 'percentage'
                      ? [10, 20, 30, 50, 100]
                      : [50, 100, 150, 200, centerSessionPrice || 350]
                    ).map((val) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setModalDiscountValue(String(val))}
                        style={{
                          background: modalDiscountValue === String(val) ? '#059669' : '#f1f5f9',
                          color: modalDiscountValue === String(val) ? '#ffffff' : '#334155',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '2px 8px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                        }}
                      >
                        {modalDiscountType === 'percentage' ? `${val}%` : `-${val}`}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="number"
                  min="0"
                  required
                  className="form-input"
                  style={{ fontSize: '1.2rem', fontWeight: 900, color: '#059669' }}
                  value={modalDiscountValue}
                  onChange={(e) => setModalDiscountValue(e.target.value)}
                />
              </div>

              {/* Reason */}
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  سبب الخصم ومبرره المعتمد *
                </label>
                <select
                  className="form-input"
                  value={modalDiscountReason}
                  onChange={(e) => setModalDiscountReason(e.target.value)}
                  style={{ marginBottom: '8px' }}
                >
                  {PATIENT_DISCOUNT_REASONS.map((r, i) => (
                    <option key={i} value={r}>{r}</option>
                  ))}
                </select>

                {modalDiscountReason === 'بند مخصص آخر' && (
                  <input
                    type="text"
                    required
                    placeholder="اكتب سبب الخصم المخصص..."
                    className="form-input"
                    value={modalCustomReason}
                    onChange={(e) => setModalCustomReason(e.target.value)}
                  />
                )}
              </div>

              {/* Authorized By */}
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  المفوّض / صاحب القرار (اختياري)
                </label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="مثال: د. محمد (مدير المركز) أو الاستقبال"
                  value={modalAuthorizedBy}
                  onChange={(e) => setModalAuthorizedBy(e.target.value)}
                />
              </div>

              {/* Notes */}
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 800, color: '#334155', display: 'block', marginBottom: '6px' }}>
                  ملاحظات أو مبرر الحالة (تظهر لمدير المركز في الحسابات)
                </label>
                <textarea
                  rows={2}
                  className="form-input"
                  placeholder="مثال: بناء على فحص الحالة وموافقة الطبيب..."
                  value={modalNotes}
                  onChange={(e) => setModalNotes(e.target.value)}
                />
              </div>

              {/* Live Preview Box */}
              {(() => {
                const base = Number(
                  selectedApptForDiscount.originalAmount ||
                  selectedApptForDiscount.basePrice ||
                  selectedApptForDiscount.totalCost ||
                  selectedApptForDiscount.fees ||
                  centerSessionPrice ||
                  350
                );
                const calc = calculateDiscountValues(base, modalDiscountType, modalDiscountValue);
                return (
                  <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '12px', padding: '12px 16px', fontSize: '0.85rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                      <span style={{ color: '#475569' }}>السعر الأساسي للخدمة:</span>
                      <strong style={{ color: '#0f172a' }}>{formatCurrency(base)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                      <span style={{ color: '#059669', fontWeight: 700 }}>قيمة الخصم المحسوبة:</span>
                      <strong style={{ color: '#059669' }}>-{formatCurrency(calc.discountAmount)} ({calc.ratePercent}%)</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px dashed #86efac', paddingTop: '6px', fontSize: '0.98rem' }}>
                      <span style={{ fontWeight: 800, color: '#166534' }}>المحصل النهائي من المريض:</span>
                      <strong style={{ color: '#166534', fontSize: '1.2rem', fontWeight: 900 }}>{formatCurrency(calc.finalAmount)}</strong>
                    </div>
                  </div>
                );
              })()}

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                <button
                  type="submit"
                  disabled={submittingDiscount}
                  className="btn btn-primary"
                  style={{
                    flex: 1,
                    padding: '12px',
                    borderRadius: '12px',
                    fontWeight: 900,
                    fontSize: '0.95rem',
                    background: 'linear-gradient(135deg, #059669, #10b981)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  {submittingDiscount ? (
                    <span>جارٍ حفظ الخصم...</span>
                  ) : (
                    <>
                      <CheckCircle2 size={18} />
                      <span>اعتماد وحفظ الخصم 🏷️</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setDiscountModalOpen(false)}
                  className="btn btn-outline"
                  style={{ padding: '12px 20px', borderRadius: '12px' }}
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ReceptionLayout>
  );
}

