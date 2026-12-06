import { createContext, useContext } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCenterNutrition } from './useCenterNutrition';

const NutritionAccess = createContext('disabled');

export function CenterNutritionProvider({ children }) {
  const { user, centerId, loading } = useAuth();
  const status = useCenterNutrition(loading ? null : user?.uid, centerId);
  return <NutritionAccess.Provider value={loading ? 'loading' : status}>{children}</NutritionAccess.Provider>;
}

export const useNutritionAccess = () => useContext(NutritionAccess);
