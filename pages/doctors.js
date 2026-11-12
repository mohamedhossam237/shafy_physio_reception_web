import React, { useState } from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useAuth } from '@/context/AuthContext';
import Link from 'next/link';
import {
  Stethoscope,
  DoorOpen,
  Cpu,
  CalendarPlus,
  CheckCircle2,
  UserCheck,
  Power,
} from 'lucide-react';
import { doc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '@/lib/firebase';

export default function ReceptionDoctorsRoomsDevicesPage() {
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

    setLocalCheckedIn((prev) => ({ ...prev, [docId]: nextStatus }));
    try {
      const updates = {
        isCheckedIn: nextStatus,
        attendanceStatus: nextStatus ? 'checked_in' : 'checked_out',
        lastAttendanceUpdateAt: serverTimestamp(),
      };
      await updateDoc(doc(db, 'physiotherapists', docId), updates).catch(() => {});
      await updateDoc(doc(db, 'doctors', docId), updates).catch(() => {});
      showToast(
        nextStatus
          ? `تم تسجيل حضور "${docItem.name_ar || docItem.name}" بالمركز`
          : `تم تسجيل انصراف "${docItem.name_ar || docItem.name}"`
      );
      refreshCenterData?.();
    } catch (_) {}
  };

  const handleToggleDeviceStatus = async (dev) => {
    const currentInUse =
      localDeviceStatus[dev.id] !== undefined
        ? localDeviceStatus[dev.id] === 'in_use'
        : dev.status === 'in_use';
    const nextStatus = currentInUse ? 'available' : 'in_use';
    setLocalDeviceStatus((prev) => ({ ...prev, [dev.id]: nextStatus }));

    try {
      if (centerId) {
        const updatedDevices = centerDevices.map((d) =>
          d.id === dev.id ? { ...d, status: nextStatus } : d
        );
        await updateDoc(doc(db, 'physio_centers', centerId), {
          devices: updatedDevices,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      showToast(
        nextStatus === 'in_use'
          ? `تم تحويل حالة "${dev.name}" إلى: قيد التشغيل في جلسة`
          : `تم إخلاء "${dev.name}" وتحويله إلى: متاح`
      );
    } catch (_) {}
  };

  return (
    <ReceptionLayout
      title="حالة الأخصائيين، الغرف العلاجية، والأجهزة الطبية"
      subtitle="متابعة مباشرة من مكتب الاستقبال لتواجد الأخصائيين وحالة إشغال الغرف والأجهزة"
    >
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '24px',
            zIndex: 120,
            padding: '14px 22px',
            borderRadius: '14px',
            background: '#5b21b6',
            color: '#ffffff',
            fontWeight: 800,
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <CheckCircle2 size={18} color="#ddd6fe" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
        {/* Section 1: Center Doctors */}
        <div className="glass-panel" style={{ padding: '22px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <Stethoscope size={20} color="#7c3aed" />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              أخصائيو العلاج الطبيعي بالمركز ({centerDoctors.length})
            </h3>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))',
              gap: '16px',
            }}
          >
            {centerDoctors.map((docItem) => {
              const docId = docItem.uid || docItem.id;
              const isCheckedIn =
                localCheckedIn[docId] !== undefined
                  ? localCheckedIn[docId]
                  : docItem.isCheckedIn === true || docItem.attendanceStatus === 'checked_in';
              return (
                <div
                  key={docId}
                  style={{
                    padding: '18px',
                    borderRadius: '16px',
                    border: '1.5px solid #e2e8f0',
                    background: '#ffffff',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '12px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                      <strong style={{ fontSize: '1.02rem', color: '#0f172a' }}>
                        {docItem.name_ar || docItem.name}
                      </strong>
                      <span className={`badge ${isCheckedIn ? 'badge-emerald' : 'badge-blue'}`}>
                        {isCheckedIn ? '● متواجد بالمركز الآن' : '● مسجل بالمركز'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: '#0d9488', fontWeight: 800, marginBottom: '8px' }}>
                      {docItem.specialty_ar || 'علاج طبيعي وتأهيل حركي'}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div>🚪 الغرفة: {docItem.assignedRoom || 'عيادة التقييم (1)'}</div>
                      <div>
                        ⏰ مواعيد العمل: {docItem.shiftStart || '09:00'} — {docItem.shiftEnd || '17:00'}
                      </div>
                      {docItem.phone && <div>📞 {docItem.phone}</div>}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      onClick={() => handleToggleDoctorAttendance(docItem)}
                      className="btn btn-outline"
                      style={{
                        flex: 1,
                        padding: '8px 10px',
                        fontSize: '0.76rem',
                        borderColor: isCheckedIn ? '#fecaca' : '#86efac',
                        color: isCheckedIn ? '#dc2626' : '#15803d',
                      }}
                    >
                      <UserCheck size={14} />
                      <span>{isCheckedIn ? 'تسجيل انصراف' : 'تسجيل حضور'}</span>
                    </button>

                    <Link
                      href={`/appointments/new?doctorId=${encodeURIComponent(docId)}`}
                      className="btn btn-primary"
                      style={{ flex: 1, padding: '8px 10px', fontSize: '0.76rem' }}
                    >
                      <CalendarPlus size={14} />
                      <span>حجز موعد</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 2: Center Rooms & Devices */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: '20px' }}>
          {/* Rooms */}
          <div className="glass-panel" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <DoorOpen size={20} color="#0d9488" />
              <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                الغرف والوحدات العلاجية ({centerRooms.length})
              </h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {centerRooms.map((r) => (
                <div
                  key={r.id || r.name}
                  style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    border: '1px solid #e2e8f0',
                    background: '#f8fafc',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 900, fontSize: '0.9rem', color: '#0f172a' }}>{r.name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>
                      {r.type || 'علاج طبيعي'} • السعة: {r.capacity || 1} سرير
                    </div>
                  </div>
                  <span className="badge badge-emerald">متاحة</span>
                </div>
              ))}
            </div>
          </div>

          {/* Medical Devices */}
          <div className="glass-panel" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
              <Cpu size={20} color="#4f46e5" />
              <h3 style={{ fontSize: '1.05rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
                حالة الأجهزة الطبية بالمركز ({centerDevices.length})
              </h3>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {centerDevices.map((dev) => {
                const statusVal = localDeviceStatus[dev.id] || dev.status;
                const inUse = statusVal === 'in_use';
                return (
                  <div
                    key={dev.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '12px',
                      border: `1px solid ${inUse ? '#7dd3fc' : '#e2e8f0'}`,
                      background: inUse ? '#f0f9ff' : '#f8fafc',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '10px',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 900, fontSize: '0.88rem', color: '#0f172a' }}>
                        {dev.name}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>
                        {dev.assignedRoom || 'عيادة المركز'}
                        {inUse && dev.currentPatientName
                          ? ` • المريض الحالي: ${dev.currentPatientName} (${dev.currentDurationMinutes || 15} د)`
                          : ''}
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span className={`badge ${inUse ? 'badge-blue' : 'badge-emerald'}`}>
                        {inUse ? '⚡ قيد التشغيل' : '✓ متاح'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleDeviceStatus(dev)}
                        className="btn btn-outline"
                        style={{ padding: '5px 10px', fontSize: '0.72rem' }}
                        title="تغيير حالة الجهاز"
                      >
                        <Power size={13} />
                        <span>{inUse ? 'إخلاء' : 'تشغيل'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </ReceptionLayout>
  );
}
