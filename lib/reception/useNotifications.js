import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { collection, query, where, getDocs, serverTimestamp, limit } from 'firebase/firestore';
import { db } from '../firebase';
import { format12h } from '../utils';
import { sendOrOpenWhatsAppNotification } from '../wapilot';
import { notify } from '../receptionPlatform';
import { updateVisitRecords } from './visits';
import { schedule3DayFollowUp } from './followUp';

export function useNotifications({ allowWhatsAppFallback = false } = {}) {
  const { user, profile, centerId, centerName, centerDoctors } = useAuth();
  const [activeTab, setActiveTab] = useState('pending');
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const loadNotifications = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const map = new Map();
      if (centerId) {
        const [snapC1, snapC2] = await Promise.all([
          getDocs(query(collection(db, 'appointments'), where('centerId', '==', centerId), limit(100))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'appointments'), where('center_id', '==', centerId), limit(100))).catch(() => ({ docs: [] })),
        ]);
        [...snapC1.docs, ...snapC2.docs].forEach((d) => map.set(d.id, { id: d.id, ...d.data() }));
      }

      const docIds = centerDoctors.map((d) => d.uid || d.id).filter(Boolean);
      for (const dId of docIds.slice(0, 10)) {
        const snapD = await getDocs(
          query(collection(db, 'appointments'), where('doctorId', '==', dId), limit(60))
        ).catch(() => ({ docs: [] }));
        snapD.docs.forEach((d) => {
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
          const matchesDoc = docIds.length > 0 && (docIds.includes(a.doctorId) || docIds.includes(a.doctorUID));
          return matchesCenter || matchesDoc;
        })
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
      setNotifications(list);
    } catch (err) {
      console.error('Error loading notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [user, centerId, centerDoctors.length]);

  const pendingList = useMemo(
    () => notifications.filter((n) => !n.status || n.status === 'pending'),
    [notifications]
  );

  const displayed = activeTab === 'pending' ? pendingList : notifications;

  const handleConfirmBooking = async (item) => {
    try {
      const updates = {
        status: 'confirmed',
        confirmedByReceptionist: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        updatedAt: serverTimestamp(),
      };
      await updateVisitRecords(item, updates);

      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, ...updates } : n))
      );
      showToast(`تم تأكيد حجز المريض "${item.patientName}" وإشعار الأخصائي`);

      if (item.patientPhone || item.patientMobile) {
        const msg = `مرحباً ${item.patientName}، تم تأكيد حجز موعدك في ${centerName} بتاريخ ${item.date} الساعة ${format12h(item.time)} مع ${item.doctorName || 'الأخصائي المعالج'}.`;
        sendOrOpenWhatsAppNotification(item.patientPhone || item.patientMobile, msg, allowWhatsAppFallback).catch(
          () => {}
        );
      }
      schedule3DayFollowUp({ ...item, ...updates }, { centerName }).catch(() => {});
    } catch {
      notify('تعذّر تأكيد الحجز. حاول مرة أخرى.');
    }
  };

  return {
    activeTab,
    setActiveTab,
    notifications,
    loading,
    toastMsg,
    pendingList,
    displayed,
    handleConfirmBooking,
    loadNotifications,
  };
}
