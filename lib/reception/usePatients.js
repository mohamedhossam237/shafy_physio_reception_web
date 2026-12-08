import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { collection, query, where, getDocs, doc, updateDoc, runTransaction, serverTimestamp, limit } from 'firebase/firestore';
import { db } from '../firebase';

export function usePatients() {
  const { user, centerId, centerDoctors, centerPackages } = useAuth();
  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  // Quick Package Assignment Modal
  const [assignModalPatient, setAssignModalPatient] = useState(null);
  const [selectedPkgId, setSelectedPkgId] = useState('');
  const [savingPkg, setSavingPkg] = useState(false);

  // Personal Info Modal (age / occupation / marital status)
  const [infoModalPatient, setInfoModalPatient] = useState(null);
  const [infoForm, setInfoForm] = useState({ age: '', occupation: '', maritalStatus: '' });
  const [savingInfo, setSavingInfo] = useState(false);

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
        (p.phone || p.mobile || '').includes(q) ||
        (p.diagnosis || '').toLowerCase().includes(q)
    );
  }, [patients, search]);

  const handleOpenAssignPackage = (patient) => {
    setAssignModalPatient(patient);
    setSelectedPkgId(patient.packageId || centerPackages[0]?.id || '');
  };

  const handleSavePackageAssignment = async (e) => {
    e?.preventDefault();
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

  const handleOpenPersonalInfo = (patient) => {
    setInfoForm({
      age: patient.age ?? '',
      occupation: patient.occupation || '',
      maritalStatus: patient.maritalStatus || '',
    });
    setInfoModalPatient(patient);
  };

  const handleSavePersonalInfo = async (e) => {
    e?.preventDefault();
    if (!infoModalPatient) return;
    const ageNum = infoForm.age === '' ? null : Number(infoForm.age);
    if (ageNum !== null && (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 120)) {
      showToast('يرجى إدخال سن صحيح.');
      return;
    }
    setSavingInfo(true);
    try {
      const updates = {
        age: ageNum,
        occupation: infoForm.occupation.trim() || null,
        maritalStatus: infoForm.maritalStatus || null,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'patients', infoModalPatient.id), updates);
      setPatients((prev) =>
        prev.map((p) => (p.id === infoModalPatient.id ? { ...p, ...updates } : p))
      );
      showToast(`تم حفظ البيانات الشخصية للمريض "${infoModalPatient.name || infoModalPatient.patientName}"`);
      setInfoModalPatient(null);
    } catch (err) {
      console.error('Error saving personal info:', err);
      showToast('تعذّر حفظ البيانات. حاول مرة أخرى.');
    } finally {
      setSavingInfo(false);
    }
  };

  const handleDeductPackageSession = async (patient) => {
    try {
      const ref = doc(db, 'patients', patient.id);
      const updates = await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(ref);
        if (!snapshot.exists()) return null;
        const data = snapshot.data();
        const completedSessions = Number(data.completedSessions || 0);
        const remaining = Number(data.remainingSessions ?? Number(data.totalSessions || 0) - completedSessions);
        if (!Number.isFinite(remaining) || remaining <= 0) return null;
        const next = {
          completedSessions: completedSessions + 1,
          remainingSessions: Math.max(0, remaining - 1),
          packageStatus: remaining <= 1 ? 'completed' : 'active',
          updatedAt: serverTimestamp(),
        };
        transaction.update(ref, next);
        return next;
      });
      if (!updates) {
        showToast('لا توجد جلسات متبقية في الباقة.');
        return;
      }
      setPatients((prev) =>
        prev.map((p) => (p.id === patient.id ? { ...p, ...updates } : p))
      );
      showToast(
        `تم تسجيل حضور جلسة للمريض "${patient.name || patient.patientName}" (المتبقي: ${updates.remainingSessions} جلسة)`
      );
    } catch (err) {
      console.error('Error deducting session:', err);
      showToast('تعذّر خصم الجلسة. حاول مرة أخرى.');
    }
  };

  return {
    patients,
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
    loadPatients,
  };
}
