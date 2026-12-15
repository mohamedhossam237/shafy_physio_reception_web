import React, { useEffect, useMemo, useState } from 'react';
import {
  UserCheck,
  Clock,
  MessageCircle,
  Wallet,
  Printer,
  QrCode,
  Copy,
  CheckCircle2,
  AlertTriangle,
  Share2,
} from 'lucide-react';
import {
  collection,
  getDocs,
  updateDoc,
  doc,
  query,
  where,
  limit,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { getPatientPortalUrl, getQrDataUrl } from '@/lib/patientPortal';
import { useToast } from '@/components/common/ToastProvider';

function print80mmThermalReceipt({ centerName, patientName, amount, paymentMethod, serviceName, receptionistName }) {
  const win = window.open('', '_blank', 'width=360,height=560');
  if (!win) return;
  const nowStr = new Date().toLocaleString('ar-EG');
  win.document.write(`<!doctype html>
  <html lang="ar" dir="rtl">
  <head>
    <meta charset="utf-8" />
    <title>إيصال استلام - ${patientName}</title>
    <style>
      @page { size: 80mm auto; margin: 4mm; }
      body { font-family: 'Cairo', Tahoma, sans-serif; width: 72mm; margin: 0 auto; color: #000; font-size: 12px; }
      .center { text-align: center; }
      .line { border-top: 1px dashed #000; margin: 8px 0; }
      .row { display: flex; justify-content: space-between; margin: 4px 0; font-weight: 700; }
      .big { font-size: 16px; font-weight: 900; }
    </style>
  </head>
  <body>
    <div class="center">
      <div class="big">${centerName}</div>
      <div>إيصال استلام نقدي / جلسة</div>
      <div style="font-size:11px;margin-top:2px;">${nowStr}</div>
    </div>
    <div class="line"></div>
    <div class="row"><span>المريض:</span><span>${patientName}</span></div>
    <div class="row"><span>الخدمة:</span><span>${serviceName}</span></div>
    <div class="row"><span>طريقة الدفع:</span><span>${paymentMethod}</span></div>
    <div class="row"><span>المسؤول:</span><span>${receptionistName}</span></div>
    <div class="line"></div>
    <div class="row big"><span>المبلغ المدفوع:</span><span>${amount} ج.م</span></div>
    <div class="line"></div>
    <div class="center" style="font-size:11px;">نتمنى لكم الشفاء العاجل — شافي للتأهيل</div>
    <script>window.onload = () => window.print();</script>
  </body>
  </html>`);
  win.document.close();
}

export default function ReceptionLiveOpsSuite({
  centerId,
  centerName = 'مركز شافي للعلاج الطبيعي',
  receptionistName = 'الاستقبال',
  appointments = [],
  onRefreshAppointments,
}) {
  const toast = useToast();
  const [activeTab, setActiveTab] = useState('queue'); // queue | reminders | cash | qr
  const [patients, setPatients] = useState([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [selectedQrPatientId, setSelectedQrPatientId] = useState('');

  // Quick 80mm Receipt State
  const [rcPatient, setRcPatient] = useState('');
  const [rcService, setRcService] = useState('جلسة علاج طبيعي وتأهيل');
  const [rcAmount, setRcAmount] = useState('350');
  const [rcMethod, setRcMethod] = useState('كاش (Cash)');

  // Update live waiting timer every 30s
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  // Load center patients for QR Portal & Renewal Radar
  useEffect(() => {
    if (!centerId) return;
    let active = true;
    getDocs(query(collection(db, 'patients'), where('center_id', '==', centerId), limit(60)))
      .then((snap) => {
        if (!active) return;
        const pts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        setPatients(pts);
        if (pts[0]) {
          setSelectedQrPatientId(pts[0].id);
          setRcPatient(pts[0].name || pts[0].name_ar || '');
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [centerId]);

  const handleQuickCheckIn = async (appt) => {
    try {
      await updateDoc(doc(db, 'appointments', appt.id), {
        status: 'waiting',
        checkedInAt: new Date().toISOString(),
      });
      toast.success(`تم تسجيل وصول (${appt.patientName || appt.name}) وإرساله فوراً لطابور الدكتور!`);
      if (onRefreshAppointments) onRefreshAppointments();
    } catch {
      toast.error('تعذر تحديث حالة الوصول حالياً');
    }
  };

  // Shift Cash Closeout Breakdown from today's appointments
  const cashSummary = useMemo(() => {
    const totals = { cash: 0, card: 0, instapay: 0, wallet: 0, total: 0 };
    appointments.forEach((a) => {
      const amt = Number(a.paidAmount || a.amountPaid || a.price || 0);
      if (!amt) return;
      const m = String(a.paymentMethod || 'cash').toLowerCase();
      if (m.includes('card') || m.includes('فيزا')) totals.card += amt;
      else if (m.includes('insta') || m.includes('إنستا')) totals.instapay += amt;
      else if (m.includes('wallet') || m.includes('فودافون') || m.includes('محفظة')) totals.wallet += amt;
      else totals.cash += amt;
      totals.total += amt;
    });
    return totals;
  }, [appointments]);

  // Low-package patients for Renewal Radar
  const renewalPatients = useMemo(() => {
    return patients.filter((p) => {
      const rem = p.remainingSessions !== undefined
        ? Number(p.remainingSessions)
        : Math.max(0, Number(p.totalSessions || 0) - Number(p.completedSessions || 0));
      return Number(p.totalSessions || 0) > 0 && rem > 0 && rem <= 2;
    });
  }, [patients]);

  const qrPatient = patients.find((p) => p.id === selectedQrPatientId);
  const portalUrl = getPatientPortalUrl(selectedQrPatientId);
  const [qrSrc, setQrSrc] = useState('');
  useEffect(() => {
    let cancelled = false;
    if (!portalUrl) {
      setQrSrc('');
      return undefined;
    }
    getQrDataUrl(portalUrl)
      .then((url) => { if (!cancelled) setQrSrc(url); })
      .catch(() => { if (!cancelled) setQrSrc(''); });
    return () => { cancelled = true; };
  }, [portalUrl]);

  const TABS = [
    { id: 'queue', label: 'طابور Check-In الحي', icon: UserCheck },
    { id: 'reminders', label: 'تذكير واتساب وتجديد الباقات', icon: MessageCircle },
    { id: 'cash', label: 'تقفيل الوردية وإيصال 80mm', icon: Wallet },
    { id: 'qr', label: 'QR بوابة المريض المنزلية', icon: QrCode },
  ];

  return (
    <div
      style={{
        background: '#ffffff',
        borderRadius: '20px',
        padding: '18px 20px',
        border: '1.5px solid #ddd6fe',
        boxShadow: '0 6px 20px rgba(124, 58, 237, 0.07)',
        direction: 'rtl',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
        <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 900, color: '#0f172a' }}>
          ⚡ مركز العمليات السريعة للاستقبال (Live Reception Ops)
        </h3>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '7px 12px',
                  borderRadius: '10px',
                  border: active ? '1.5px solid #7c3aed' : '1px solid #e2e8f0',
                  background: active ? '#7c3aed' : '#f8fafc',
                  color: active ? '#ffffff' : '#334155',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  fontFamily: 'inherit',
                }}
              >
                <Icon size={14} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: Live Check-In Queue */}
      {activeTab === 'queue' && (
        <div>
          {appointments.length === 0 ? (
            <div style={{ padding: '18px', textAlign: 'center', background: '#f8fafc', borderRadius: '12px', color: '#64748b', fontWeight: 700, fontSize: '0.84rem' }}>
              لا توجد مواعيد مسجلة اليوم — اضغط «حجز جلسة / كشف» لإضافة موعد جديد.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '10px' }}>
              {appointments.slice(0, 6).map((a) => {
                const isWaiting = String(a.status || '').toLowerCase() === 'waiting';
                const checkedMs = a.checkedInAt ? Date.parse(a.checkedInAt) : null;
                const waitMins = checkedMs ? Math.max(0, Math.floor((nowMs - checkedMs) / 60000)) : 0;
                const delayed = isWaiting && waitMins >= 15;

                return (
                  <div
                    key={a.id}
                    style={{
                      padding: '12px',
                      borderRadius: '14px',
                      background: delayed ? '#fef2f2' : isWaiting ? '#f5f3ff' : '#f8fafc',
                      border: delayed ? '1.5px solid #fca5a5' : isWaiting ? '1.5px solid #c4b5fd' : '1px solid #e2e8f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#0f172a' }}>
                        {a.patientName || a.name || 'مريض'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: delayed ? '#b91c1c' : '#64748b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px' }}>
                        <Clock size={12} />
                        <span>{isWaiting ? `في الانتظار منذ ${waitMins} دقيقة` : (a.time || 'موعد اليوم')}</span>
                      </div>
                    </div>

                    {isWaiting ? (
                      <span style={{ padding: '5px 9px', borderRadius: '8px', background: delayed ? '#dc2626' : '#7c3aed', color: '#fff', fontSize: '0.72rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
                        {delayed ? '⚠️ تأخر الانتظار' : '✓ عند الدكتور'}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleQuickCheckIn(a)}
                        style={{
                          padding: '6px 10px',
                          borderRadius: '9px',
                          border: 'none',
                          background: '#059669',
                          color: '#ffffff',
                          fontSize: '0.75rem',
                          fontWeight: 800,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          fontFamily: 'inherit',
                        }}
                      >
                        وصل (Check-In)
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: WhatsApp Reminders & Renewal Radar */}
      {activeTab === 'reminders' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '14px' }}>
          <div style={{ padding: '14px', borderRadius: '14px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#0f172a', marginBottom: '8px' }}>
              📲 تذكير المواعيد بضغطة واحدة (WhatsApp)
            </div>
            {appointments.slice(0, 4).map((a) => {
              const phone = String(a.patientPhone || a.phone || '').replace(/[^0-9]/g, '');
              const msg = `مرحباً أ/ ${a.patientName || a.name} 🌸 نذكركم بموعد جلستكم في *${centerName}* الساعة ${a.time || 'المحددة'}. يسعدنا تأكيد حضوركم!`;
              return (
                <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 9px', background: '#fff', borderRadius: '9px', border: '1px solid #e2e8f0', marginBottom: '6px', fontSize: '0.78rem' }}>
                  <span style={{ fontWeight: 800 }}>{a.patientName || a.name}</span>
                  <a
                    href={`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ padding: '4px 9px', borderRadius: '7px', background: '#16a34a', color: '#fff', fontWeight: 800, fontSize: '0.72rem', textDecoration: 'none' }}
                  >
                    تذكير واتساب
                  </a>
                </div>
              );
            })}
          </div>

          <div style={{ padding: '14px', borderRadius: '14px', background: '#fffbeb', border: '1px solid #fde68a' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 900, fontSize: '0.86rem', color: '#92400e', marginBottom: '8px' }}>
              <AlertTriangle size={15} color="#d97706" />
              <span>رادار تجديد الباقات ({renewalPatients.length} مرضى)</span>
            </div>
            {renewalPatients.length === 0 ? (
              <div style={{ fontSize: '0.78rem', color: '#92400e', fontWeight: 700 }}>لا يوجد مرضى قرب انتهاء باقتهم حالياً.</div>
            ) : (
              renewalPatients.slice(0, 4).map((p) => {
                const phone = String(p.phone || p.mobile || '').replace(/[^0-9]/g, '');
                const msg = `مرحباً أ/ ${p.name || p.name_ar} 🌸 باقتك الحالية في *${centerName}* أوشكت على الانتهاء، ويسعدنا تجهيز عرض تجديد مميز لاستكمال برنامجك التأهيلي بدون انقطاع!`;
                return (
                  <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 9px', background: '#fff', borderRadius: '9px', border: '1px solid #fde68a', marginBottom: '6px', fontSize: '0.78rem' }}>
                    <span style={{ fontWeight: 800 }}>{p.name || p.name_ar}</span>
                    <a
                      href={`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ padding: '4px 9px', borderRadius: '7px', background: '#d97706', color: '#fff', fontWeight: 800, fontSize: '0.72rem', textDecoration: 'none' }}
                    >
                      عرض تجديد
                    </a>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Shift Cash Closeout + 80mm Thermal Receipt */}
      {activeTab === 'cash' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
          <div style={{ padding: '14px', borderRadius: '14px', background: '#f5f3ff', border: '1px solid #ddd6fe' }}>
            <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#5b21b6', marginBottom: '8px' }}>
              💰 ملخص تقفيل الوردية اليومي
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.78rem', fontWeight: 800 }}>
              <div style={{ background: '#fff', padding: '8px', borderRadius: '9px' }}>كاش: {cashSummary.cash} ج.م</div>
              <div style={{ background: '#fff', padding: '8px', borderRadius: '9px' }}>فيزا: {cashSummary.card} ج.م</div>
              <div style={{ background: '#fff', padding: '8px', borderRadius: '9px' }}>إنستاباي: {cashSummary.instapay} ج.م</div>
              <div style={{ background: '#fff', padding: '8px', borderRadius: '9px' }}>محفظة: {cashSummary.wallet} ج.م</div>
            </div>
            <div style={{ marginTop: '10px', padding: '8px 10px', borderRadius: '9px', background: '#7c3aed', color: '#fff', fontWeight: 900, fontSize: '0.88rem', textAlign: 'center' }}>
              إجمالي تحصيل الوردية: {cashSummary.total} ج.م
            </div>
          </div>

          <div style={{ padding: '14px', borderRadius: '14px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#0f172a', marginBottom: '8px' }}>
              🧾 طباعة إيصال حراري سريع (80mm)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '7px', marginBottom: '8px' }}>
              <input type="text" value={rcPatient} onChange={(e) => setRcPatient(e.target.value)} placeholder="اسم المريض" className="form-input" style={{ fontSize: '0.78rem', padding: '6px 8px', background: '#fff' }} />
              <input type="number" value={rcAmount} onChange={(e) => setRcAmount(e.target.value)} placeholder="المبلغ" className="form-input" style={{ fontSize: '0.78rem', padding: '6px 8px', background: '#fff' }} />
              <input type="text" value={rcService} onChange={(e) => setRcService(e.target.value)} placeholder="الخدمة" className="form-input" style={{ fontSize: '0.78rem', padding: '6px 8px', background: '#fff' }} />
              <select value={rcMethod} onChange={(e) => setRcMethod(e.target.value)} className="form-input" style={{ fontSize: '0.78rem', padding: '6px 8px', background: '#fff' }}>
                <option value="كاش (Cash)">كاش (Cash)</option>
                <option value="فيزا (Card)">فيزا (Card)</option>
                <option value="إنستاباي (InstaPay)">إنستاباي</option>
                <option value="محفظة إلكترونية">محفظة إلكترونية</option>
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!rcPatient.trim()) return toast.warning('أدخل اسم المريض لطباعة الإيصال');
                print80mmThermalReceipt({
                  centerName,
                  patientName: rcPatient.trim(),
                  amount: rcAmount || '0',
                  paymentMethod: rcMethod,
                  serviceName: rcService,
                  receptionistName,
                });
              }}
              style={{ width: '100%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', padding: '8px', borderRadius: '10px', border: 'none', background: '#0f172a', color: '#fff', fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer', fontFamily: 'inherit' }}
            >
              <Printer size={15} />
              <span>طباعة إيصال حراري 80mm</span>
            </button>
          </div>
        </div>
      )}

      {/* TAB 4: Patient Home Portal QR Generator */}
      {activeTab === 'qr' && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap', background: '#f8fafc', padding: '14px', borderRadius: '14px', border: '1px solid #e2e8f0' }}>
          {qrSrc && (
            <img src={qrSrc} alt="Patient QR" className="no-dark-invert" style={{ width: '115px', height: '115px', borderRadius: '10px', border: '3px solid #fff', boxShadow: '0 4px 12px rgba(0,0,0,0.08)' }} />
          )}
          <div style={{ flex: 1, minWidth: '210px' }}>
            <div style={{ fontWeight: 900, fontSize: '0.88rem', color: '#0f172a', marginBottom: '6px' }}>
              📱 كود QR لبوابة التمارين المنزلية للمريض
            </div>
            <select
              value={selectedQrPatientId}
              onChange={(e) => setSelectedQrPatientId(e.target.value)}
              className="form-input"
              style={{ fontSize: '0.8rem', padding: '7px 10px', background: '#fff', marginBottom: '8px' }}
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>{p.name || p.name_ar} ({p.phone || p.mobile || 'بدون هاتف'})</option>
              ))}
            </select>
            {qrPatient && (
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(portalUrl);
                    toast.success(`تم نسخ رابط بوابة المريض (${qrPatient.name || qrPatient.name_ar})`);
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 11px', borderRadius: '8px', border: '1px solid #7c3aed', background: '#fff', color: '#5b21b6', fontWeight: 800, fontSize: '0.76rem', cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  <Copy size={13} />
                  <span>نسخ الرابط</span>
                </button>
                <a
                  href={`https://wa.me/${String(qrPatient.phone || qrPatient.mobile || '').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
                    `مرحباً أ/ ${qrPatient.name || qrPatient.name_ar} 🌸 ده رابط بوابتك الشخصية لتمارين التأهيل المنزلي من *${centerName}*:\n${portalUrl}`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '6px 11px', borderRadius: '8px', background: '#16a34a', color: '#fff', fontWeight: 800, fontSize: '0.76rem', textDecoration: 'none' }}
                >
                  <Share2 size={13} />
                  <span>إرسال واتساب</span>
                </a>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.74rem', fontWeight: 800, color: '#059669' }}>
                  <CheckCircle2 size={13} />
                  <span>جاهز للمسح</span>
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
