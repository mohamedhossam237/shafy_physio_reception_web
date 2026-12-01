import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { collection, query, where, getDocs, serverTimestamp, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { format12h, formatCurrency, getTodayString } from '../utils';
import { buildStatusWhatsAppMessage, sendOrOpenWhatsAppNotification, WHATSAPP_NOTIFIED_STATUSES } from '../wapilot';
import { FOLLOW_UP_STATUSES, schedule3DayFollowUp } from './followUp';
import { PATIENT_DISCOUNT_REASONS, applyPatientDiscount } from '../discountService';
import { notify } from '../receptionPlatform';
import { findLinkedSessionId, updateVisitRecords } from './visits';

export function useSchedule({ allowWhatsAppFallback = false } = {}) {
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
    if (e) e?.preventDefault();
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
        sessionId: await findLinkedSessionId(selectedApptForDiscount),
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
      notify('خطأ أثناء حفظ الخصم: ' + err.message);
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
      await updateVisitRecords(appt, updates);
      setAppointments((prev) =>
        prev.map((a) => (a.id === appt.id ? { ...a, ...updates } : a))
      );
      showToast(`تم تحديث حالة موعد "${appt.patientName}" بنجاح`);

      const phone = appt.patientPhone || appt.patientMobile;
      if (WHATSAPP_NOTIFIED_STATUSES.includes(newStatus) && phone) {
        const msg = buildStatusWhatsAppMessage({
          patientName: appt.patientName, centerName, date: appt.date,
          time: format12h(appt.time), doctorName: appt.doctorName, status: newStatus,
        });
        sendOrOpenWhatsAppNotification(phone, msg, allowWhatsAppFallback).catch(() => {});
      }
      if (FOLLOW_UP_STATUSES.includes(newStatus)) {
        schedule3DayFollowUp({ ...appt, ...updates }, { centerName }).then((res) => {
          if (res.success && res.updates) {
            setAppointments((prev) => prev.map((a) => (a.id === appt.id ? { ...a, ...res.updates } : a)));
          }
        });
      }
    } catch {
      notify('تعذّر تحديث حالة الموعد. حاول مرة أخرى.');
    }
  };

  const handleScheduleFollowUp = async (appt) => {
    const res = await schedule3DayFollowUp(appt, { centerName, force: true });
    if (res.success) {
      setAppointments((prev) => prev.map((a) => (a.id === appt.id ? { ...a, ...res.updates } : a)));
      showToast(`تمت جدولة رسالة متابعة واتساب لـ "${appt.patientName}" بعد ٣ أيام`);
    } else {
      notify(res.error || 'تعذّر جدولة المتابعة.');
    }
    return res;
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

  return {
    centerName,
    centerDoctors,
    centerSessionPrice,
    loading,
    selectedDate,
    setSelectedDate,
    showAllDates,
    setShowAllDates,
    doctorFilter,
    setDoctorFilter,
    statusFilter,
    setStatusFilter,
    search,
    setSearch,
    toastMsg,
    discountModalOpen,
    setDiscountModalOpen,
    selectedApptForDiscount,
    modalDiscountType,
    setModalDiscountType,
    modalDiscountValue,
    setModalDiscountValue,
    modalDiscountReason,
    setModalDiscountReason,
    modalCustomReason,
    setModalCustomReason,
    modalAuthorizedBy,
    setModalAuthorizedBy,
    modalNotes,
    setModalNotes,
    submittingDiscount,
    handleOpenDiscountModal,
    handleSaveDiscount,
    handleStatusChange,
    handleScheduleFollowUp,
    filtered,
    loadSchedule,
  };
}
