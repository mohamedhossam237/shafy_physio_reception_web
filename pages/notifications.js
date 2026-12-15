import React from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { Clock, CheckCircle2, Inbox } from 'lucide-react';
import { format12h, getStatusInfo } from '@/lib/utils';
import { useNotifications } from '@/lib/reception/useNotifications';

export default function ReceptionNotificationsPage() {
  const {
    activeTab,
    setActiveTab,
    notifications,
    loading,
    toastMsg,
    pendingList,
    displayed,
    handleConfirmBooking,
  } = useNotifications();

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

