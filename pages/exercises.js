import React from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import ExerciseLibraryView from '@/components/exercises/ExerciseLibraryView';
import { useRouter } from 'next/router';
import { useExercisePatients } from '@/lib/reception/useExercisePatients';

export default function ReceptionExercisesPage() {
  const router = useRouter();
  const {
    user,
    profile,
    centerId,
    centerName,
    patientsList,
    initialPatient,
  } = useExercisePatients(router);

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
