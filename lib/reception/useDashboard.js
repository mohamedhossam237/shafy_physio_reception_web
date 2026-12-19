import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { collection, query, where, getDocs, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { isUnpaidAbsence } from './attendance';
import { formatCurrency, getTodayString, format12h } from '../utils';
import { buildStatusWhatsAppMessage, sendOrOpenWhatsAppNotification, WHATSAPP_NOTIFIED_STATUSES } from '../wapilot';
import { FOLLOW_UP_STATUSES, schedule3DayFollowUp } from './followUp';
import { notify } from '../receptionPlatform';
import { mergeLinkedVisits, updateVisitRecords } from './visits';

export function useDashboard({ allowWhatsAppFallback = false } = {}) {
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
          map.set(`${d.ref.parent.id}/${d.id}`, { ...d.data(), id: d.id, recordCollection: d.ref.parent.id });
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
          const key = `appointments/${d.id}`;
          if (!map.has(key)) {
            map.set(key, { ...d.data(), id: d.id, recordCollection: 'appointments' });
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

      const sorted = mergeLinkedVisits(strictlyLinked).sort((a, b) =>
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
      .filter((a) => a.status !== 'cancelled' && !isUnpaidAbsence(a))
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

      await updateVisitRecords(appt, updates);

      setAppointments((prev) =>
        prev.map((a) => (a.id === appt.id ? { ...a, ...updates } : a))
      );

      const statusLabels = {
        confirmed: 'مؤكد',
        arrived: 'وصل للاستقبال وفي انتظار الدخول',
        in_progress: 'بدأت الجلسة داخل الغرفة العلاجية',
        completed: 'مكتمل',
        cancelled: 'ملغي',
        no_show: 'متغيب',
      };

      showToast(
        `تم تحديث حالة موعد "${appt.patientName}" إلى: ${statusLabels[newStatus] || newStatus}`
      );

      // Same as the Shafy assistant app: tell the patient on WhatsApp (WAPilot, with
      // a manual WhatsApp fallback) and schedule the 3-day follow-up check-in.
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
    } catch (err) {
      console.error('Error updating status:', err);
      notify('تعذّر تحديث حالة الموعد. حاول مرة أخرى.');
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
    e?.preventDefault();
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

      await updateVisitRecords(receiptModalItem, updates);

      setAppointments((prev) =>
        prev.map((a) => (a.id === receiptModalItem.id ? { ...a, ...updates } : a))
      );
      setReceiptModalItem((prev) => ({ ...prev, ...updates }));
      showToast(`تم تحصيل ${formatCurrency(amount)} وتوجيه المريض إلى ${assignedRoomModal}`);
    } catch (err) {
      console.error('Error saving payment:', err);
      notify('تعذّر حفظ التحصيل. حاول مرة أخرى.');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSendWhatsAppManual = async (appt) => {
    const phone = appt.patientPhone || appt.patientMobile;
    if (!phone) {
      notify('لا يوجد رقم هاتف مسجل لهذا المريض');
      return;
    }
    const msg =
      `مرحباً ${appt.patientName || ''} 👋\n` +
      `نذكركم بموعد جلستكم اليوم في *${centerName}*\n` +
      `👨‍⚕️ الأخصائي: *${appt.doctorName || 'أخصائي المركز'}*\n` +
      `⏰ الموعد: *${format12h(appt.time)}*\n` +
      `نسعد بتشريفكم 🌿`;

    try {
      const res = await sendOrOpenWhatsAppNotification(phone, msg, true);
      if (res.sentViaApi) showToast(`تم إرسال تذكير واتساب تلقائي للمريض "${appt.patientName}" عبر WAPilot`);
      if (res.skipped) notify('رقم الهاتف المسجل غير صالح لإرسال واتساب.');
    } catch {
      notify('تعذّر فتح واتساب على هذا الجهاز.');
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

  const activeDevicesInUse = centerDevices.filter((d) => d.status === 'in_use').length;

  return {
    profile,
    centerName,
    centerDoctors,
    centerRooms,
    loading,
    selectedDoctorFilter,
    setSelectedDoctorFilter,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    toastMsg,
    receiptModalItem,
    setReceiptModalItem,
    paymentAmount,
    setPaymentAmount,
    paymentMethod,
    setPaymentMethod,
    assignedRoomModal,
    setAssignedRoomModal,
    savingAction,
    loadTodayAppointments,
    stats,
    filteredAppointments,
    handleQuickStatusUpdate,
    handleOpenReceiptModal,
    handleSavePaymentAndCheckIn,
    handleSendWhatsAppManual,
    handleScheduleFollowUp,
    activeDevicesInUse,
  };
}
