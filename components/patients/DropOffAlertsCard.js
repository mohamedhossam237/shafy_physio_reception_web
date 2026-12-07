import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { sendOrOpenExerciseProgramWhatsApp } from '@/lib/exerciseService';

export default function DropOffAlertsCard({ centerId, centerName = 'مركز شافي للعلاج الطبيعي' }) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      if (!centerId || !db) {
        setLoading(false);
        return;
      }
      try {
        const [p1, p2, s1, s2] = await Promise.all([
          getDocs(query(collection(db, 'patients'), where('center_id', '==', centerId), limit(120))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'patients'), where('centerId', '==', centerId), limit(120))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'sessions'), where('center_id', '==', centerId), limit(200))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'sessions'), where('centerId', '==', centerId), limit(200))).catch(() => ({ docs: [] })),
        ]);
        if (!active) return;

        const pMap = new Map();
        [...p1.docs, ...p2.docs].forEach((d) => pMap.set(d.id, { id: d.id, ...d.data() }));
        const sMap = new Map();
        [...s1.docs, ...s2.docs].forEach((d) => sMap.set(d.id, { id: d.id, ...d.data() }));

        const lastSessionMap = new Map();
        Array.from(sMap.values()).forEach((s) => {
          const key = s.patientId || s.patientName;
          if (!key) return;
          const ms = s.date ? Date.parse(s.date) : s.createdAt?.seconds ? s.createdAt.seconds * 1000 : 0;
          if (ms && (!lastSessionMap.has(key) || ms > lastSessionMap.get(key))) {
            lastSessionMap.set(key, ms);
          }
        });

        const now = Date.now();
        const TEN_DAYS = 10 * 24 * 60 * 60 * 1000;
        const found = [];

        Array.from(pMap.values()).forEach((p) => {
          const remaining =
            p.remainingSessions !== undefined
              ? Number(p.remainingSessions)
              : Math.max(0, (Number(p.totalSessions) || 0) - (Number(p.completedSessions) || 0));
          const lastMs = lastSessionMap.get(p.id) || lastSessionMap.get(p.name) || 0;

          if (remaining > 0 && lastMs > 0 && now - lastMs > TEN_DAYS) {
            const daysAgo = Math.floor((now - lastMs) / (24 * 60 * 60 * 1000));
            found.push({
              patient: p,
              type: 'drop_off',
              daysAgo,
              remaining,
              label: `منقطع منذ ${daysAgo} يوم • متبقي ${remaining} جلسة`,
            });
          } else if (Number(p.totalSessions) > 0 && remaining > 0 && remaining <= 2) {
            found.push({
              patient: p,
              type: 'low_package',
              remaining,
              label: `قرب انتهاء الباقة • متبقي ${remaining} ${remaining === 1 ? 'جلسة' : 'جلسات'}`,
            });
          }
        });

        found.sort((a, b) => (a.type === 'drop_off' ? -1 : 1) - (b.type === 'drop_off' ? -1 : 1));
        setAlerts(found.slice(0, 6));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [centerId]);

  if (loading || alerts.length === 0) return null;

  return (
    <div
      style={{
        background: '#fffbeb',
        border: '1.5px solid #fcd34d',
        borderRadius: '18px',
        padding: '18px 20px',
        direction: 'rtl',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
        <strong style={{ color: '#92400e', fontSize: '0.98rem' }}>
          🔔 تنبيه الاستقبال: المرضى المعرضون للانقطاع (&gt;10 أيام) وتجديد الباقات ({alerts.length})
        </strong>
        <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#b45309' }}>
          رسالة اطمئنان وحجز فورية عبر واتساب
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
        {alerts.map((item, idx) => {
          const p = item.patient;
          const phone = p.phone || p.mobile || '';
          const name = p.name || p.name_ar || 'المريض';
          return (
            <div
              key={`${p.id}_${idx}`}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '8px',
                background: '#fff',
                border: `1px solid ${item.type === 'drop_off' ? '#fecaca' : '#fde68a'}`,
                borderRadius: '12px',
                padding: '10px 12px',
              }}
            >
              <div>
                <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.86rem' }}>{name}</div>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, color: item.type === 'drop_off' ? '#dc2626' : '#b45309' }}>
                  {item.label}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!phone) return alert('لا يوجد رقم هاتف مسجل لهذا المريض');
                  const msg =
                    item.type === 'drop_off'
                      ? `السلام عليكم أ/ ${name} 🌸\nنطمئن عليكم من استقبال ${centerName}، لاحظنا مرور ${item.daysAgo} يوم منذ آخر جلسة ويتبقى لكم (${item.remaining} جلسة). هل نساعدكم في حجز موعدكم القادم؟`
                      : `السلام عليكم أ/ ${name} 🌸\nنذكركم من استقبال ${centerName} بتبقي ${item.remaining} جلسة في باقتكم الحالية، ويسعدنا عرض باقات التجديد أو الباقة المدمجة (علاج طبيعي + تغذية).`;
                  sendOrOpenExerciseProgramWhatsApp({ phone, message: msg, openFallbackWindow: true });
                }}
                style={{
                  background: '#16a34a',
                  color: '#fff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px 11px',
                  fontSize: '0.74rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                واتساب 📲
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
