import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from './firebase';

export function useCenterNutrition(userId, centerId) {
  const key = userId && centerId ? JSON.stringify([userId, centerId]) : null;
  const [access, setAccess] = useState({ key, status: 'loading' });
  if (access.key !== key) setAccess({ key, status: 'loading' });

  useEffect(() => {
    if (!key) return;
    return onSnapshot(doc(db, 'physio_center_features', centerId), { includeMetadataChanges: true }, (snapshot) => {
      const status = snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites
        ? 'unavailable'
        : snapshot.data()?.nutritionEnabled === true ? 'enabled' : 'disabled';
      setAccess({ key, status });
    }, () => setAccess({ key, status: 'unavailable' }));
  }, [key, centerId]);

  if (!key) return 'disabled';
  return access.key === key ? access.status : 'loading';
}
