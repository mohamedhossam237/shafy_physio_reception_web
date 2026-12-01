import { useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { usePatients } from './usePatients';

export function useExercisePatients(router) {
  const { patientId, name, phone, diagnosis } = router.query;
  const { user, profile, centerId, centerName } = useAuth();
  const { filtered: patientsList } = usePatients();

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

  return {
    user,
    profile,
    centerId,
    centerName,
    patientsList,
    initialPatient,
  };
}
