import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { CheckCircle2, Dumbbell, HeartPulse, Sparkles, CalendarDays, Activity } from 'lucide-react';
import { doc, getDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useToast } from '@/components/common/ToastProvider';

export default function PatientPortalPage() {
  const router = useRouter();
  const { id } = router.query;
  const toast = useToast();

  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [homePain, setHomePain] = useState(3);
  const [homeNote, setHomeNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkedInToday, setCheckedInToday] = useState(false);

  useEffect(() => {
    let active = true;
    if (!id) return;

    async function loadPortalData() {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, 'patients', String(id)));
        if (!active) return;
        if (snap.exists()) {
          const data = { id: snap.id, ...snap.data() };
          setPatient(data);
          const today = new Date().toISOString().slice(0, 10);
          const logs = Array.isArray(data.homeAdherenceLogs) ? data.homeAdherenceLogs : [];
          if (logs.some((l) => String(l.date || '').slice(0, 10) === today)) {
            setCheckedInToday(true);
          }
        }
      } catch (err) {
        console.warn('Error loading patient portal:', err);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadPortalData();
    return () => { active = false; };
  }, [id]);

  const handleCompleteToday = async () => {
    if (!patient?.id) return;
    setSubmitting(true);
    const entry = {
      id: `adh_${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      createdAt: new Date().toISOString(),
      homePain: Number(homePain),
      note: homeNote.trim(),
    };
    try {
      await updateDoc(doc(db, 'patients', patient.id), {
        homeAdherenceLogs: arrayUnion(entry),
      });
      setPatient((prev) => ({
        ...prev,
        homeAdherenceLogs: [...(prev?.homeAdherenceLogs || []), entry],
      }));
      setCheckedInToday(true);
      setHomeNote('');
      toast.success('أحسنت! تم تسجيل إنجاز تمارين اليوم وإرساله لمركز التأهيل 🎉');
    } catch {
      toast.error('تعذر حفظ التسجيل حالياً — يرجى المحاولة مرة أخرى');
    } finally {
      setSubmitting(false);
    }
  };

  const latestSession = Array.isArray(patient?.sessionsProgress) ? patient.sessionsProgress[0] : null;
  const totalCheckIns = Array.isArray(patient?.homeAdherenceLogs) ? patient.homeAdherenceLogs.length : 0;

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(180deg, #f5f3ff 0%, #f8fafc 45%)', padding: '20px 14px 48px', direction: 'rtl' }}>
      <Head>
        <title>بوابة التمارين المنزلية | شافي للتأهيل</title>
      </Head>

      <div style={{ maxWidth: '560px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        <div style={{ background: 'linear-gradient(135deg, #4c1d95, #7c3aed)', color: '#ffffff', borderRadius: '22px', padding: '22px', boxShadow: '0 12px 30px rgba(124, 58, 237, 0.25)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.78rem', fontWeight: 800, opacity: 0.9, marginBottom: '6px' }}>
            <Sparkles size={15} />
            <span>بوابة المريض للتمارين المنزلية — شافي للتأهيل</span>
          </div>
          {loading ? (
            <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>جارٍ تحميل برنامجك التأهيلي...</div>
          ) : !patient ? (
            <div style={{ fontSize: '1rem', fontWeight: 800 }}>لم يتم العثور على ملف المريض المطلوب.</div>
          ) : (
            <>
              <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 900 }}>أهلاً بك يا أ/ {patient.name || patient.name_ar} 👋</h1>
              <div style={{ fontSize: '0.84rem', opacity: 0.92, marginTop: '4px', fontWeight: 700 }}>
                {patient.diagnosis || patient.injury || 'برنامج العلاج الطبيعي والتأهيل الحركي'}
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '14px' }}>
                <span style={{ background: 'rgba(255,255,255,0.2)', padding: '5px 11px', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 800 }}>
                  🏅 أيام الالتزام المنزلي: {totalCheckIns}
                </span>
                {patient.completedSessions !== undefined && (
                  <span style={{ background: 'rgba(255,255,255,0.2)', padding: '5px 11px', borderRadius: '999px', fontSize: '0.76rem', fontWeight: 800 }}>
                    📅 جلسات المركز: {patient.completedSessions}
                  </span>
                )}
              </div>
            </>
          )}
        </div>

        {patient && (
          <>
            <div style={{ background: '#ffffff', borderRadius: '20px', padding: '20px', border: '1.5px solid #ddd6fe', boxShadow: '0 4px 16px rgba(15,23,42,0.05)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 900, fontSize: '1rem', color: '#0f172a', marginBottom: '12px' }}>
                <HeartPulse size={19} color="#7c3aed" />
                <span>تسجيل التزامك اليومي</span>
              </div>

              {checkedInToday ? (
                <div style={{ padding: '16px', borderRadius: '14px', background: '#ecfdf5', border: '1px solid #6ee7b7', color: '#065f46', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <CheckCircle2 size={24} color="#059669" />
                  <div>
                    <div>رائع! تم تسجيل إتمامك لتمارين اليوم بنجاح 🎉</div>
                    <div style={{ fontSize: '0.76rem', opacity: 0.85, marginTop: '2px' }}>تم إرسال التزامك لملفك بالمركز تلقائياً.</div>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', fontWeight: 800, color: '#334155', marginBottom: '6px' }}>
                      <span>مستوى الألم اليوم:</span>
                      <strong style={{ color: '#5b21b6' }}>{homePain} / 10</strong>
                    </label>
                    <input type="range" min="0" max="10" value={homePain} onChange={(e) => setHomePain(Number(e.target.value))} style={{ width: '100%', accentColor: '#7c3aed' }} />
                  </div>
                  <input
                    type="text"
                    value={homeNote}
                    onChange={(e) => setHomeNote(e.target.value)}
                    placeholder="ملاحظة اختيارية لدكتورك..."
                    style={{ padding: '10px 12px', borderRadius: '12px', border: '1px solid #cbd5e1', fontSize: '0.84rem', fontFamily: 'inherit' }}
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleCompleteToday}
                    style={{ width: '100%', padding: '13px', borderRadius: '14px', border: 'none', background: '#7c3aed', color: '#ffffff', fontWeight: 900, fontSize: '0.95rem', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', fontFamily: 'inherit' }}
                  >
                    <CheckCircle2 size={19} />
                    <span>{submitting ? 'جارٍ الحفظ...' : 'أتممت تمارين اليوم ✅'}</span>
                  </button>
                </div>
              )}
            </div>

            <div style={{ background: '#ffffff', borderRadius: '20px', padding: '20px', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 900, fontSize: '0.98rem', color: '#0f172a', marginBottom: '12px' }}>
                <Dumbbell size={18} color="#7c3aed" />
                <span>التمارين والنصائح المنزلية</span>
              </div>
              <div style={{ padding: '12px', borderRadius: '12px', background: '#f8fafc', fontSize: '0.84rem', lineHeight: 1.7, color: '#334155', fontWeight: 700 }}>
                {latestSession?.exercisesNotes || 'استمر على برنامج التمارين الموصوف لك من أخصائي العلاج الطبيعي.'}
              </div>
              {latestSession?.homeAdvices && (
                <div style={{ marginTop: '10px', padding: '12px', borderRadius: '12px', background: '#fffbeb', border: '1px solid #fde68a', color: '#92400e', fontSize: '0.82rem', fontWeight: 800 }}>
                  💡 {latestSession.homeAdvices}
                </div>
              )}
            </div>

            {Array.isArray(patient.homeAdherenceLogs) && patient.homeAdherenceLogs.length > 0 && (
              <div style={{ background: '#ffffff', borderRadius: '20px', padding: '18px', border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 900, fontSize: '0.9rem', color: '#0f172a', marginBottom: '10px' }}>
                  <CalendarDays size={16} color="#7c3aed" />
                  <span>سجل إنجازك الأخير</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {[...patient.homeAdherenceLogs].reverse().slice(0, 5).map((log, i) => (
                    <div key={log.id || i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '10px', background: '#f8fafc', fontSize: '0.78rem', fontWeight: 800 }}>
                      <span>✅ {log.date}</span>
                      <span style={{ color: '#5b21b6', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Activity size={13} />
                        الألم: {log.homePain}/10
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
