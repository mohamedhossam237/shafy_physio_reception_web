import React from 'react';
import { useRouter } from 'next/router';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import NutritionLibrary from '@/components/nutrition/NutritionLibrary';
import { useNutritionAccess } from '@/lib/centerNutrition';
import { useExercisePatients } from '@/lib/reception/useExercisePatients';

const statusMessages = {
  loading: 'جاري التحقق من خدمات المركز…',
  unavailable: 'تعذّر التحقق من تفعيل الخدمة. تأكد من الاتصال وحاول مرة أخرى.',
  disabled: 'خدمة التغذية وإدارة الوزن غير مفعّلة لهذا المركز.',
};

export default function ReceptionNutritionPage() {
  const router = useRouter();
  const access = useNutritionAccess();
  const {
    user,
    profile,
    centerId,
    centerName,
    patientsList,
    initialPatient,
  } = useExercisePatients(router);

  return (
    <ReceptionLayout title="التغذية العلاجية وإدارة الوزن">
      {access === 'enabled' ? (
        <div style={{ maxWidth: '1440px', margin: '0 auto', padding: '8px' }}>
          <NutritionLibrary
            key={centerId}
            initialPatient={initialPatient}
            patientsList={patientsList}
            currentDoctorName={profile?.name_ar || profile?.name || 'موظف الاستقبال والتأهيل'}
            currentDoctorUid={user?.uid || ''}
            centerName={centerName || 'مركز التأهيل والعلاج الطبيعي'}
            centerId={centerId || ''}
          />
        </div>
      ) : (
        <p role="status" dir="rtl">
          {statusMessages[access]}
        </p>
      )}
    </ReceptionLayout>
  );
}
