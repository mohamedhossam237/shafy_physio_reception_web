import React, { useState, useEffect, useMemo } from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import ExerciseLibraryView from '@/components/exercises/ExerciseLibraryView';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/router';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs, limit } from 'firebase/firestore';

export default function ReceptionExercisesPage() {
  const router = useRouter();
  const { patientId, name, phone, diagnosis } = router.query;
  const { user, profile, centerId, centerName } = useAuth();
  const [patientsList, setPatientsList] = useState([]);

  const initialPatient = useMemo(() => {
    if (patientId || name || phone) {
      return {
        id: patientId || null,
        name: name || '',
        name_ar: name || '',
        phone: phone || '',
        diagnosis: diagnosis || '',
      };
    }
    return null;
  }, [patientId, name, phone, diagnosis]);

  useEffect(() => {
    let active = true;
    const loadPatients = async () => {
      try {
        let q1;
        if (centerId) {
          q1 = query(
            collection(db, 'patients'),
            where('center_id', '==', centerId),
            limit(100)
          );
        } else {
          q1 = query(collection(db, 'patients'), limit(100));
        }
        const snap = await getDocs(q1);
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));

        if (active) {
          if (list.length === 0 && centerId) {
            const fallbackSnap = await getDocs(query(collection(db, 'patients'), limit(50)));
            setPatientsList(fallbackSnap.docs.map((d) => ({ id: d.id, ...d.data() })));
          } else {
            setPatientsList(list);
          }
        }
      } catch (err) {
        console.warn('Could not load center patients for reception exercises page:', err);
      }
    };

    loadPatients();
    return () => {
      active = false;
    };
  }, [centerId]);

  return (
    <ReceptionLayout>
      <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '8px' }}>
        <ExerciseLibraryView
          initialPatient={initialPatient}
          patientsList={patientsList}
          currentDoctorName={profile?.name_ar || profile?.name || 'موظف الاستقبال والتأهيل'}
          currentDoctorUid={user?.uid || ''}
          centerName={centerName || 'مركز التأهيل والعلاج الطبيعي'}
          centerId={centerId || ''}
        />
      </div>
    </ReceptionLayout>
  );
}
