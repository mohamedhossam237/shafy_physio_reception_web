import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { doc, runTransaction, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { notify } from '../receptionPlatform';

export function useTeam() {
  const { centerId, centerDoctors, centerRooms, centerDevices, refreshCenterData } = useAuth();
  const [localCheckedIn, setLocalCheckedIn] = useState({});
  const [localDeviceStatus, setLocalDeviceStatus] = useState({});
  const [toastMsg, setToastMsg] = useState('');

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const handleToggleDoctorAttendance = async (docItem) => {
    const docId = docItem.uid || docItem.id;
    const currentStatus =
      localCheckedIn[docId] !== undefined
        ? localCheckedIn[docId]
        : docItem.isCheckedIn === true || docItem.attendanceStatus === 'checked_in';
    const nextStatus = !currentStatus;

    try {
      const updates = {
        isCheckedIn: nextStatus,
        attendanceStatus: nextStatus ? 'checked_in' : 'checked_out',
        lastAttendanceUpdateAt: serverTimestamp(),
      };
      const results = await Promise.allSettled([
        updateDoc(doc(db, 'physiotherapists', docId), updates),
        updateDoc(doc(db, 'doctors', docId), updates),
      ]);
      if (!results.some(result => result.status === 'fulfilled')) throw results[0].reason;
      setLocalCheckedIn((prev) => ({ ...prev, [docId]: nextStatus }));
      showToast(
        nextStatus
          ? `تم تسجيل حضور "${docItem.name_ar || docItem.name}" بالمركز`
          : `تم تسجيل انصراف "${docItem.name_ar || docItem.name}"`
      );
      refreshCenterData?.();
    } catch {
      notify('تعذّر تسجيل حالة الحضور. حاول مرة أخرى.');
    }
  };

  const handleToggleDeviceStatus = async (dev) => {
    const currentInUse =
      localDeviceStatus[dev.id] !== undefined
        ? localDeviceStatus[dev.id] === 'in_use'
        : dev.status === 'in_use';
    const nextStatus = currentInUse ? 'available' : 'in_use';
    try {
      if (!centerId) throw new Error('Missing center');
      await runTransaction(db, async transaction => {
        const physioCenter = await transaction.get(doc(db, 'physio_centers', centerId));
        const center = physioCenter.exists() ? physioCenter : await transaction.get(doc(db, 'medical_centers', centerId));
        if (!center.exists()) throw new Error('Unknown center');
        const storedDevices = center.data().devices;
        const devices = Array.isArray(storedDevices) && storedDevices.length ? storedDevices : centerDevices;
        if (!devices.some(item => item.id === dev.id)) throw new Error('Unknown device');
        transaction.update(center.ref, {
          devices: devices.map(item => item.id === dev.id ? { ...item, status: nextStatus } : item),
          updatedAt: serverTimestamp(),
        });
      });
      setLocalDeviceStatus((prev) => ({ ...prev, [dev.id]: nextStatus }));
      refreshCenterData?.();
      showToast(
        nextStatus === 'in_use'
          ? `تم تحويل حالة "${dev.name}" إلى: قيد التشغيل في جلسة`
          : `تم إخلاء "${dev.name}" وتحويله إلى: متاح`
      );
    } catch {
      notify('تعذّر تحديث حالة الجهاز. حاول مرة أخرى.');
    }
  };

  return {
    centerDoctors,
    centerRooms,
    centerDevices,
    localCheckedIn,
    localDeviceStatus,
    toastMsg,
    handleToggleDoctorAttendance,
    handleToggleDeviceStatus,
  };
}
