import React, { useState, useEffect, useMemo } from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useAuth } from '@/context/AuthContext';
import {
  Bell,
  Clock,
  CheckCircle2,
  MessageCircle,
  Inbox,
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
import { format12h, getStatusInfo } from '@/lib/utils';
import { sendOrOpenWhatsAppNotification } from '@/lib/wapilot';

export default function ReceptionNotificationsPage() {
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
      await updateDoc(doc(db, 'appointments', item.id), updates).catch(() => {});
      await updateDoc(doc(db, 'sessions', item.id), updates).catch(() => {});

      setNotifications((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, ...updates } : n))
      );
      showToast(`تم تأكيد حجز المريض "${item.patientName}" وإشعار الأخصائي`);

      if (item.patientPhone || item.patientMobile) {
        const msg = `مرحباً ${item.patientName}، تم تأكيد حجز موعدك في ${centerName} بتاريخ ${item.date} الساعة ${format12h(item.time)} مع ${item.doctorName || 'الأخصائي المعالج'}.`;
        sendOrOpenWhatsAppNotification(item.patientPhone || item.patientMobile, msg, false).catch(
          () => {}
        );
      }
    } catch (_) {}
  };

  return (
    <ReceptionLayout
      title="الحجوزات المعلقة وتنبيهات الاستقبال"
      subtitle="مراجعة وتأكيد الحجوزات الواردة من تطبيق المرضى أو الموقع الإلكتروني"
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

      <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
        {/* Segmented Control (Same as Shafy Assistant NotificationsScreen) */}
        <div
          className="glass-panel"
          style={{
            padding: '8px',
            display: 'inline-flex',
            gap: '8px',
            alignSelf: 'flex-start',
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={`btn ${activeTab === 'pending' ? 'btn-primary' : 'btn-outline'}`}
            style={{ padding: '8px 18px', fontSize: '0.84rem' }}
          >
            <span>قيد الانتظار ({pendingList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('all')}
            className={`btn ${activeTab === 'all' ? 'btn-primary' : 'btn-outline'}`}
            style={{ padding: '8px 18px', fontSize: '0.84rem' }}
          >
            <span>كل التنبيهات ({notifications.length})</span>
          </button>
        </div>

        <div className="glass-panel" style={{ padding: '22px' }}>
          {loading ? (
            <div style={{ padding: '44px', textAlign: 'center', color: '#64748b', fontWeight: 700 }}>
              جاري تحميل التنبيهات...
            </div>
          ) : displayed.length === 0 ? (
            <div style={{ padding: '48px', textAlign: 'center' }}>
              <Inbox size={46} color="#cbd5e1" style={{ margin: '0 auto 12px' }} />
              <h4 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0f172a' }}>
                {activeTab === 'pending' ? 'لا توجد حجوزات معلقة حالياً' : 'لا توجد تنبيهات بعد'}
              </h4>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {displayed.map((item) => {
                const st = getStatusInfo(item.status);
                const isPending = !item.status || item.status === 'pending';
                return (
                  <div
                    key={item.id}
                    style={{
                      padding: '16px 18px',
                      borderRadius: '14px',
                      border: `1.5px solid ${st.border}`,
                      background: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div
                        style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '12px',
                          background: st.bg,
                          color: st.text,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        {isPending ? <Clock size={20} /> : <CheckCircle2 size={20} />}
                      </div>
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <strong style={{ fontSize: '0.98rem', color: '#0f172a' }}>
                            {item.patientName || 'مريض'}
                          </strong>
                          <span
                            style={{
                              padding: '2px 9px',
                              borderRadius: '999px',
                              background: st.bg,
                              color: st.text,
                              fontSize: '0.72rem',
                              fontWeight: 800,
                            }}
                          >
                            {st.label}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 700, marginTop: '4px' }}>
                          👨‍⚕️ {item.doctorName || 'أخصائي المركز'} • 📅 {item.date} • ⏰{' '}
                          {format12h(item.time)}
                        </div>
                      </div>
                    </div>

                    {isPending && (
                      <button
                        type="button"
                        onClick={() => handleConfirmBooking(item)}
                        className="btn btn-primary"
                        style={{ padding: '8px 16px', fontSize: '0.8rem' }}
                      >
                        <CheckCircle2 size={15} />
                        <span>تأكيد الموعد وإبلاغ المريض</span>
                      </button>
                    )}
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

