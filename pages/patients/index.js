import React, { useState, useEffect, useMemo } from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import {
  Users,
  UserPlus,
  Search,
  Phone,
  Package,
  CalendarPlus,
  CheckCircle2,
  X,
  Dumbbell,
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
import { formatCurrency } from '@/lib/utils';

export default function ReceptionPatientsPage() {
  const { user, centerId, centerDoctors, centerPackages } = useAuth();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Quick Package Assignment Modal
  const [assignModalPatient, setAssignModalPatient] = useState(null);
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [savingPkg, setSavingPkg] = useState(false);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const loadPatients = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const map = new Map();
      if (centerId) {
        const [snapC1, snapC2] = await Promise.all([
          getDocs(query(collection(db, 'patients'), where('centerId', '==', centerId), limit(150))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'patients'), where('center_id', '==', centerId), limit(150))).catch(() => ({ docs: [] })),
        ]);
        [...snapC1.docs, ...snapC2.docs].forEach((d) => map.set(d.id, { id: d.id, ...d.data() }));
      }

      const docIds = centerDoctors.map((d) => d.uid || d.id).filter(Boolean);
      for (const dId of docIds.slice(0, 10)) {
        const [s1, s2] = await Promise.all([
          getDocs(
            query(collection(db, 'patients'), where('registeredBy', '==', dId), limit(80))
          ).catch(() => ({ docs: [] })),
          getDocs(
            query(
              collection(db, 'patients'),
              where('associatedDoctors', 'array-contains', dId),
              limit(80)
            )
          ).catch(() => ({ docs: [] })),
        ]);
        [...s1.docs, ...s2.docs].forEach((d) => {
          if (!map.has(d.id)) map.set(d.id, { id: d.id, ...d.data() });
        });
      }

      const strictlyLinked = Array.from(map.values()).filter((p) => {
        if (!centerId) return true;
        if (p.centerId && p.centerId !== centerId) return false;
        if (p.center_id && p.center_id !== centerId) return false;
        const matchesCenter = p.centerId === centerId || p.center_id === centerId;
        const matchesDoc = docIds.length > 0 && (
          docIds.includes(p.registeredBy) ||
          (Array.isArray(p.associatedDoctors) && p.associatedDoctors.some((id) => docIds.includes(id)))
        );
        return matchesCenter || matchesDoc;
      });

      const sorted = strictlyLinked.sort((a, b) =>
        String(a.name || a.patientName || '').localeCompare(String(b.name || b.patientName || ''))
      );
      setPatients(sorted);
    } catch (err) {
      console.error('Error loading patients:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPatients();
  }, [user, centerId, centerDoctors.length]);

  const filtered = useMemo(() => {
    if (!search.trim()) return patients;
    const q = search.toLowerCase();
    return patients.filter(
      (p) =>
        (p.name || p.patientName || '').toLowerCase().includes(q) ||
        (p.phone || p.mobile || '').includes(q)
    );
  }, [patients, search]);

  const handleOpenAssignPackage = (patient) => {
    setAssignModalPatient(patient);
    setSelectedPkgId(patient.packageId || centerPackages[0]?.id || '');
  };

  const handleSavePackageAssignment = async (e) => {
    e.preventDefault();
    if (!assignModalPatient || !selectedPkgId) return;
    setSavingPkg(true);
    try {
      const pkg = centerPackages.find((p) => p.id === selectedPkgId);
      if (!pkg) return;

      const updates = {
        packageId: pkg.id,
        packageName: pkg.name,
        packagePrice: Number(pkg.price || 0),
        totalSessions: Number(pkg.sessionsCount || 1),
        completedSessions: 0,
        remainingSessions: Number(pkg.sessionsCount || 1),
        packageStatus: 'active',
        updatedAt: serverTimestamp(),
      };

      await updateDoc(doc(db, 'patients', assignModalPatient.id), updates);
      setPatients((prev) =>
        prev.map((p) => (p.id === assignModalPatient.id ? { ...p, ...updates } : p))
      );
      setAssignModalPatient(null);
      showToast(`تم تفعيل "${pkg.name}" للمريض بنجاح`);
    } catch (err) {
      console.error('Error assigning package:', err);
    } finally {
      setSavingPkg(false);
    }
  };

  const handleDeductPackageSession = async (patient) => {
    const totalS = Number(patient.totalSessions || 0);
    const compS = Number(patient.completedSessions || 0);
    const remS =
      patient.remainingSessions !== undefined
        ? Number(patient.remainingSessions)
        : Math.max(0, totalS - compS);
    if (remS <= 0) return;

    try {
      const nextComp = compS + 1;
      const nextRem = Math.max(0, remS - 1);
      const updates = {
        completedSessions: nextComp,
        remainingSessions: nextRem,
        packageStatus: nextRem === 0 ? 'completed' : 'active',
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'patients', patient.id), updates);
      setPatients((prev) =>
        prev.map((p) => (p.id === patient.id ? { ...p, ...updates } : p))
      );
      showToast(
        `تم تسجيل حضور جلسة للمريض "${patient.name || patient.patientName}" (المتبقي: ${nextRem} جلسة)`
      );
    } catch (err) {
      console.error('Error deducting session:', err);
    }
  };

  return (
    <ReceptionLayout
      title="سجل مرضى المركز وإدارة باقات التأهيل"
      subtitle="البحث بالاسم أو الهاتف، متابعة رصيد جلسات الباقات، وتخصيص باقات جديدة من الاستقبال"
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
        {/* Search & Add Bar */}
        <div
          className="glass-panel"
          style={{
            padding: '18px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '14px',
          }}
        >
          <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '460px' }}>
            <Search
              size={18}
              color="#94a3b8"
              style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="form-input"
              placeholder="ابحث باسم المريض أو رقم الهاتف..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ paddingRight: '42px' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#475569' }}>
              إجمالي المرضى: <strong style={{ color: '#5b21b6' }}>{filtered.length}</strong>
            </span>
            <Link href="/patients/new" className="btn btn-primary">
              <UserPlus size={18} />
              <span>إضافة مريض جديد</span>
            </Link>
          </div>
        </div>

        {/* Patients Grid */}
        {loading ? (
          <div className="glass-panel" style={{ padding: '44px', textAlign: 'center', color: '#64748b', fontWeight: 700 }}>
            جاري تحميل قائمة مرضى المركز...
          </div>
        ) : filtered.length === 0 ? (
          <div className="glass-panel" style={{ padding: '48px', textAlign: 'center' }}>
            <Users size={44} color="#cbd5e1" style={{ margin: '0 auto 12px' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0f172a' }}>
              لا يوجد مرضى مطابقون للبحث
            </h3>
            <p style={{ fontSize: '0.84rem', color: '#64748b', marginTop: '6px', marginBottom: '16px' }}>
              يمكنك تسجيل ملف مريض جديد وربطه بالأخصائي المعالج الآن.
            </p>
            <Link href="/patients/new" className="btn btn-primary">
              <UserPlus size={18} />
              <span>تسجيل مريض جديد</span>
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
              gap: '16px',
            }}
          >
            {filtered.map((p) => {
              const totalS = Number(p.totalSessions || 0);
              const compS = Number(p.completedSessions || 0);
              const remS =
                p.remainingSessions !== undefined
                  ? Number(p.remainingSessions)
                  : Math.max(0, totalS - compS);

              return (
                <div
                  key={p.id}
                  className="glass-panel"
                  style={{
                    padding: '20px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '14px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
                      <div
                        style={{
                          width: '46px',
                          height: '46px',
                          borderRadius: '14px',
                          background: 'linear-gradient(135deg, #7c3aed, #5b21b6)',
                          color: '#ffffff',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 900,
                          fontSize: '1.1rem',
                          flexShrink: 0,
                        }}
                      >
                        {(p.name || p.patientName || 'P')[0]}
                      </div>
                      <div style={{ flex: 1 }}>
                        <h3 style={{ fontSize: '1.02rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                          {p.name || p.patientName}
                        </h3>
                        <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700, direction: 'ltr', textAlign: 'right' }}>
                          📞 {p.phone || p.mobile || '—'}
                        </div>
                      </div>
                    </div>

                    {/* Package Info */}
                    <div
                      style={{
                        background: p.packageName ? '#f0fdfa' : '#f8fafc',
                        border: `1px solid ${p.packageName ? '#99f6e4' : '#e2e8f0'}`,
                        borderRadius: '12px',
                        padding: '10px 12px',
                        fontSize: '0.8rem',
                      }}
                    >
                      {p.packageName ? (
                        <>
                          <div style={{ fontWeight: 900, color: '#0f766e', marginBottom: '4px' }}>
                            📦 {p.packageName}
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#334155', fontWeight: 800 }}>
                            <span>تم حضور: {compS} ج</span>
                            <span style={{ color: remS > 0 ? '#059669' : '#dc2626' }}>
                              المتبقي: {remS} من {totalS} جلسة
                            </span>
                          </div>
                        </>
                      ) : (
                        <div style={{ color: '#64748b', fontWeight: 700 }}>
                          بدون باقة مفعلة حالياً (جلسات فردية)
                        </div>
                      )}
                    </div>
                  </div>

                  <div
                    style={{
                      paddingTop: '12px',
                      borderTop: '1px solid #f1f5f9',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => handleOpenAssignPackage(p)}
                      className="btn btn-outline"
                      style={{ padding: '7px 12px', fontSize: '0.76rem' }}
                    >
                      <Package size={14} color="#0d9488" />
                      <span>{p.packageName ? 'تغيير / تجديد الباقة' : 'تفعيل باقة تأهيل'}</span>
                    </button>

                    {p.packageName && remS > 0 && (
                      <button
                        type="button"
                        onClick={() => handleDeductPackageSession(p)}
                        className="btn btn-outline"
                        style={{
                          padding: '7px 11px',
                          fontSize: '0.75rem',
                          borderColor: '#86efac',
                          color: '#15803d',
                          background: '#f0fdf4',
                        }}
                      >
                        <CheckCircle2 size={14} />
                        <span>حضور جلسة (-1)</span>
                      </button>
                    )}

                    <Link
                      href={`/exercises?patientId=${encodeURIComponent(p.id)}&name=${encodeURIComponent(p.name || p.name_ar || '')}&phone=${encodeURIComponent(p.phone || p.mobile || '')}&diagnosis=${encodeURIComponent(p.diagnosis || '')}`}
                      className="btn btn-outline"
                      style={{
                        padding: '7px 11px',
                        fontSize: '0.75rem',
                        borderColor: '#99f6e4',
                        color: '#0f766e',
                        background: '#f0fdfa',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                      title="إرسال تمارين منزلية عبر واتساب"
                    >
                      <Dumbbell size={14} color="#0d9488" />
                      <span>تمارين واتساب</span>
                    </Link>

                    <Link
                      href={`/appointments/new?patientId=${encodeURIComponent(p.id)}`}
                      className="btn btn-primary"
                      style={{ padding: '7px 14px', fontSize: '0.76rem' }}
                    >
                      <CalendarPlus size={14} />
                      <span>حجز جلسة</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Assign Package Modal */}
      {assignModalPatient && (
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
              maxWidth: '500px',
              padding: '24px',
              background: '#ffffff',
              borderRadius: '20px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <h3 style={{ fontSize: '1.1rem', fontWeight: 900, margin: 0 }}>
                تفعيل باقة تأهيل للمريض: {assignModalPatient.name || assignModalPatient.patientName}
              </h3>
              <button
                type="button"
                onClick={() => setAssignModalPatient(null)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '7px', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePackageAssignment} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">اختر الباقة من باقات المركز:</label>
                <select
                  className="form-input"
                  value={selectedPkgId}
                  onChange={(e) => setSelectedPkgId(e.target.value)}
                >
                  {centerPackages
                    .filter((pkg) => pkg.status !== 'inactive')
                    .map((pkg) => (
                      <option key={pkg.id} value={pkg.id}>
                        {pkg.name} ({pkg.sessionsCount} جلسة — {formatCurrency(pkg.price)})
                      </option>
                    ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setAssignModalPatient(null)}
                >
                  إلغاء
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingPkg}>
                  {savingPkg ? 'جاري التفعيل...' : 'تفعيل الباقة وحفظ الرصيد'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ReceptionLayout>
  );
}

