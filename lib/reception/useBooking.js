import { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { collection, query, where, getDoc, getDocs, addDoc, doc, updateDoc, arrayUnion, increment, serverTimestamp, limit, writeBatch } from 'firebase/firestore';
import { db } from '../firebase';
import { getTodayString, format12h, BOOKING_TYPES } from '../utils';
import { normalizeEgyptianPhone, buildBookingWhatsAppMessage, sendOrOpenWhatsAppNotification } from '../wapilot';
import { schedule3DayFollowUp } from './followUp';
import { PATIENT_DISCOUNT_REASONS, calculateDiscountValues } from '../discountService';
import { notify } from '../receptionPlatform';
import { slotCapacity, slotProblem, patientsAt, fullTimes, normalizeSlot } from './slotCapacity';

// A doctor's bookings on one day, and how many they take per time (read fresh: they can change it from their app).
async function loadDaySlots(doctorId, date) {
  const [doctorSnap, ...results] = await Promise.allSettled([
    getDoc(doc(db, 'doctors', doctorId)),
    ...['doctorId', 'doctorUID', 'doctorID'].map((field) =>
      getDocs(query(collection(db, 'appointments'), where(field, '==', doctorId), where('date', '==', date)))
    ),
  ]);
  const found = results.filter((r) => r.status === 'fulfilled');
  if (!found.length) throw new Error('تعذر التأكد من المواعيد المحجوزة، حاول تاني.');
  const records = new Map();
  found.forEach((r) => r.value.docs.forEach((d) => records.set(d.id, { ...d.data(), id: d.id })));
  const doctor = doctorSnap.status === 'fulfilled' && doctorSnap.value.exists() ? doctorSnap.value.data() : null;
  return { records: [...records.values()], capacity: slotCapacity(doctor) };
}

// Digits/phone/age straight from the dictated text, used when the AI parser is unreachable.
function extractBookingBasics(text) {
  const t = String(text || '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  const phoneMatch = t.replace(/(\d)[\s-]+(?=\d)/g, '$1').match(/(?:\+?20)?0?1[0125]\d{8}/);
  const ageMatch = t.match(/(\d{1,3})\s*(?:سنة|سنه|عام|سنين)/);
  const age = ageMatch ? Number(ageMatch[1]) : null;
  return { phone: phoneMatch ? phoneMatch[0] : '', age: age && age <= 120 ? age : null };
}

export function useBooking(router, { allowWhatsAppFallback = false, apiBaseUrl = '', simpleSession = false } = {}) {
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
  const [patientAddress, setPatientAddress] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientOccupation, setPatientOccupation] = useState('');
  const [patientMaritalStatus, setPatientMaritalStatus] = useState('');
  const [dictationParsing, setDictationParsing] = useState(false);
  const [dictationError, setDictationError] = useState('');

  // Doctor & Room Selection
  const [selectedDoctorId, setSelectedDoctorId] = useState('');
  const [assignedRoom, setAssignedRoom] = useState('');

  // Dynamic booking types reflecting admin pricing configuration
  const bookingTypes = useMemo(() => {
    return BOOKING_TYPES.map((t) => {
      if (t.id === 'session') return { ...t, defaultPrice: Number(centerSessionPrice || 350) };
      // Assessment / follow-up may be free (0) — only fall back to the default when unset.
      if (t.id === 'assessment') return { ...t, defaultPrice: Number(centerAssessmentPrice ?? 400) || 0 };
      if (t.id === 'followup') return { ...t, defaultPrice: Number(centerFollowupPrice ?? 200) || 0 };
      return t;
    });
  }, [centerSessionPrice, centerAssessmentPrice, centerFollowupPrice]);

  // Booking Type, Service & Package
  const [bookingType, setBookingType] = useState('session');
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [selectedPackageId, setSelectedPackageId] = useState('');
  // Simple mode: the visit is always a regular session at the admin price; extras are added on top.
  const [extraServiceIds, setExtraServiceIds] = useState([]);

  // Date & Time
  const [date, setDate] = useState(getTodayString());
  const [time, setTime] = useState('11:00');
  const [bookedSlots, setBookedSlots] = useState([]); // full times
  const [sharedSlots, setSharedSlots] = useState([]); // one booked, room for a second
  const [slotsLoading, setSlotsLoading] = useState(false);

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
    let current = true;
    setBookedSlots([]);
    setSharedSlots([]);
    setSlotsLoading(Boolean(selectedDoctorId && date));
    async function loadBookedSlots() {
      if (!selectedDoctorId || !date) return;
      try {
        const { records, capacity } = await loadDaySlots(selectedDoctorId, date);
        if (!current) return;
        const full = fullTimes(records, capacity);
        setBookedSlots(full);
        setSharedSlots(
          [...new Set(records.map((r) => normalizeSlot(r.time)))].filter(
            (t) => !full.includes(t) && patientsAt(records, t).length > 0
          )
        );
      } catch (err) {
        console.warn('Error loading booked slots:', err);
      } finally {
        if (current) setSlotsLoading(false);
      }
    }
    loadBookedSlots();
    return () => { current = false; };
  }, [selectedDoctorId, date]);

  const handleSelectDoctor = (id) => {
    setSelectedDoctorId(id);
    const doctor = centerDoctors.find(item => (item.uid || item.id) === id);
    if (doctor?.assignedRoom) setAssignedRoom(doctor.assignedRoom);
  };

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
      const keepsZero = defaultType.id === 'assessment' || defaultType.id === 'followup';
      setSessionFee(String(keepsZero ? defaultType.defaultPrice : (defaultType.defaultPrice || centerSessionPrice || 350)));
      return;
    }
    setSelectedServiceId(srv.id);
    setSessionFee(String(srv.price || centerSessionPrice || 350));
  };

  const toggleExtraService = (srv) => {
    setExtraServiceIds((prev) => {
      const next = prev.includes(srv.id) ? prev.filter((id) => id !== srv.id) : [...prev, srv.id];
      const total = (centerServices || [])
        .filter((s) => next.includes(s.id))
        .reduce((sum, s) => sum + (Number(s.price) || 0), 0);
      setExtraCost(String(total));
      return next;
    });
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
    setPatientAddress(p.address || '');
    setPatientAge(p.age != null && p.age !== '' ? String(p.age) : '');
    setPatientOccupation(p.occupation || '');
    setPatientMaritalStatus(p.maritalStatus || '');
    if (p.packageId && !simpleSession) {
      setSelectedPackageId(p.packageId);
      setBookingType('package_session');
      setSessionFee('0');
    }
    if (Array.isArray(p.diagnoses) && p.diagnoses.length > 0) {
      setDiagnosisOrReason(p.diagnoses.join('، '));
    }
    setPatientSearch('');
  };

  // One-shot dictation: send the whole spoken booking to the AI parser and
  // distribute the result over the form fields (the desk reviews before saving).
  const applyBookingDictation = async (transcript) => {
    const text = String(transcript || '').trim();
    if (!text) {
      setDictationError('سجّل بيانات الحجز بالصوت أولاً.');
      return 0;
    }
    setDictationParsing(true);
    setDictationError('');
    const local = extractBookingBasics(text);
    let fields = {};
    let warned = false;
    try {
      const resp = await fetch(`${apiBaseUrl}/api/reception/parse-booking`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transcript: text,
          today: getTodayString(),
          doctors: centerDoctors.map((d) => ({ id: d.uid || d.id, name: d.name_ar || d.name || '' })),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(data?.error || 'تعذّر تحليل النص المُملى.');
      fields = data.fields || {};
    } catch (err) {
      if (!local.phone && !local.age) {
        setDictationError(`${err.message || 'تعذّر تحليل النص المُملى.'} يمكنك إدخال البيانات يدوياً.`);
        setDictationParsing(false);
        return 0;
      }
      setDictationError('تعذّر الاتصال بالذكاء الاصطناعي — تم ملء الهاتف/السن فقط، أكمل الباقي يدوياً.');
      warned = true;
    }

    const phone = fields.phone || local.phone;
    const age = fields.age || local.age;
    let filled = 0;
    const put = (value, setter) => {
      if (value === null || value === undefined || value === '') return;
      setter(value);
      filled += 1;
    };

    // A dictated phone that matches a registered patient selects that file first.
    const normalized = phone ? normalizeEgyptianPhone(phone) : '';
    const existing = normalized
      ? patients.find((p) => [p.phone, p.mobile].some((v) => v && normalizeEgyptianPhone(v) === normalized))
      : null;
    if (existing) {
      handleSelectExistingPatient(existing);
      filled += 1;
    } else {
      if (fields.patientName) setSelectedPatientId('');
      put(fields.patientName, setPatientName);
      put(phone, setPatientPhone);
    }
    put(age ? String(age) : '', setPatientAge);
    put(fields.occupation, setPatientOccupation);
    put(fields.maritalStatus, setPatientMaritalStatus);
    put(fields.address, setPatientAddress);
    put(fields.diagnosis, setDiagnosisOrReason);
    if (fields.doctorId && centerDoctors.some((d) => (d.uid || d.id) === fields.doctorId)) {
      handleSelectDoctor(fields.doctorId);
      filled += 1;
    }
    put(fields.date, setDate);
    put(fields.time, setTime);
    if (fields.notes) {
      setNotes((prev) => (prev ? `${prev} ${fields.notes}` : fields.notes));
      filled += 1;
    }
    if (filled === 0 && !warned) setDictationError('لم يتم التعرف على بيانات واضحة في النص — حاول مرة أخرى.');
    setDictationParsing(false);
    return filled;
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
    e?.preventDefault();
    if (!patientName.trim()) {
      setErrorMsg('يرجى إدخال اسم المريض أو اختياره من السجل');
      return;
    }
    if (!selectedDoctorId) {
      setErrorMsg('يرجى اختيار الأخصائي المعالج');
      return;
    }
    const patientAgeValue = String(patientAge).trim() === '' ? null : Number(patientAge);
    if (patientAgeValue !== null && (!Number.isFinite(patientAgeValue) || patientAgeValue < 0 || patientAgeValue > 120)) {
      setErrorMsg('يرجى إدخال سن صحيح للمريض');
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
      const extraServices = (centerServices || [])
        .filter((s) => extraServiceIds.includes(s.id))
        .map((s) => ({
          id: s.id,
          name: s.name,
          price: Number(s.price) || 0,
          category: s.category || null,
          doctorSharePercent: Number(s.doctorSharePercent || 50),
          duration: Number(s.duration || 30),
        }));

      const normalizedPhone = patientPhone.trim()
        ? normalizeEgyptianPhone(patientPhone.trim())
        : '';

      // Checked again at save time: someone else may have booked since the screen loaded.
      const day = await loadDaySlots(selectedDoctorId, date);
      const problem = slotProblem(day.records, time, day.capacity, { id: selectedPatientId, name: patientName });
      if (problem) {
        setErrorMsg(problem === 'duplicate'
          ? 'المريض عنده حجز في نفس الميعاد ده.'
          : 'الميعاد اكتمل عند الأخصائي ده، اختار ميعاد تاني.');
        setBookedSlots(fullTimes(day.records, day.capacity));
        return;
      }

      const bookingBatch = writeBatch(db);
      let finalPatientId = selectedPatientId;
      if (!finalPatientId) {
        const newPatientPayload = {
          name: patientName.trim(),
          name_ar: patientName.trim(),
          phone: normalizedPhone,
          mobile: normalizedPhone,
          familyRelation,
          address: patientAddress.trim(),
          age: patientAgeValue,
          occupation: patientOccupation.trim() || null,
          maritalStatus: patientMaritalStatus || null,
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
        const pRef = doc(collection(db, 'patients'));
        bookingBatch.set(pRef, newPatientPayload);
        finalPatientId = pRef.id;
      } else {
        // Keep the registered patient's address and personal data current when the desk adds or edits them.
        const existing = patients.find((p) => p.id === finalPatientId);
        const profileUpdates = {};
        const address = patientAddress.trim();
        if (address && address !== (existing?.address || '')) profileUpdates.address = address;
        if (patientAgeValue !== null && patientAgeValue !== Number(existing?.age)) profileUpdates.age = patientAgeValue;
        const occupation = patientOccupation.trim();
        if (occupation && occupation !== (existing?.occupation || '')) profileUpdates.occupation = occupation;
        if (patientMaritalStatus && patientMaritalStatus !== (existing?.maritalStatus || '')) profileUpdates.maritalStatus = patientMaritalStatus;
        if (Object.keys(profileUpdates).length > 0) {
          bookingBatch.update(doc(db, 'patients', finalPatientId), { ...profileUpdates, updatedAt: serverTimestamp() });
        }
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
        patientAddress: patientAddress.trim(),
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
        extraServices,
        extraServiceNames: extraServices.map((s) => s.name),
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

      const apptRef = doc(collection(db, 'appointments'));
      const sessRef = doc(collection(db, 'sessions'));
      bookingBatch.set(apptRef, { ...appointmentPayload, sessionId: sessRef.id });
      bookingBatch.set(sessRef, {
        ...appointmentPayload,
        appointmentId: apptRef.id,
      });
      await bookingBatch.commit();

      if (selectedPatientId) {
        await updateDoc(doc(db, 'patients', selectedPatientId), {
          associatedDoctors: arrayUnion(selectedDoctorId),
          centerId: centerId || null,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }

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
        await sendOrOpenWhatsAppNotification(normalizedPhone, waMsg, allowWhatsAppFallback).catch(() => {
          notify('تم حفظ الحجز، وتعذّر فتح واتساب لإرسال التأكيد.');
        });
      }

      // Shafy assistant parity: queue the 3-day WhatsApp follow-up for this visit.
      schedule3DayFollowUp(
        { ...appointmentPayload, id: apptRef.id, sessionId: sessRef.id },
        { centerName }
      ).catch(() => {});

      router.push('/');
    } catch (err) {
      console.error('Error creating booking:', err);
      setErrorMsg(err.message || 'حدث خطأ أثناء حفظ الحجز');
    } finally {
      setSaving(false);
    }
  };

  return {
    centerDoctors,
    centerPackages,
    centerRooms,
    centerServices,
    centerSessionPrice,
    patientSearch,
    setPatientSearch,
    selectedPatientId,
    setSelectedPatientId,
    patientName,
    setPatientName,
    patientPhone,
    setPatientPhone,
    familyRelation,
    setFamilyRelation,
    diagnosisOrReason,
    patientAddress,
    setPatientAddress,
    dictationParsing,
    dictationError,
    setDictationError,
    applyBookingDictation,
    patientAge,
    setPatientAge,
    patientOccupation,
    setPatientOccupation,
    patientMaritalStatus,
    setPatientMaritalStatus,
    setDiagnosisOrReason,
    selectedDoctorId,
    handleSelectDoctor,
    assignedRoom,
    setAssignedRoom,
    bookingTypes,
    bookingType,
    selectedServiceId,
    selectedPackageId,
    date,
    setDate,
    time,
    setTime,
    bookedSlots,
    sharedSlots,
    slotsLoading,
    sessionFee,
    setSessionFee,
    extraCost,
    setExtraCost,
    paymentStatus,
    setPaymentStatus,
    paymentMethod,
    setPaymentMethod,
    sendWhatsApp,
    setSendWhatsApp,
    notes,
    setNotes,
    hasDiscount,
    setHasDiscount,
    discountType,
    setDiscountType,
    discountValue,
    setDiscountValue,
    discountReason,
    setDiscountReason,
    customDiscountReason,
    setCustomDiscountReason,
    discountAuthorizedBy,
    setDiscountAuthorizedBy,
    discountNotes,
    setDiscountNotes,
    saving,
    errorMsg,
    handleSelectBookingType,
    handleSelectService,
    extraServiceIds,
    toggleExtraService,
    handleSelectPackage,
    handleSelectExistingPatient,
    matchingPatients,
    generateRandomPhoneId,
    totalBeforeDiscount,
    discountCalc,
    finalPayable,
    handleSubmit,
  };
}
