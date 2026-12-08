import React from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useRouter } from 'next/router';
import { Info, Save } from 'lucide-react';
import { FAMILY_RELATIONS, MARITAL_STATUSES, formatCurrency } from '@/lib/utils';
import { usePatientRegistration } from '@/lib/reception/usePatientRegistration';
import { DictationLabel } from '@/components/common/VoiceDictation';

export default function AddNewPatientReceptionPage() {
  const router = useRouter();
  const {
    centerDoctors,
    centerPackages,
    name,
    setName,
    phone,
    setPhone,
    relation,
    setRelation,
    selectedDoctorId,
    setSelectedDoctorId,
    selectedPackageId,
    setSelectedPackageId,
    referringDoctor,
    setReferringDoctor,
    diagnosis,
    setDiagnosis,
    age,
    setAge,
    gender,
    setGender,
    occupation,
    setOccupation,
    maritalStatus,
    setMaritalStatus,
    submitting,
    errorMsg,
    generateRandomPhone,
    handleSavePatient,
  } = usePatientRegistration(router);

  return (
    <ReceptionLayout
      title="إضافة مريض جديد وإنشاء ملف دائم بالمركز"
      subtitle="يتم مشاركة ملف المريض تلقائياً مع الأخصائي المعالج وإدارة المركز"
    >
      <div style={{ maxWidth: '820px', margin: '0 auto' }}>
        <div
          style={{
            padding: '14px 18px',
            borderRadius: '14px',
            background: '#f5f3ff',
            border: '1px solid #ddd6fe',
            color: '#6d28d9',
            fontWeight: 800,
            fontSize: '0.86rem',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            marginBottom: '20px',
          }}
        >
          <Info size={18} color="#7c3aed" />
          <span>
            يتم ربط ملف المريض فوراً بحساب الأخصائي المعالج وبوابة مدير المركز لتتبع الجلسات والباقات.
          </span>
        </div>

        {errorMsg && (
          <div
            style={{
              padding: '14px 18px',
              borderRadius: '14px',
              background: '#fffbeb',
              border: '1px solid #fde68a',
              color: '#b45309',
              fontWeight: 800,
              fontSize: '0.86rem',
              marginBottom: '18px',
            }}
          >
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={handleSavePatient}
          className="glass-panel"
          style={{ padding: '26px', display: 'flex', flexDirection: 'column', gap: '18px' }}
        >
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div className="form-group">
              <DictationLabel value={name} onChange={setName}>الاسم بالكامل *</DictationLabel>
              <input
                type="text"
                className="form-input"
                placeholder="أدخل اسم المريض بالكامل"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label className="form-label">رقم الهاتف *</label>
                <button
                  type="button"
                  onClick={generateRandomPhone}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#7c3aed',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  + توليد رقم تعريفي بدون هاتف
                </button>
              </div>
              <input
                type="text"
                className="form-input"
                placeholder="01012345678"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                style={{ direction: 'ltr', textAlign: 'right' }}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">صلة القرابة بصاحب الهاتف</label>
              <select
                className="form-input"
                value={relation}
                onChange={(e) => setRelation(e.target.value)}
              >
                {FAMILY_RELATIONS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">السن (اختياري)</label>
              <input
                type="number"
                className="form-input"
                placeholder="مثال: 38"
                value={age}
                onChange={(e) => setAge(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">النوع</label>
              <select
                className="form-input"
                value={gender}
                onChange={(e) => setGender(e.target.value)}
              >
                <option value="ذكر">ذكر</option>
                <option value="أنثى">أنثى</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div className="form-group">
              <DictationLabel value={occupation} onChange={setOccupation}>الوظيفة (اختياري)</DictationLabel>
              <input
                type="text"
                className="form-input"
                placeholder="مثال: مدرس، مهندس، ربة منزل"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">الحالة الاجتماعية (اختياري)</label>
              <select
                className="form-input"
                value={maritalStatus}
                onChange={(e) => setMaritalStatus(e.target.value)}
              >
                <option value="">— غير محدد —</option>
                {MARITAL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">الأخصائي المعالج المسؤول بالمركز</label>
              <select
                className="form-input"
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
              >
                {centerDoctors.map((d) => (
                  <option key={d.uid || d.id} value={d.uid || d.id}>
                    {d.name_ar || d.name} — ({d.specialty_ar || 'علاج طبيعي'})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">الاشتراك في باقة تأهيل (اختياري)</label>
              <select
                className="form-input"
                value={selectedPackageId}
                onChange={(e) => setSelectedPackageId(e.target.value)}
              >
                <option value="">بدون باقة (جلسات منفردة)</option>
                {centerPackages
                  .filter((p) => p.status !== 'inactive')
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sessionsCount} جلسة — {formatCurrency(p.price)})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div className="form-group">
              <DictationLabel value={diagnosis} onChange={setDiagnosis}>التشخيص المبدئي / منطقة التأهيل</DictationLabel>
              <input
                type="text"
                className="form-input"
                placeholder="مثال: انزلاق غضروفي عنقي / خشونة الركبة..."
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
              />
            </div>

            <div className="form-group">
              <DictationLabel value={referringDoctor} onChange={setReferringDoctor}>الطبيب المحول / المشرف</DictationLabel>
              <input
                type="text"
                className="form-input"
                placeholder="مثال: د/ أحمد فاخر"
                value={referringDoctor}
                onChange={(e) => setReferringDoctor(e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => router.back()}
              disabled={submitting}
            >
              إلغاء
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Save size={18} />
              <span>{submitting ? 'جاري الحفظ...' : 'حفظ ملف المريض الدائم'}</span>
            </button>
          </div>
        </form>
      </div>
    </ReceptionLayout>
  );
}

