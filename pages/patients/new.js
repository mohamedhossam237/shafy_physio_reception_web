import React, { useState, useEffect } from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/router';
import {
  UserPlus,
  User,
  Phone,
  Stethoscope,
  Package,
  Info,
  Save,
} from 'lucide-react';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { FAMILY_RELATIONS, formatCurrency } from '@/lib/utils';
import { normalizeEgyptianPhone } from '@/lib/wapilot';

export default function AddNewPatientReceptionPage() {
  const router = useRouter();
  const { user, profile, centerId, centerName, centerDoctors, centerPackages } = useAuth();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('himself');
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [referringDoctor, setReferringDoctor] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('ذكر');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [duplicatePhoneOwner, setDuplicatePhoneOwner] = useState(null);

  useEffect(() => {
    if (centerDoctors.length > 0 && !selectedDoctorId) {
      setSelectedDoctorId(centerDoctors[0].uid || centerDoctors[0].id);
    }
  }, [centerDoctors]);

  const generateRandomPhone = () => {
    let randomPart = '';
    for (let i = 0; i < 8; i++) {
      randomPart += Math.floor(Math.random() * 10).toString();
    }
    setPhone(`000${randomPart}`);
  };

  const handleSavePatient = async (e) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setErrorMsg('يرجى إدخال الاسم بالكامل ورقم الهاتف');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    try {
      const normalizedPhone = normalizeEgyptianPhone(phone.trim());
      const trimmedName = name.trim();
      const targetDocId = selectedDoctorId || profile?.doctorUid || user.uid;

      // Check if phone belongs to another family member (same as Shafy Assistant AddPatientScreen)
      if (relation === 'himself' && !duplicatePhoneOwner) {
        const phoneSnap = await getDocs(
          query(collection(db, 'patients'), where('phone', '==', normalizedPhone))
        ).catch(() => ({ empty: true, docs: [] }));

        if (!phoneSnap.empty) {
          const existingP = phoneSnap.docs[0].data();
          if (
            existingP.name &&
            existingP.name.trim().toLowerCase() !== trimmedName.toLowerCase()
          ) {
            setDuplicatePhoneOwner({ id: phoneSnap.docs[0].id, ...existingP });
            setRelation('son');
            setSubmitting(false);
            setErrorMsg(
              `رقم الهاتف مسجل بالفعل باسم "${existingP.name}". يرجى اختيار صلة القرابة لإضافة المريض كفرد عائلة مرتبط بنفس الرقم، ثم اضغط حفظ مرة أخرى.`
            );
            return;
          }
        }
      }

      const selectedPkg = centerPackages.find((p) => p.id === selectedPackageId);
      const selectedDoc = centerDoctors.find((d) => (d.uid || d.id) === targetDocId);

      const payload = {
        name: trimmedName,
        name_ar: trimmedName,
        phone: normalizedPhone,
        mobile: normalizedPhone,
        age: age ? Number(age) : null,
        gender,
        referringDoctor: referringDoctor.trim() || selectedDoc?.name_ar || 'د/ أحمد فاخر',
        diagnoses: diagnosis.trim() ? [diagnosis.trim()] : [],
        registeredBy: targetDocId,
        registered_by: targetDocId,
        registeredByReceptionist: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        associatedDoctors: [targetDocId],
        centerId: centerId || null,
        center_id: centerId || null,
        centerName: centerName || '',
        preferredLanguage: 'ar',
        ...(relation !== 'himself'
          ? {
              familyRelation: relation,
              linkedTo: duplicatePhoneOwner?.id || null,
            }
          : {}),
        ...(selectedPkg
          ? {
              packageId: selectedPkg.id,
              packageName: selectedPkg.name,
              packagePrice: Number(selectedPkg.price || 0),
              totalSessions: Number(selectedPkg.sessionsCount || 1),
              completedSessions: 0,
              remainingSessions: Number(selectedPkg.sessionsCount || 1),
              packageStatus: 'active',
            }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      await addDoc(collection(db, 'patients'), payload);
      router.push('/patients');
    } catch (err) {
      console.error('Error adding patient:', err);
      setErrorMsg(err.message || 'حدث خطأ أثناء إضافة ملف المريض');
    } finally {
      setSubmitting(false);
    }
  };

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
              <label className="form-label">الاسم بالكامل *</label>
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
              <label className="form-label">التشخيص المبدئي / منطقة التأهيل</label>
              <input
                type="text"
                className="form-input"
                placeholder="مثال: انزلاق غضروفي عنقي / خشونة الركبة..."
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">الطبيب المحول / المشرف</label>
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

