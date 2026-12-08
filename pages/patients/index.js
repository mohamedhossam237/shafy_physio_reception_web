import React from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import Link from 'next/link';
import { Users, UserPlus, Search, Package, CalendarPlus, CheckCircle2, X, Dumbbell, Pencil } from 'lucide-react';
import { MARITAL_STATUSES, formatCurrency } from '@/lib/utils';
import { usePatients } from '@/lib/reception/usePatients';
import { openExecutiveRehabPdfReport } from '@/lib/executiveRehabReportPrint';
import { DictationLabel } from '@/components/common/VoiceDictation';

export default function ReceptionPatientsPage() {
  const {
    centerPackages,
    loading,
    search,
    setSearch,
    toastMsg,
    assignModalPatient,
    setAssignModalPatient,
    selectedPkgId,
    setSelectedPkgId,
    savingPkg,
    filtered,
    handleOpenAssignPackage,
    handleSavePackageAssignment,
    handleDeductPackageSession,
    infoModalPatient,
    setInfoModalPatient,
    infoForm,
    setInfoForm,
    savingInfo,
    handleOpenPersonalInfo,
    handleSavePersonalInfo,
  } = usePatients();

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
                        {(p.age || p.occupation || p.maritalStatus) && (
                          <div style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 700, marginTop: '3px' }}>
                            {[p.age ? `${p.age} سنة` : null, p.occupation, p.maritalStatus].filter(Boolean).join(' • ')}
                          </div>
                        )}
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

                    <button
                      type="button"
                      onClick={() => handleOpenPersonalInfo(p)}
                      className="btn btn-outline"
                      style={{ padding: '7px 12px', fontSize: '0.76rem' }}
                    >
                      <Pencil size={14} color="#7c3aed" />
                      <span>البيانات الشخصية</span>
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

                    <button
                      type="button"
                      onClick={() =>
                        openExecutiveRehabPdfReport({
                          patient: p,
                          centerName: 'مركز شافي للعلاج الطبيعي والتأهيل',
                          doctorName: p.assignedTherapistName || 'الأخصائي المعالج',
                        })
                      }
                      className="btn btn-outline"
                      style={{
                        padding: '7px 11px',
                        fontSize: '0.75rem',
                        borderColor: '#93c5fd',
                        color: '#1d4ed8',
                        background: '#eff6ff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontWeight: 800,
                      }}
                      title="تصدير تقرير PDF موحد للمريض"
                    >
                      <span>📄 PDF موحد</span>
                    </button>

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

      {/* Personal Info Modal */}
      {infoModalPatient && (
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
                البيانات الشخصية للمريض: {infoModalPatient.name || infoModalPatient.patientName}
              </h3>
              <button
                type="button"
                onClick={() => setInfoModalPatient(null)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '10px', padding: '7px', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePersonalInfo} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="form-group">
                <label className="form-label">السن</label>
                <input
                  type="number"
                  min="0"
                  max="120"
                  className="form-input"
                  placeholder="مثال: 38"
                  value={infoForm.age}
                  onChange={(e) => setInfoForm((prev) => ({ ...prev, age: e.target.value }))}
                />
              </div>

              <div className="form-group">
                <DictationLabel
                  value={infoForm.occupation}
                  onChange={(next) => setInfoForm((prev) => ({ ...prev, occupation: next }))}
                >
                  الوظيفة
                </DictationLabel>
                <input
                  type="text"
                  className="form-input"
                  placeholder="مثال: مدرس، مهندس، ربة منزل"
                  value={infoForm.occupation}
                  onChange={(e) => setInfoForm((prev) => ({ ...prev, occupation: e.target.value }))}
                />
              </div>

              <div className="form-group">
                <label className="form-label">الحالة الاجتماعية</label>
                <select
                  className="form-input"
                  value={infoForm.maritalStatus}
                  onChange={(e) => setInfoForm((prev) => ({ ...prev, maritalStatus: e.target.value }))}
                >
                  <option value="">— غير محدد —</option>
                  {MARITAL_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setInfoModalPatient(null)}
                >
                  إلغاء
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingInfo}>
                  {savingInfo ? 'جاري الحفظ...' : 'حفظ البيانات'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </ReceptionLayout>
  );
}

