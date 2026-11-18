import React, { useState, useEffect, useMemo } from 'react';
import ReceptionLayout from '@/components/layout/ReceptionLayout';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/router';
import {
  CalendarPlus,
  User,
  Stethoscope,
  Calendar,
  DollarSign,
  Search,
  MessageCircle,
  Tag,
  Percent,
  Check,
  Sparkles,
} from 'lucide-react';
import {
  collection,
  query,
  where,
  getDocs,
  addDoc,
  doc,
  updateDoc,
  arrayUnion,
  serverTimestamp,
  limit,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  formatCurrency,
  getTodayString,
  format12h,
  BOOKING_TYPES,
  FAMILY_RELATIONS,
  DEFAULT_TIME_SLOTS,
} from '@/lib/utils';
import {
  normalizeEgyptianPhone,
  buildBookingWhatsAppMessage,
  sendOrOpenWhatsAppNotification,
} from '@/lib/wapilot';
import {
  PATIENT_DISCOUNT_REASONS,
  calculateDiscountValues,
  applyPatientDiscount,
} from '@/lib/discountService';

export default function BookNewAppointmentPage() {
  const router = useRouter();
  const {
    user,
    profile,
    centerId,
    centerName,
    centerDoctors,
    centerPackages,
    centerRooms,
    centerServices,
    centerSessionPrice,
    centerAssessmentPrice,
    centerFollowupPrice,
  } = useAuth();

  const [patients, setPatients] = useState([]);
  const [patientSearch, setPatientSearch] = useState('');
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [familyRelation, setFamilyRelation] = useState('himself');
  const [diagnosisOrReason, setDiagnosisOrReason] = useState('');

  // Doctor & Room Selection
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [assignedRoom, setAssignedRoom] = useState('');

  // Dynamic booking types reflecting admin pricing configuration
  const bookingTypes = useMemo(() => {
    return BOOKING_TYPES.map((t) => {
      if (t.id === 'session') return { ...t, defaultPrice: Number(centerSessionPrice || 350) };
      if (t.id === 'assessment') return { ...t, defaultPrice: Number(centerAssessmentPrice || 400) };
      if (t.id === 'followup') return { ...t, defaultPrice: Number(centerFollowupPrice || 200) };
      return t;
    });
  }, [centerSessionPrice, centerAssessmentPrice, centerFollowupPrice]);

  // Booking Type, Service & Package
  const [bookingType, setBookingType] = useState('session');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedPackageId, setSelectedPackageId] = useState('');

  // Date & Time
  const [date, setDate] = useState(getTodayString());
  const [time, setTime] = useState('11:00');
  const [bookedSlots, setBookedSlots] = useState([]);

  // Financials & Reception Collection
  const [sessionFee, setSessionFee] = useState(String(centerSessionPrice || 350));
  const [extraCost, setExtraCost] = useState('0');
  const [paymentStatus, setPaymentStatus] = useState('paid');
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [sendWhatsApp, setSendWhatsApp] = useState(true);
  const [notes, setNotes] = useState('');

  // Automatically sync sessionFee when center pricing finishes loading
  useEffect(() => {
    if (centerSessionPrice && bookingType === 'session' && !selectedServiceId && !selectedPackageId) {
      setSessionFee(String(centerSessionPrice));
    }
  }, [centerSessionPrice, bookingType, selectedServiceId, selectedPackageId]);

  // Patient Discount & Special Rates (تخفيضات وتسهيلات الاستقبال)
  const [hasDiscount, setHasDiscount] = useState(false);
  const [discountType, setDiscountType] = useState('fixed'); // 'fixed' | 'percentage'
  const [discountValue, setDiscountValue] = useState('50');
  const [discountReason, setDiscountReason] = useState(PATIENT_DISCOUNT_REASONS[0]);
  const [customDiscountReason, setCustomDiscountReason] = useState('');
  const [discountAuthorizedBy, setDiscountAuthorizedBy] = useState('');
  const [discountNotes, setDiscountNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (router.query.doctorId && centerDoctors.length > 0) {
      const targetDoc = centerDoctors.find(
        (d) => (d.uid || d.id) === router.query.doctorId
      );
      if (targetDoc) {
        setSelectedDoctorId(targetDoc.uid || targetDoc.id);
        if (targetDoc.assignedRoom) setAssignedRoom(targetDoc.assignedRoom);
        return;
      }
    }
    if (centerDoctors.length > 0 && !selectedDoctorId) {
      const firstDoc = centerDoctors[0];
      setSelectedDoctorId(firstDoc.uid || firstDoc.id);
      if (firstDoc.assignedRoom) {
        setAssignedRoom(firstDoc.assignedRoom);
      }
    }
    if (centerRooms.length > 0 && !assignedRoom) {
      setAssignedRoom(centerRooms[0].name);
    }
  }, [centerDoctors, centerRooms, router.query.doctorId]);

  useEffect(() => {
    if (router.query.patientId && patients.length > 0 && !selectedPatientId) {
      const found = patients.find((p) => p.id === router.query.patientId);
      if (found) {
        handleSelectExistingPatient(found);
      }
    }
  }, [router.query.patientId, patients]);

  useEffect(() => {
    async function loadPatients() {
      if (!user) return;
      try {
        const map = new Map();
        if (centerId) {
          const [snapC1, snapC2] = await Promise.all([
            getDocs(query(collection(db, 'patients'), where('centerId', '==', centerId), limit(100))).catch(() => ({ docs: [] })),
            getDocs(query(collection(db, 'patients'), where('center_id', '==', centerId), limit(100))).catch(() => ({ docs: [] })),
          ]);
          [...snapC1.docs, ...snapC2.docs].forEach((d) => map.set(d.id, { id: d.id, ...d.data() }));
        }

        const docIds = centerDoctors.map((d) => d.uid || d.id).filter(Boolean);
        for (const dId of docIds.slice(0, 8)) {
          const snapD = await getDocs(
            query(
              collection(db, 'patients'),
              where('associatedDoctors', 'array-contains', dId),
              limit(60)
            )
          ).catch(() => ({ docs: [] }));
          snapD.docs.forEach((d) => {
            if (!map.has(d.id)) map.set(d.id, { id: d.id, ...d.data() });
          });
        }

        const strictlyLinkedPatients = Array.from(map.values()).filter((p) => {
          if (!centerId) return true;
          if (p.centerId && p.centerId !== centerId) return false;
          if (p.center_id && p.center_id !== centerId) return false;
          const matchesCenter = p.centerId === centerId || p.center_id === centerId;
          const matchesDoc = Array.isArray(p.associatedDoctors) && p.associatedDoctors.some((id) => docIds.includes(id));
          return matchesCenter || matchesDoc;
        });

        setPatients(strictlyLinkedPatients);
      } catch (err) {
        console.warn('Error loading patients:', err);
      }
    }
    loadPatients();
  }, [user, centerId, centerDoctors.length]);

  useEffect(() => {
    async function loadBookedSlots() {
      if (!selectedDoctorId || !date) return;
      try {
        const [s1, s2] = await Promise.all([
          getDocs(
            query(
              collection(db, 'appointments'),
              where('doctorId', '==', selectedDoctorId),
              where('date', '==', date)
            )
          ).catch(() => ({ docs: [] })),
          getDocs(
            query(
              collection(db, 'appointments'),
              where('doctorUID', '==', selectedDoctorId),
              where('date', '==', date)
            )
          ).catch(() => ({ docs: [] })),
        ]);
        const slots = new Set();
        [...s1.docs, ...s2.docs].forEach((d) => {
          const data = d.data();
          if (data.status !== 'cancelled' && data.time) {
            slots.add(data.time);
          }
        });
        setBookedSlots(Array.from(slots));
      } catch (_) {}
    }
    loadBookedSlots();
  }, [selectedDoctorId, date]);

  const handleSelectBookingType = (typeObj) => {
    setBookingType(typeObj.id);
    if (typeObj.id !== 'package_session') {
      setSelectedPackageId('');
      if (selectedServiceId) {
        const found = (centerServices || []).find((s) => s.id === selectedServiceId);
        if (found) setSessionFee(String(found.price || typeObj.defaultPrice));
        else setSessionFee(String(typeObj.defaultPrice));
      } else {
        setSessionFee(String(typeObj.defaultPrice));
      }
    } else if (centerPackages.length > 0) {
      const firstPkg = centerPackages[0];
      setSelectedPackageId(firstPkg.id);
      setSelectedServiceId('');
      setSessionFee(String(firstPkg.price || 0));
    }
  };

  const handleSelectService = (srv) => {
    if (!srv || selectedServiceId === srv.id) {
      setSelectedServiceId('');
      const defaultType = bookingTypes.find((t) => t.id === bookingType) || bookingTypes[0];
      setSessionFee(String(defaultType.defaultPrice || centerSessionPrice || 350));
      return;
    }
    setSelectedServiceId(srv.id);
    setSessionFee(String(srv.price || centerSessionPrice || 350));
  };

  const handleSelectPackage = (pkg) => {
    setSelectedPackageId(pkg.id);
    setSelectedServiceId('');
    setBookingType('package_session');
    setSessionFee(String(pkg.price || 0));
  };

  const handleSelectExistingPatient = (p) => {
    setSelectedPatientId(p.id);
    setPatientName(p.name || p.patientName || '');
    setPatientPhone(p.phone || p.mobile || '');
    if (p.packageId) {
      setSelectedPackageId(p.packageId);
      setBookingType('package_session');
      setSessionFee('0');
    }
    if (Array.isArray(p.diagnoses) && p.diagnoses.length > 0) {
      setDiagnosisOrReason(p.diagnoses.join('، '));
    }
    setPatientSearch('');
  };

  const matchingPatients = useMemo(() => {
    if (!patientSearch.trim()) return [];
    const q = patientSearch.toLowerCase();
    return patients
      .filter(
        (p) =>
          (p.name || p.patientName || '').toLowerCase().includes(q) ||
          (p.phone || p.mobile || '').includes(q)
      )
      .slice(0, 6);
  }, [patients, patientSearch]);

  const generateRandomPhoneId = () => {
    let rand = '';
    for (let i = 0; i < 8; i++) rand += Math.floor(Math.random() * 10);
    setPatientPhone(`000${rand}`);
  };

  const totalBeforeDiscount = (Number(sessionFee) || 0) + (Number(extraCost) || 0);

  const discountCalc = useMemo(() => {
    if (!hasDiscount) {
      return {
        discountAmount: 0,
        ratePercent: 0,
        finalAmount: totalBeforeDiscount,
      };
    }
    return calculateDiscountValues(totalBeforeDiscount, discountType, discountValue);
  }, [hasDiscount, totalBeforeDiscount, discountType, discountValue]);

  const finalPayable = discountCalc.finalAmount;
  const totalCalculated = finalPayable;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!patientName.trim()) {
      setErrorMsg('يرجى إدخال اسم المريض أو اختياره من السجل');
      return;
    }
    if (!selectedDoctorId) {
      setErrorMsg('يرجى اختيار الأخصائي المعالج');
      return;
    }

    setSaving(true);
    setErrorMsg('');

    try {
      const selectedDoc = centerDoctors.find((d) => (d.uid || d.id) === selectedDoctorId);
      const doctorName =
        selectedDoc?.name_ar || selectedDoc?.name || 'أخصائي العلاج الطبيعي';
      const selectedPkg = centerPackages.find((p) => p.id === selectedPackageId);
      const selectedService = (centerServices || []).find((s) => s.id === selectedServiceId);
      const selectedTypeObj =
        bookingTypes.find((t) => t.id === bookingType) || bookingTypes[0];

      const normalizedPhone = patientPhone.trim()
        ? normalizeEgyptianPhone(patientPhone.trim())
        : '';

      let finalPatientId = selectedPatientId;
      if (!finalPatientId) {
        const newPatientPayload = {
          name: patientName.trim(),
          name_ar: patientName.trim(),
          phone: normalizedPhone,
          mobile: normalizedPhone,
          familyRelation,
          diagnoses: diagnosisOrReason.trim() ? [diagnosisOrReason.trim()] : [],
          centerId: centerId || null,
          center_id: centerId || null,
          centerName: centerName || '',
          registeredBy: selectedDoctorId,
          registered_by: selectedDoctorId,
          registeredByReceptionist: profile?.name_ar || profile?.name || 'موظف الاستقبال',
          associatedDoctors: [selectedDoctorId],
          ...(selectedPkg
            ? {
                packageId: selectedPkg.id,
                packageName: selectedPkg.name,
                totalSessions: Number(selectedPkg.sessionsCount || 1),
                completedSessions: 0,
                remainingSessions: Number(selectedPkg.sessionsCount || 1),
                packageStatus: 'active',
              }
            : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        const pRef = await addDoc(collection(db, 'patients'), newPatientPayload);
        finalPatientId = pRef.id;
      } else {
        await updateDoc(doc(db, 'patients', finalPatientId), {
          associatedDoctors: arrayUnion(selectedDoctorId),
          centerId: centerId || null,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

      const isPaidNow = paymentStatus === 'paid';
      const effectiveReason = discountReason === 'بند مخصص آخر' ? (customDiscountReason.trim() || 'بند مخصص') : discountReason;
      const effectiveAuth = (discountAuthorizedBy || '').trim() || profile?.name_ar || profile?.name || 'موظف الاستقبال';
      const isDiscounted = hasDiscount && discountCalc.discountAmount > 0;
      const nowIso = new Date().toISOString();

      const appointmentPayload = {
        patientId: finalPatientId,
        patientName: patientName.trim(),
        patientPhone: normalizedPhone,
        patientMobile: normalizedPhone,
        familyRelation,
        doctorId: selectedDoctorId,
        doctorUID: selectedDoctorId,
        doctorID: selectedDoctorId,
        doctorName,
        doctorNameAr: doctorName,
        centerId: centerId || null,
        center_id: centerId || null,
        clinicId: centerId || null,
        clinicName: centerName || 'مركز التأهيل الطبيعي',
        assignedRoom: assignedRoom || selectedDoc?.assignedRoom || 'عيادة التقييم والكشف (1)',
        bookingType,
        bookingTypeLabel: selectedTypeObj.label,
        packageId: selectedPkg ? selectedPkg.id : null,
        packageName: selectedPkg ? selectedPkg.name : (selectedService ? selectedService.name : selectedTypeObj.label),
        packagePrice: selectedPkg ? Number(selectedPkg.price) : totalBeforeDiscount,
        packageSessionsCount: selectedPkg ? Number(selectedPkg.sessionsCount) : 1,
        serviceId: selectedService ? selectedService.id : null,
        serviceName: selectedService ? selectedService.name : null,
        servicePrice: selectedService ? Number(selectedService.price) : null,
        serviceCategory: selectedService ? selectedService.category : null,
        serviceDoctorSharePercent: selectedService ? Number(selectedService.doctorSharePercent || 50) : null,
        serviceDuration: selectedService ? Number(selectedService.duration || 30) : null,
        basePrice: Number(sessionFee) || 0,
        extraCost: Number(extraCost) || 0,
        originalAmount: totalBeforeDiscount,
        hasDiscount: isDiscounted,
        discountType: isDiscounted ? discountType : null,
        discountValue: isDiscounted ? Number(discountValue) : 0,
        discountAmount: isDiscounted ? discountCalc.discountAmount : 0,
        discountRate: isDiscounted ? discountCalc.ratePercent : 0,
        discountReason: isDiscounted ? effectiveReason : '',
        discountNotes: isDiscounted ? discountNotes.trim() : '',
        discountAuthorizedBy: isDiscounted ? effectiveAuth : '',
        discountAppliedBy: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        discountAppliedByUid: user.uid,
        discountAppliedAt: isDiscounted ? nowIso : null,
        fees: finalPayable,
        totalCost: finalPayable,
        paidAmount: isPaidNow ? finalPayable : 0,
        paid: isPaidNow,
        paymentStatus,
        paymentMethod,
        date,
        time,
        status: 'confirmed',
        source: 'reception_web',
        bookedByReceptionist: profile?.name_ar || profile?.name || 'موظف الاستقبال',
        bookedByUid: user.uid,
        clinicalNotes: notes.trim() || diagnosisOrReason.trim(),
        note: notes.trim() || diagnosisOrReason.trim(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const apptRef = await addDoc(collection(db, 'appointments'), appointmentPayload);
      const sessRef = await addDoc(collection(db, 'sessions'), {
        ...appointmentPayload,
        appointmentId: apptRef.id,
      });

      // Record in centralized patient_discounts ledger and update patient profile
      if (isDiscounted) {
        try {
          await addDoc(collection(db, 'patient_discounts'), {
            centerId: centerId || null,
            center_id: centerId || null,
            appointmentId: apptRef.id,
            sessionId: sessRef.id,
            patientId: finalPatientId,
            patientName: patientName.trim(),
            patientPhone: normalizedPhone,
            doctorId: selectedDoctorId,
            doctorName,
            serviceName: selectedService ? selectedService.name : (selectedPkg ? selectedPkg.name : selectedTypeObj.label),
            originalAmount: totalBeforeDiscount,
            discountType,
            discountValue: Number(discountValue) || 0,
            discountAmount: discountCalc.discountAmount,
            ratePercent: discountCalc.ratePercent,
            finalAmount: finalPayable,
            discountReason: effectiveReason,
            discountNotes: discountNotes.trim(),
            authorizedBy: effectiveAuth,
            receptionistName: profile?.name_ar || profile?.name || 'موظف الاستقبال',
            receptionistUid: user.uid,
            date,
            createdAt: nowIso,
            createdTimestamp: serverTimestamp(),
            status: 'applied',
          });

          await updateDoc(doc(db, 'patients', finalPatientId), {
            totalDiscountsReceived: increment(discountCalc.discountAmount),
            lastDiscountDate: nowIso,
            discountsHistory: arrayUnion({
              appointmentId: apptRef.id,
              sessionId: sessRef.id,
              date,
              createdAt: nowIso,
              amount: discountCalc.discountAmount,
              ratePercent: discountCalc.ratePercent,
              reason: effectiveReason,
              receptionistName: profile?.name_ar || profile?.name || 'موظف الاستقبال',
            }),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        } catch (discErr) {
          console.warn('Failed recording patient discount:', discErr);
        }
      }

      if (sendWhatsApp && normalizedPhone && !normalizedPhone.startsWith('000')) {
        const waMsg = buildBookingWhatsAppMessage({
          patientName: patientName.trim(),
          doctorName,
          centerName,
          date,
          time: format12h(time),
          bookingTypeLabel: selectedService ? selectedService.name : selectedTypeObj.label,
          packageName: selectedService ? selectedService.name : selectedPkg?.name,
          totalCost: totalCalculated,
        });
        await sendOrOpenWhatsAppNotification(normalizedPhone, waMsg, false);
      }

      router.push('/');
    } catch (err) {
      console.error('Error creating booking:', err);
      setErrorMsg(err.message || 'حدث خطأ أثناء حفظ الحجز');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ReceptionLayout
      title="حجز موعد / جلسة علاج طبيعي جديدة"
      subtitle="ربط فوري مع جدول الأخصائي المعالج وتطبيق الموبايل والمركز المالي"
    >
      <form
        onSubmit={handleSubmit}
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '22px',
          maxWidth: '980px',
          margin: '0 auto',
        }}
      >
        {errorMsg && (
          <div
            style={{
              padding: '14px 18px',
              borderRadius: '14px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              fontWeight: 800,
              fontSize: '0.88rem',
            }}
          >
            {errorMsg}
          </div>
        )}

        {/* Section 1: Patient Selection or Registration */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <User size={20} color="#7c3aed" />
            <h3 style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              1. بيانات المريض (بحث سريع أو تسجيل مريض جديد)
            </h3>
          </div>

          <div style={{ position: 'relative', marginBottom: '16px' }}>
            <Search
              size={18}
              color="#94a3b8"
              style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)' }}
            />
            <input
              type="text"
              className="form-input"
              placeholder="ابحث عن مريض مسجل بالاسم أو رقم الهاتف للتعبئة التلقائية..."
              value={patientSearch}
              onChange={(e) => setPatientSearch(e.target.value)}
              style={{ paddingRight: '42px', background: '#f8fafc' }}
            />

            {matchingPatients.length > 0 && (
              <div
                style={{
                  position: 'absolute',
                  top: '100%',
                  right: 0,
                  left: 0,
                  zIndex: 50,
                  marginTop: '6px',
                  background: '#ffffff',
                  borderRadius: '14px',
                  border: '1px solid #cbd5e1',
                  boxShadow: '0 14px 30px rgba(15, 23, 42, 0.14)',
                  overflow: 'hidden',
                }}
              >
                {matchingPatients.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectExistingPatient(p)}
                    style={{
                      width: '100%',
                      padding: '11px 16px',
                      border: 'none',
                      borderBottom: '1px solid #f1f5f9',
                      background: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      textAlign: 'right',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 900, color: '#0f172a', fontSize: '0.9rem' }}>
                        {p.name || p.patientName}
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#64748b' }}>
                        📞 {p.phone || p.mobile || '—'}{' '}
                        {p.packageName ? `• باقة: ${p.packageName}` : ''}
                      </div>
                    </div>
                    <span className="badge badge-blue">اختيار المريض</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">اسم المريض بالكامل *</label>
              <input
                type="text"
                className="form-input"
                placeholder="أدخل الاسم الثلاثي للمريض"
                value={patientName}
                onChange={(e) => {
                  setPatientName(e.target.value);
                  if (selectedPatientId) setSelectedPatientId('');
                }}
                required
              />
            </div>

            <div className="form-group">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <label className="form-label">رقم الهاتف (واتساب)</label>
                <button
                  type="button"
                  onClick={generateRandomPhoneId}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#7c3aed',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                  }}
                >
                  + توليد كود بدون هاتف
                </button>
              </div>
              <input
                type="text"
                className="form-input"
                placeholder="01012345678"
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                style={{ direction: 'ltr', textAlign: 'right' }}
              />
            </div>

            <div className="form-group">
              <label className="form-label">صلة القرابة بصاحب الرقم (Relation)</label>
              <select
                className="form-input"
                value={familyRelation}
                onChange={(e) => setFamilyRelation(e.target.value)}
              >
                {FAMILY_RELATIONS.map((rel) => (
                  <option key={rel.id} value={rel.id}>
                    {rel.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginTop: '12px' }}>
            <label className="form-label">التشخيص المبدئي / الشكوى أو الطبيب المحول</label>
            <input
              type="text"
              className="form-input"
              placeholder="مثال: انزلاق غضروفي قطني / تأهيل بعد عملية الرباط الصليبي..."
              value={diagnosisOrReason}
              onChange={(e) => setDiagnosisOrReason(e.target.value)}
            />
          </div>
        </div>

        {/* Section 2: Doctor, Room & Booking Type */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <Stethoscope size={20} color="#0d9488" />
            <h3 style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              2. اختيار الأخصائي المعالج، الغرفة، ونوع الجلسة
            </h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', marginBottom: '18px' }}>
            <div className="form-group">
              <label className="form-label">الأخصائي المعالج بالمركز *</label>
              <select
                className="form-input"
                value={selectedDoctorId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedDoctorId(id);
                  const found = centerDoctors.find((d) => (d.uid || d.id) === id);
                  if (found?.assignedRoom) setAssignedRoom(found.assignedRoom);
                }}
              >
                {centerDoctors.map((d) => (
                  <option key={d.uid || d.id} value={d.uid || d.id}>
                    {d.name_ar || d.name} — ({d.specialty_ar || 'علاج طبيعي وتأهيل'})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">الغرفة العلاجية / وحدة التأهيل</label>
              <select
                className="form-input"
                value={assignedRoom}
                onChange={(e) => setAssignedRoom(e.target.value)}
              >
                {centerRooms.map((r) => (
                  <option key={r.id || r.name} value={r.name}>
                    {r.name} ({r.type || 'علاج طبيعي'})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: '16px' }}>
            <label className="form-label">نوع الحجز / الزيارة</label>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))',
                gap: '10px',
              }}
            >
              {bookingTypes.map((t) => {
                const active = bookingType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectBookingType(t)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: '14px',
                      border: `2px solid ${active ? t.color : '#e2e8f0'}`,
                      background: active ? t.bg : '#ffffff',
                      color: active ? t.color : '#334155',
                      fontWeight: 900,
                      fontSize: '0.84rem',
                      cursor: 'pointer',
                      textAlign: 'right',
                      fontFamily: 'inherit',
                    }}
                  >
                    <div>{active ? '✓ ' : ''}{t.label}</div>
                    <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: '3px' }}>
                      {t.defaultPrice > 0 ? formatCurrency(t.defaultPrice) : 'حسب الباقة / مجاني'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Center Services Selector (خدمات وتخصصات المركز الإضافية المضافة من الإدارة) */}
          <div className="form-group" style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <label className="form-label" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Sparkles size={16} color="#0d9488" />
                <span>الخدمة العلاجية أو التقنية المحددة للجلسة (بتكلفة منفصلة):</span>
              </label>
              {selectedServiceId && (
                <button
                  type="button"
                  onClick={() => handleSelectService(null)}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: '#64748b',
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    fontWeight: 700,
                  }}
                >
                  إعادة تعيين للخدمة العامة ✕
                </button>
              )}
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                gap: '10px',
              }}
            >
              {/* Option 1: Standard Physio Session */}
              <button
                type="button"
                onClick={() => handleSelectService(null)}
                style={{
                  padding: '12px 14px',
                  borderRadius: '14px',
                  border: `2px solid ${!selectedServiceId ? '#0d9488' : '#e2e8f0'}`,
                  background: !selectedServiceId ? '#f0fdfa' : '#ffffff',
                  color: !selectedServiceId ? '#0f766e' : '#334155',
                  fontWeight: 900,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  textAlign: 'right',
                  fontFamily: 'inherit',
                  transition: 'all 0.15s ease',
                }}
              >
                <div>{!selectedServiceId ? '✓ ' : ''}جلسة علاج طبيعي قياسية</div>
                <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '3px' }}>
                  علاج عام • {formatCurrency(centerSessionPrice || 350)}
                </div>
              </button>

              {/* Options from Admin configured centerServices */}
              {(centerServices || [])
                .filter((s) => s.status !== 'inactive')
                .map((srv) => {
                  const isSel = selectedServiceId === srv.id;
                  return (
                    <button
                      key={srv.id}
                      type="button"
                      onClick={() => handleSelectService(srv)}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '14px',
                        border: `2px solid ${isSel ? '#0d9488' : '#e2e8f0'}`,
                        background: isSel ? '#f0fdfa' : '#ffffff',
                        color: isSel ? '#0f766e' : '#334155',
                        fontWeight: 900,
                        fontSize: '0.84rem',
                        cursor: 'pointer',
                        textAlign: 'right',
                        fontFamily: 'inherit',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span>{isSel ? '✓ ' : ''}{srv.name}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '4px' }}>
                        <span style={{ fontSize: '0.74rem', color: '#0d9488', fontWeight: 800 }}>
                          {formatCurrency(srv.price)} (تكلفة منفصلة)
                        </span>
                        <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>
                          {srv.duration || 30} دقيقة
                        </span>
                      </div>
                    </button>
                  );
                })}
            </div>

            {/* Selected Service Detailed Banner */}
            {selectedServiceId && (
              <div
                style={{
                  marginTop: '10px',
                  background: '#f0fdfa',
                  border: '1px solid #99f6e4',
                  borderRadius: '12px',
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px',
                }}
              >
                {(() => {
                  const curSrv = (centerServices || []).find((s) => s.id === selectedServiceId);
                  if (!curSrv) return null;
                  return (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <Sparkles size={16} color="#0d9488" />
                        <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#0f766e' }}>
                          الخدمة المحددة للجلسة: <strong>{curSrv.name}</strong> ({curSrv.category})
                        </span>
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#115e59', fontWeight: 800 }}>
                        السعر المحدد للخدمة: {formatCurrency(curSrv.price)} (تم تطبيقها تلقائياً)
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>

          {bookingType === 'package_session' && (
            <div className="form-group">
              <label className="form-label">اختر باقة التأهيل المعتمدة بالمركز</label>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                  gap: '10px',
                }}
              >
                {centerPackages
                  .filter((p) => p.status !== 'inactive')
                  .map((pkg) => {
                    const active = selectedPackageId === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        onClick={() => handleSelectPackage(pkg)}
                        style={{
                          padding: '13px 15px',
                          borderRadius: '14px',
                          border: `2px solid ${active ? '#4f46e5' : '#e2e8f0'}`,
                          background: active ? '#eef2ff' : '#f8fafc',
                          textAlign: 'right',
                          cursor: 'pointer',
                          fontFamily: 'inherit',
                        }}
                      >
                        <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#1e293b' }}>
                          {pkg.name}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#4f46e5', fontWeight: 800, marginTop: '4px' }}>
                          {pkg.sessionsCount} جلسات • {formatCurrency(pkg.price)}
                        </div>
                      </button>
                    );
                  })}
              </div>
            </div>
          )}
        </div>

        {/* Section 3: Date & Time Slots */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <Calendar size={20} color="#4f46e5" />
            <h3 style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              3. تحديد التاريخ والموعد الزمني (Time Slots)
            </h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px', marginBottom: '16px' }}>
            <div className="form-group">
              <label className="form-label">تاريخ الجلسة *</label>
              <input
                type="date"
                className="form-input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">الوقت المحدد</label>
              <input
                type="time"
                className="form-input"
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">اختر من المواعيد المتاحة للأخصائي:</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {DEFAULT_TIME_SLOTS.map((slot) => {
                const isBooked = bookedSlots.includes(slot);
                const isSel = time === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    disabled={isBooked}
                    onClick={() => setTime(slot)}
                    style={{
                      padding: '8px 13px',
                      borderRadius: '10px',
                      border: `1.5px solid ${
                        isBooked ? '#fecaca' : isSel ? '#7c3aed' : '#cbd5e1'
                      }`,
                      background: isBooked ? '#fef2f2' : isSel ? '#7c3aed' : '#ffffff',
                      color: isBooked ? '#dc2626' : isSel ? '#ffffff' : '#334155',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      cursor: isBooked ? 'not-allowed' : 'pointer',
                      fontFamily: 'inherit',
                      opacity: isBooked ? 0.65 : 1,
                    }}
                  >
                    {format12h(slot)} {isBooked ? '(محجوز)' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Section 4: Financials & WhatsApp Confirmation */}
        <div className="glass-panel" style={{ padding: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <DollarSign size={20} color="#059669" />
            <h3 style={{ fontSize: '1.08rem', fontWeight: 900, color: '#0f172a', margin: 0 }}>
              4. الرسوم المالية وتأكيد الحجز عبر واتساب (WAPilot)
            </h3>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
            <div className="form-group">
              <label className="form-label">قيمة الكشف / الجلسة / الباقة (ج.م)</label>
              <input
                type="number"
                className="form-input"
                value={sessionFee}
                onChange={(e) => setSessionFee(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">رسوم أجهزة / خدمات إضافية (ج.م)</label>
              <input
                type="number"
                className="form-input"
                value={extraCost}
                onChange={(e) => setExtraCost(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">حالة التحصيل بالاستقبال</label>
              <select
                className="form-input"
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value)}
              >
                <option value="paid">تم التحصيل الآن (خالص)</option>
                <option value="unpaid">يدفع بعد الجلسة (آجل)</option>
                <option value="package">مخصوم من باقة سابقة</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">طريقة الدفع</label>
              <select
                className="form-input"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="cash">نقدي (Cash)</option>
                <option value="instapay">إنستا باي (InstaPay)</option>
                <option value="card">بطاقة بنكية (Visa / MasterCard)</option>
                <option value="wallet">محفظة إلكترونية</option>
              </select>
            </div>
          </div>

          {/* ========================================================
              PATIENT DISCOUNT & FACILITIES (خصومات وتسهيلات المريض)
             ======================================================== */}
          <div
            style={{
              marginTop: '16px',
              padding: '16px 20px',
              borderRadius: '16px',
              background: hasDiscount ? '#f0fdf4' : '#f8fafc',
              border: hasDiscount ? '1.5px solid #86efac' : '1px dashed #cbd5e1',
              transition: 'all 0.2s ease',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  fontWeight: 900,
                  fontSize: '0.95rem',
                  color: hasDiscount ? '#166534' : '#334155',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <input
                  type="checkbox"
                  checked={hasDiscount}
                  onChange={(e) => setHasDiscount(e.target.checked)}
                  style={{ width: '18px', height: '18px', accentColor: '#16a34a' }}
                />
                <Tag size={19} color={hasDiscount ? '#16a34a' : '#64748b'} />
                <span>تطبيق خصم أو تسهيل خاص للمريض (Patient Discount) 🏷️</span>
              </label>

              {hasDiscount && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setDiscountType('fixed')}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: discountType === 'fixed' ? '1.5px solid #059669' : '1px solid #cbd5e1',
                      background: discountType === 'fixed' ? '#059669' : '#ffffff',
                      color: discountType === 'fixed' ? '#ffffff' : '#475569',
                    }}
                  >
                    مبلغ ثابت (ج.م)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDiscountType('percentage')}
                    style={{
                      padding: '4px 12px',
                      borderRadius: '8px',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      cursor: 'pointer',
                      border: discountType === 'percentage' ? '1.5px solid #059669' : '1px solid #cbd5e1',
                      background: discountType === 'percentage' ? '#059669' : '#ffffff',
                      color: discountType === 'percentage' ? '#ffffff' : '#475569',
                    }}
                  >
                    نسبة مئوية (%)
                  </button>
                </div>
              )}
            </div>

            {hasDiscount && (
              <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px' }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#166534' }}>
                        {discountType === 'percentage' ? 'نسبة الخصم (%) *' : 'قيمة الخصم (ج.م) *'}
                      </label>
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                        {(discountType === 'percentage'
                          ? [10, 20, 30, 50, 100]
                          : [50, 100, 150, 200, centerSessionPrice || 350]
                        ).map((val) => (
                          <button
                            key={val}
                            type="button"
                            onClick={() => setDiscountValue(String(val))}
                            style={{
                              background: discountValue === String(val) ? '#059669' : '#ffffff',
                              color: discountValue === String(val) ? '#ffffff' : '#166534',
                              border: '1px solid #86efac',
                              borderRadius: '6px',
                              padding: '2px 7px',
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                            }}
                          >
                            {discountType === 'percentage' ? `${val}%` : `-${val}`}
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      type="number"
                      min="0"
                      max={discountType === 'percentage' ? 100 : totalBeforeDiscount}
                      className="form-input"
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      style={{ fontWeight: 900, color: '#059669' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#166534', display: 'block', marginBottom: '6px' }}>
                      سبب ومبرر الخصم *
                    </label>
                    <select
                      className="form-input"
                      value={discountReason}
                      onChange={(e) => setDiscountReason(e.target.value)}
                    >
                      {PATIENT_DISCOUNT_REASONS.map((r, i) => (
                        <option key={i} value={r}>{r}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#166534', display: 'block', marginBottom: '6px' }}>
                      المفوّض / صاحب صلاحية الخصم
                    </label>
                    <input
                      type="text"
                      className="form-input"
                      placeholder="مثال: موظف الاستقبال أو د. محمد (مدير المركز)"
                      value={discountAuthorizedBy}
                      onChange={(e) => setDiscountAuthorizedBy(e.target.value)}
                    />
                  </div>
                </div>

                {discountReason === 'بند مخصص آخر' && (
                  <div>
                    <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#166534', display: 'block', marginBottom: '4px' }}>
                      اكتب بند الخصم المخصص *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="اذكر البند بالتفصيل..."
                      className="form-input"
                      value={customDiscountReason}
                      onChange={(e) => setCustomDiscountReason(e.target.value)}
                    />
                  </div>
                )}

                <div>
                  <label style={{ fontSize: '0.8rem', fontWeight: 800, color: '#166534', display: 'block', marginBottom: '4px' }}>
                    ملاحظات أو تفاصيل الخصم (تظهر للإدارة بالتقرير المالي)
                  </label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="مثال: خصم لظروف المريض الاجتماعية أو قريب الموظف فلان..."
                    value={discountNotes}
                    onChange={(e) => setDiscountNotes(e.target.value)}
                  />
                </div>

                {/* Calculation live badge */}
                <div
                  style={{
                    background: '#ffffff',
                    border: '1px solid #bbf7d0',
                    borderRadius: '12px',
                    padding: '10px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px',
                    fontSize: '0.86rem',
                  }}
                >
                  <div style={{ color: '#475569' }}>
                    السعر قبل الخصم: <strong style={{ color: '#0f172a' }}>{formatCurrency(totalBeforeDiscount)}</strong>
                  </div>
                  <div style={{ color: '#059669', fontWeight: 800 }}>
                    قيمة الخصم: -{formatCurrency(discountCalc.discountAmount)} ({discountCalc.ratePercent}%)
                  </div>
                  <div style={{ color: '#047857', fontWeight: 900, fontSize: '0.98rem' }}>
                    المطلوب سداده بعد الخصم: {formatCurrency(discountCalc.finalAmount)}
                  </div>
                </div>
              </div>
            )}
          </div>

          <div
            style={{
              marginTop: '16px',
              padding: '14px 18px',
              borderRadius: '14px',
              background: '#f0fdf4',
              border: '1px solid #86efac',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                fontWeight: 800,
                color: '#166534',
                fontSize: '0.88rem',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={sendWhatsApp}
                onChange={(e) => setSendWhatsApp(e.target.checked)}
              />
              <MessageCircle size={18} color="#16a34a" />
              <span>إرسال رسالة تأكيد الموعد تلقائياً للمريض عبر واتساب (WAPilot)</span>
            </label>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              {hasDiscount && discountCalc.discountAmount > 0 && (
                <div style={{ textAlign: 'left', fontSize: '0.82rem', color: '#64748b' }}>
                  <div>قبل الخصم: <del>{formatCurrency(totalBeforeDiscount)}</del></div>
                  <div style={{ color: '#059669', fontWeight: 800 }}>خصم: -{formatCurrency(discountCalc.discountAmount)}</div>
                </div>
              )}
              <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#065f46' }}>
                الإجمالي المطلوب: {formatCurrency(finalPayable)}
              </div>
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => router.back()}
            disabled={saving}
          >
            إلغاء
          </button>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving}
            style={{ padding: '13px 28px', fontSize: '0.96rem' }}
          >
            <CalendarPlus size={18} />
            <span>{saving ? 'جاري تسجيل الحجز...' : 'تأكيد وحفظ الحجز وإبلاغ الأخصائي'}</span>
          </button>
        </div>
      </form>
    </ReceptionLayout>
  );
}

