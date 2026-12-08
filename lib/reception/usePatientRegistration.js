import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { collection, query, where, getDocs, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { normalizeEgyptianPhone } from '../wapilot';

export function usePatientRegistration(router) {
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
  const [occupation, setOccupation] = useState('');
  const [maritalStatus, setMaritalStatus] = useState('');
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
    e?.preventDefault();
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
        occupation: occupation.trim() || null,
        maritalStatus: maritalStatus || null,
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

  return {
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
  };
}
