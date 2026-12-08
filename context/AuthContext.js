import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut as fbSignOut } from 'firebase/auth';
import { auth, db } from '../lib/firebase';
import { doc, getDoc, collection, query, where, getDocs, limit } from 'firebase/firestore';
import { DEFAULT_PACKAGES, CENTER_ROOMS, DEFAULT_DEVICES, DEFAULT_SERVICES } from '../lib/utils';
import { clearProfileCache, readProfileCache, writeProfileCache } from '../lib/profileCache';

const AuthContext = createContext({
  user: null,
  profile: null,
  centerId: null,
  centerName: null,
  centerLogo: null,
  centerDoctors: [],
  centerPackages: DEFAULT_PACKAGES,
  centerRooms: CENTER_ROOMS,
  centerDevices: DEFAULT_DEVICES,
  centerServices: DEFAULT_SERVICES,
  isReceptionist: false,
  authError: null,
  loading: true,
  login: async (email, pass) => {},
  logout: async () => {},
  refreshCenterData: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children, onLogout }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [centerDoctors, setCenterDoctors] = useState([]);
  const [centerPackages, setCenterPackages] = useState(DEFAULT_PACKAGES);
  const [centerRooms, setCenterRooms] = useState(CENTER_ROOMS);
  const [centerDevices, setCenterDevices] = useState(DEFAULT_DEVICES);
  const [centerServices, setCenterServices] = useState(DEFAULT_SERVICES);
  const [centerSessionPrice, setCenterSessionPrice] = useState(350);
  const [centerAssessmentPrice, setCenterAssessmentPrice] = useState(400);
  const [centerFollowupPrice, setCenterFollowupPrice] = useState(200);
  const [authError, setAuthError] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadCenterDoctorsAndConfig = async (resolvedCenterId, adminOrDoctorUid) => {
    try {
      // 1. Load center configuration (packages, rooms, devices, name, logo)
      let centerData = {};
      if (resolvedCenterId) {
        let cSnap = await getDoc(doc(db, 'physio_centers', resolvedCenterId)).catch(() => null);
        if (!cSnap || !cSnap.exists()) {
          cSnap = await getDoc(doc(db, 'medical_centers', resolvedCenterId)).catch(() => null);
        }
        if (cSnap && cSnap.exists()) {
          centerData = cSnap.data();
          if (Array.isArray(centerData.packages) && centerData.packages.length > 0) {
            setCenterPackages(centerData.packages);
          }
          if (Array.isArray(centerData.rooms) && centerData.rooms.length > 0) {
            setCenterRooms(centerData.rooms);
          }
          if (Array.isArray(centerData.devices) && centerData.devices.length > 0) {
            setCenterDevices(centerData.devices);
          }
          if (Array.isArray(centerData.services)) {
            // physio_centers/{id}.services is the admin's source of truth (even when empty)
            setCenterServices(centerData.services.filter((s) => s && s.id));
          }
          if (centerData.defaultSessionPrice !== undefined || centerData.sessionPrice !== undefined) {
            setCenterSessionPrice(Number(centerData.defaultSessionPrice ?? centerData.sessionPrice ?? 350));
          }
          if (centerData.assessmentPrice !== undefined) {
            setCenterAssessmentPrice(Number(centerData.assessmentPrice ?? 400));
          }
          if (centerData.followupPrice !== undefined) {
            setCenterFollowupPrice(Number(centerData.followupPrice ?? 200));
          }
        }

        // Legacy fallback: only read the center_services collection when the
        // center has never saved a services list (otherwise deleted services reappear)
        if (!Array.isArray(centerData.services)) try {
          const [srvSnap1, srvSnap2] = await Promise.all([
            getDocs(query(collection(db, 'center_services'), where('center_id', '==', resolvedCenterId))).catch(() => ({ docs: [] })),
            getDocs(query(collection(db, 'center_services'), where('centerId', '==', resolvedCenterId))).catch(() => ({ docs: [] })),
          ]);
          const sMap = new Map();
          if (Array.isArray(centerData.services)) {
            centerData.services.forEach((s) => s && s.id && sMap.set(s.id, s));
          }
          [...srvSnap1.docs, ...srvSnap2.docs].forEach((d) => {
            sMap.set(d.id, { id: d.id, ...d.data() });
          });
          if (sMap.size > 0) {
            setCenterServices(Array.from(sMap.values()));
          }
        } catch (_) {}
      }

      // 2. Load all Physiotherapists / Doctors strictly linked to this center
      const docsMap = new Map();
      if (resolvedCenterId) {
        const [s1, s2, s3, s4] = await Promise.all([
          getDocs(query(collection(db, 'physiotherapists'), where('center_id', '==', resolvedCenterId), limit(50))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'doctors'), where('center_id', '==', resolvedCenterId), limit(50))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'physiotherapists'), where('centerId', '==', resolvedCenterId), limit(50))).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, 'doctors'), where('centerId', '==', resolvedCenterId), limit(50))).catch(() => ({ docs: [] })),
        ]);
        [...s1.docs, ...s2.docs, ...s3.docs, ...s4.docs].forEach((d) => {
          docsMap.set(d.id, { id: d.id, uid: d.id, ...d.data() });
        });
      }

      if (docsMap.size === 0 && adminOrDoctorUid) {
        const singleDoc = await getDoc(doc(db, 'doctors', adminOrDoctorUid)).catch(() => null);
        if (singleDoc && singleDoc.exists()) {
          const docData = singleDoc.data();
          if (!resolvedCenterId || docData.center_id === resolvedCenterId || docData.centerId === resolvedCenterId) {
            docsMap.set(singleDoc.id, { id: singleDoc.id, uid: singleDoc.id, ...docData });
          }
        }
      }

      // Strictly set only doctors belonging to this center
      setCenterDoctors(Array.from(docsMap.values()));
      return centerData;
    } catch (err) {
      console.warn('Error loading center doctors & config for reception:', err);
      return {};
    }
  };

  const loadUserProfile = async (u) => {
    try {
      const [recSnap, asstSnap, userSnap, pcSnap] = await Promise.all([
        getDoc(doc(db, 'receptionists', u.uid)).catch(() => ({ exists: () => false })),
        getDoc(doc(db, 'assistants', u.uid)).catch(() => ({ exists: () => false })),
        getDoc(doc(db, 'users', u.uid)).catch(() => ({ exists: () => false })),
        getDoc(doc(db, 'physio_centers', u.uid)).catch(() => ({ exists: () => false })),
      ]);

      const primarySnap = recSnap.exists()
        ? recSnap
        : asstSnap.exists()
          ? asstSnap
          : userSnap.exists()
            ? userSnap
            : pcSnap;

      if (!primarySnap.exists()) {
        await clearProfileCache();
        await fbSignOut(auth);
        setUser(null);
        setProfile(null);
        setAuthError(
          'عفواً، لم يتم العثور على حساب موظف استقبال أو مساعد مسجل لهذا البريد. يرجى مراجعة مدير المركز لإصدار حسابك من قسم (موظفو الاستقبال والمساعدون).'
        );
        return null;
      }

      const data = {
        ...(userSnap.exists() ? userSnap.data() : {}),
        ...(asstSnap.exists() ? asstSnap.data() : {}),
        ...(recSnap.exists() ? recSnap.data() : {}),
      };

      const role = data.role || (recSnap.exists() || asstSnap.exists() ? 'receptionist' : 'user');
      const allowedRoles = [
        'receptionist',
        'assistant',
        'center_assistant',
        'center_reception_assistant',
        'medical_center_admin',
        'center_admin',
        'admin',
        'super_admin',
      ];

      if (!allowedRoles.includes(role) && !data.isReceptionist && !data.isAssistant) {
        await clearProfileCache();
        await fbSignOut(auth);
        setUser(null);
        setProfile(null);
        setAuthError(
          'هذه البوابة مخصصة لموظفي الاستقبال ومساعدي المركز الطبي (Shafy Reception Assistant).'
        );
        return null;
      }

      if (data.status === 'suspended') {
        await clearProfileCache();
        await fbSignOut(auth);
        setUser(null);
        setProfile(null);
        setAuthError('تم إيقاف هذا الحساب مؤقتاً من قِبل إدارة المركز.');
        return null;
      }

      let resolvedCenterId =
        data.center_id ||
        data.centerId ||
        data.clinicId ||
        (role.includes('admin') ? `center_${u.uid}` : null);

      const linkedDoctorUid = data.doctorUid || data.createdBy || null;

      if (!resolvedCenterId && linkedDoctorUid) {
        const dSnap = await getDoc(doc(db, 'users', linkedDoctorUid)).catch(() => null);
        if (dSnap && dSnap.exists()) {
          const dData = dSnap.data();
          resolvedCenterId = dData.center_id || dData.centerId || `center_${linkedDoctorUid}`;
        }
      }

      const centerData = await loadCenterDoctorsAndConfig(resolvedCenterId, linkedDoctorUid);

      const resolvedCenterName =
        centerData.name_ar ||
        centerData.name ||
        centerData.centerName ||
        data.center_name_ar ||
        data.centerName ||
        'مركز شافي للعلاج الطبيعي والتأهيل';

      const resolvedCenterLogo =
        centerData.logoUrl ||
        centerData.center_logo ||
        centerData.centerLogo ||
        data.center_logo ||
        data.logoUrl ||
        null;

      const activeProfile = {
        uid: u.uid,
        email: u.email,
        name: data.name_ar || data.name || u.displayName || 'موظف الاستقبال',
        name_ar: data.name_ar || data.name || u.displayName || 'موظف الاستقبال',
        role,
        assignedDesk: data.assignedDesk || 'مكتب الاستقبال الرئيسي',
        shiftStart: data.shiftStart || '09:00',
        shiftEnd: data.shiftEnd || '17:00',
        center_id: resolvedCenterId,
        centerId: resolvedCenterId,
        center_name_ar: resolvedCenterName,
        center_logo: resolvedCenterLogo,
        doctorUid: linkedDoctorUid,
        permissions: data.permissions || {
          canBookSessions: true,
          canRegisterPatients: true,
          canCollectPayments: true,
          canManageWaitingRoom: true,
          canSendWhatsApp: true,
        },
        ...data,
      };

      setProfile(activeProfile);
      setAuthError(null);
      writeProfileCache(u.uid, activeProfile);
      return activeProfile;
    } catch (err) {
      console.error('Error loading reception assistant profile:', err);
      setAuthError('حدث خطأ أثناء التحقق من بيانات حساب الاستقبال.');
      return null;
    }
  };

  // Never leave the app on the loading screen: if Firestore does not answer in time,
  // show an error the receptionist can act on (retry / sign in again).
  const loadUserProfileWithTimeout = (u, ms = 25000) => {
    let timer;
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => {
        setAuthError('تعذّر الاتصال بخادم شافي. تحقق من اتصال الإنترنت ثم حاول مرة أخرى.');
        resolve(null);
      }, ms);
    });
    return Promise.race([loadUserProfile(u), timeout]).finally(() => clearTimeout(timer));
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      if (u) {
        // Mobile opens instantly from the cached profile and refreshes it in the
        // background; without a cache (and always on the web) it waits as before.
        const cached = await readProfileCache(u.uid);
        setUser(u);
        if (cached) {
          setProfile(cached);
          setLoading(false);
          loadUserProfileWithTimeout(u);
          return;
        }
        setLoading(true);
        await loadUserProfileWithTimeout(u);
        setLoading(false);
      } else {
        setUser(null);
        setProfile(null);
        setLoading(false);
      }
    });
    return () => unsub();
  }, []);

  const login = async (email, password) => {
    setAuthError(null);
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const loaded = await loadUserProfileWithTimeout(cred.user);
    if (!loaded) {
      throw new Error('ACCESS_DENIED');
    }
    return cred;
  };

  const logout = async () => {
    await clearProfileCache();
    await fbSignOut(auth);
    setUser(null);
    setProfile(null);
    onLogout?.();
  };

  const refreshCenterData = async () => {
    if (user) {
      await loadUserProfile(user);
    }
  };

  const value = useMemo(
    () => ({
      user,
      profile,
      centerId: profile?.center_id || profile?.centerId || null,
      centerName: profile?.center_name_ar || 'مركز التأهيل الطبيعي',
      centerLogo: profile?.center_logo || null,
      centerDoctors,
      centerPackages,
      centerRooms,
      centerDevices,
      centerServices,
      centerSessionPrice,
      defaultSessionPrice: centerSessionPrice,
      centerAssessmentPrice,
      centerFollowupPrice,
      isReceptionist: Boolean(profile),
      authError,
      loading,
      login,
      logout,
      refreshCenterData,
    }),
    [user, profile, centerDoctors, centerPackages, centerRooms, centerDevices, centerServices, centerSessionPrice, centerAssessmentPrice, centerFollowupPrice, authError, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
