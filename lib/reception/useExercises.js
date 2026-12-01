import { useState, useEffect, useMemo } from 'react';
import { fetchExercisesFromDb, buildExerciseProgramWhatsAppMessage, sendOrOpenExerciseProgramWhatsApp, normalizeEgyptianPhone, normalizeVideoUrl, getMissingPrescriptionVideo } from '../exerciseService';
import { db } from '../firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { notify, copyText } from '../receptionPlatform';
import { saveExercisePrescription } from '../exercisePrescriptionHistory';

export function useExercises({
  initialPatient = null,
  patientsList = [],
  currentDoctorName = '',
  currentDoctorUid = '',
  centerName = '',
  centerId = '',
  openProgramOnAdd = true,
}) {
  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMuscle, setSelectedMuscle] = useState('all');
  const [selectedEquipment, setSelectedEquipment] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLevel, setSelectedLevel] = useState('all');

  // Exercise List & Pagination State (Ultra-Fast 873+ exercises)
  const [exercises, setExercises] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isOffline, setIsOffline] = useState(false);

  // Active posture image index per exercise (card dual-image preview: 0 = start, 1 = movement)
  const [activeImageIndexes, setActiveImageIndexes] = useState({});
  // Track failed image URLs gracefully so cards never break
  const [failedImages, setFailedImages] = useState({});

  // Full Clinical Details Modal State ("نبين كل التفاصيل")
  const [selectedExerciseForModal, setModalExercise] = useState(null);
  const [modalVideoUrlDraft, setModalVideoUrlDraft] = useState('');

  // Shared Center Video Links per Exercise (Synced between Doctor, Admin, and Reception)
  const [centerExerciseVideos, setCenterExerciseVideos] = useState({});
  const [savingVideoId, setSavingVideoId] = useState(null);

  // Image Zoom Modal State
  const [previewImageUrl, setPreviewImageUrl] = useState(null);

  // Prescription Cart (الروشتة العلاجية المنزلية)
  const [selectedExercises, setSelectedExercises] = useState([]);
  const [isPrescriptionDrawerOpen, setIsPrescriptionDrawerOpen] = useState(false);

  // Patient Info for WhatsApp
  const [patientName, setPatientName] = useState(initialPatient?.name || initialPatient?.name_ar || '');
  const [patientId, setPatientId] = useState(initialPatient?.id || null);
  const [patientPhone, setPatientPhone] = useState(initialPatient?.phone || initialPatient?.mobile || '');
  const [diagnosis, setDiagnosis] = useState(
    initialPatient?.diagnosis ||
    (Array.isArray(initialPatient?.diagnoses) ? initialPatient.diagnoses[0] : '') ||
    ''
  );
  const [generalNotes, setGeneralNotes] = useState('');

  useEffect(() => {
    if (!initialPatient) return;
    setPatientId(initialPatient.id || null);
    setPatientName(initialPatient.name || initialPatient.name_ar || '');
    setPatientPhone(initialPatient.phone || initialPatient.mobile || '');
    setDiagnosis(initialPatient.diagnosis || initialPatient.diagnoses?.[0] || '');
  }, [initialPatient]);

  // WhatsApp Preview Modal
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewMessageText, setPreviewMessageText] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [savingPrescription, setSavingPrescription] = useState(false);

  // Quick preset chips for dosages
  const DOSAGE_PRESETS = [
    { label: '3×10', sets: '3 مجموعات', reps: '10 تكرارات', hold: 'ثبات ثانيتين' },
    { label: '3×12', sets: '3 مجموعات', reps: '12 تكراراً', hold: 'ثبات ثانيتين' },
    { label: '3×15', sets: '3 مجموعات', reps: '15 تكراراً', hold: 'ثبات ثانيتين' },
    { label: 'ثبات 15 ث', sets: '3 مجموعات', reps: '3 تكرارات', hold: 'ثبات 15 ثانية' },
    { label: 'ثبات 20 ث', sets: 'مجموعتان', reps: '3 تكرارات', hold: 'ثبات 20 ثانية' },
    { label: 'ثبات 30 ث', sets: '3 مجموعات', reps: '3 تكرارات', hold: 'ثبات 30 ثانية' },
  ];

  const FREQUENCY_PRESETS = [
    'مرتين يومياً (صباحاً ومساءً)',
    'مرة يومياً',
    '3 مرات يومياً',
    'يوم بعد يوم (3 مرات أسبوعياً)',
  ];

  const PRECAUTION_PRESETS = [
    'تنفس بانتظام طوال التمرين ولا تحبس النفس',
    'توقف فوراً عند الشعور بألم حاد في المفصل',
    'كمادات دافئة لمدة 10 دقائق بعد التمرين',
    'الحفاظ على استقامة الظهر وتجنب التحديب',
    'الأداء ببطء وتحكم دون أي حركات مفاجئة',
  ];

  // Load shared center exercise video links (shared across Doctor, Admin & Reception)
  useEffect(() => {
    let active = true;
    setCenterExerciseVideos({});
    async function loadCenterExerciseVideos() {
      if (!db || !centerId) return;
      try {
        const snap = await getDoc(doc(db, 'physio_centers', centerId));
        if (active && snap.exists()) {
          const data = snap.data();
          if (data?.exerciseVideos && typeof data.exerciseVideos === 'object') {
            setCenterExerciseVideos(data.exerciseVideos);
          }
        }
      } catch (err) {
        console.warn('Could not load center exercise videos:', err);
      }
    }
    loadCenterExerciseVideos();
    return () => {
      active = false;
    };
  }, [centerId]);

  const setSelectedExerciseForModal = (exercise) => {
    setModalExercise(exercise);
    if (!exercise) return;

    const selected = selectedExercises.find((item) => item.id === exercise.id);
    setModalVideoUrlDraft(
      selected?.prescribedVideoUrl ??
        (normalizeVideoUrl(centerExerciseVideos[exercise.id]) || normalizeVideoUrl(exercise.videoUrl))
    );
  };

  const handleSaveCenterExerciseVideo = async (exerciseId, rawUrl) => {
    if (savingVideoId !== null) return;
    const cleanUrl = normalizeVideoUrl(rawUrl);
    if (!cleanUrl) {
      showToast('يرجى لصق رابط فيديو صالح أولاً');
      return;
    }
    setSelectedExercises((prev) =>
      prev.map((item) =>
        item.id === exerciseId ? { ...item, prescribedVideoUrl: cleanUrl } : item
      )
    );

    if (!db || !centerId) {
      showToast('تم حفظ رابط الفيديو في الجلسة الحالية 🎥');
      return;
    }

    try {
      setSavingVideoId(exerciseId);
      await setDoc(
        doc(db, 'physio_centers', centerId),
        {
          exerciseVideos: { [exerciseId]: cleanUrl },
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setCenterExerciseVideos((prev) => ({ ...prev, [exerciseId]: cleanUrl }));
      showToast('تم حفظ رابط الفيديو افتراضياً للتمرين لجميع طاقم المركز 🎥');
    } catch (err) {
      console.warn('Could not save center exercise video link:', err);
      showToast('تعذّر حفظ الرابط كافتراضي للمركز');
    } finally {
      setSavingVideoId(null);
    }
  };

  // Load exercises instantly (page 1) when filters or search change
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setErrorMsg('');
      setPage(1);
      try {
        const res = await fetchExercisesFromDb({
          q: searchQuery,
          muscle_group: selectedMuscle,
          equipment: selectedEquipment,
          category: selectedCategory,
          level: selectedLevel,
          page: 1,
          per_page: 24,
        });
        if (active) {
          setExercises(res.exercises || []);
          setTotalCount(res.total || 0);
          setHasMore(Boolean(res.hasMore));
          setIsOffline(Boolean(res.isOfflineFallback));
        }
      } catch (err) {
        if (active) setErrorMsg('تعذر جلب التمارين من قاعدة البيانات، يرجى المحاولة لاحقاً');
      } finally {
        if (active) setLoading(false);
      }
    };

    const timer = setTimeout(() => {
      load();
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery, selectedMuscle, selectedEquipment, selectedCategory, selectedLevel]);

  // Load More Exercises (Pagination / Infinite Batching)
  const handleLoadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    const nextPage = page + 1;
    try {
      const res = await fetchExercisesFromDb({
        q: searchQuery,
        muscle_group: selectedMuscle,
        equipment: selectedEquipment,
        category: selectedCategory,
        level: selectedLevel,
        page: nextPage,
        per_page: 24,
      });
      setExercises(res.exercises || []);
      setTotalCount(res.total || 0);
      setPage(nextPage);
      setHasMore(Boolean(res.hasMore));
    } catch (err) {
      console.warn('Error loading more exercises:', err);
    } finally {
      setLoadingMore(false);
    }
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  // Toggle exercise card image between start (0) and movement (1)
  const handleToggleCardImage = (exerciseId, index, e) => {
    if (e) e.stopPropagation();
    setActiveImageIndexes((prev) => ({
      ...prev,
      [exerciseId]: index,
    }));
  };

  // Toggle exercise in prescription
  const handleToggleExercise = (exercise, overrideVideoUrl = null) => {
    const exists = selectedExercises.find((x) => x.id === exercise.id);
    if (exists) {
      setSelectedExercises((prev) => prev.filter((x) => x.id !== exercise.id));
      showToast(`تم حذف "${exercise.name_ar || exercise.name}" من الروشتة`);
    } else {
      const resolvedVideoUrl =
        overrideVideoUrl !== null
          ? overrideVideoUrl
          : normalizeVideoUrl(centerExerciseVideos[exercise.id]) || normalizeVideoUrl(exercise.videoUrl);
      const newItem = {
        ...exercise,
        prescribedSets: exercise.defaultSets || '3 مجموعات',
        prescribedReps: exercise.defaultReps || '10-12 تكراراً',
        prescribedHoldTime: exercise.defaultHoldTime || 'ثبات 5 ثوانٍ',
        prescribedFrequency: exercise.defaultFrequency || 'مرتين يومياً',
        prescribedVideoUrl: resolvedVideoUrl,
        prescribedNotes: '',
      };
      setSelectedExercises((prev) => [...prev, newItem]);
      if (openProgramOnAdd) setIsPrescriptionDrawerOpen(true);
      showToast(`تمت إضافة "${exercise.name_ar || exercise.name}" إلى الروشتة ✨`);
    }
  };

  // Apply quick dosage preset to an exercise
  const handleApplyDosagePreset = (exerciseId, preset) => {
    setSelectedExercises((prev) =>
      prev.map((item) => {
        if (item.id === exerciseId) {
          return {
            ...item,
            prescribedSets: `${preset.sets} × ${preset.reps}`,
            prescribedReps: preset.reps,
            prescribedHoldTime: preset.hold,
          };
        }
        return item;
      })
    );
  };

  // Apply quick frequency preset
  const handleApplyFrequencyPreset = (exerciseId, freq) => {
    setSelectedExercises((prev) =>
      prev.map((item) => (item.id === exerciseId ? { ...item, prescribedFrequency: freq } : item))
    );
  };

  // Append precaution note chip
  const handleAppendPrecautionNote = (exerciseId, note) => {
    setSelectedExercises((prev) =>
      prev.map((item) => {
        if (item.id === exerciseId) {
          const current = (item.prescribedNotes || '').trim();
          const updated = current ? `${current} • ${note}` : note;
          return { ...item, prescribedNotes: updated };
        }
        return item;
      })
    );
  };

  // Update specific exercise prescription field
  const handleUpdateExerciseParam = (id, field, value) => {
    setSelectedExercises((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  // Patient selection handler from dropdown
  const handleSelectPatientDropdown = (patientId) => {
    if (!patientId) return;
    const found = patientsList.find((p) => p.id === patientId);
    if (found) {
      setPatientId(found.id);
      setPatientName(found.name || found.name_ar || '');
      setPatientPhone(found.phone || found.mobile || '');
      setDiagnosis(found.diagnosis || (Array.isArray(found.diagnoses) ? found.diagnoses[0] : '') || '');
    }
  };

  const program = useMemo(() => ({
    patientName: patientName.trim() || 'المريض العزيز',
    doctorName: currentDoctorName || 'أخصائي العلاج الطبيعي',
    centerName: centerName || 'مركز شافي للتأهيل والعلاج الطبيعي',
    diagnosis: diagnosis.trim(),
    exercises: selectedExercises,
    generalNotes: generalNotes.trim(),
  }), [patientName, currentDoctorName, centerName, diagnosis, selectedExercises, generalNotes]);

  const currentFormattedMessage = useMemo(() => buildExerciseProgramWhatsAppMessage(program), [program]);

  const saveCurrentPrescription = (cleanPhone, format) => saveExercisePrescription({
    ...program,
    patientId: patientId,
    patientName,
    patientPhone: cleanPhone,
    doctorUid: currentDoctorUid,
    doctorName: currentDoctorName,
    centerId,
    centerName,
    format,
  });

  const handleSavePdf = async () => {
    const cleanPhone = normalizeEgyptianPhone(patientPhone);
    try {
      await saveCurrentPrescription(cleanPhone, 'pdf');
    } catch (error) {
      console.warn('Could not record PDF prescription in Firestore:', error);
      throw Object.assign(new Error('PDF prescription save failed'), {
        userMessage: 'تعذّر حفظ الروشتة. حاول تجهيز الملف مرة أخرى.',
      });
    }
  };

  const hasRequiredVideoLinks = () => {
    const exercise = getMissingPrescriptionVideo(selectedExercises);
    if (!exercise) return true;
    notify(`أضف رابط فيديو صالح للتمرين «${exercise.name_ar || exercise.name}» قبل مشاركة الروشتة.`);
    return false;
  };

  // Open Preview Modal
  const handleOpenPreviewModal = () => {
    if (selectedExercises.length === 0) {
      notify('يرجى اختيار تمرين واحد على الأقل أولاً لإرساله للمريض');
      return;
    }
    if (!hasRequiredVideoLinks()) return;
    setPreviewMessageText(currentFormattedMessage);
    setShowPreviewModal(true);
  };

  // Direct WhatsApp Send
  const handleSendWhatsApp = async () => {
    if (savingPrescription) return;
    if (selectedExercises.length === 0) {
      notify('يرجى اختيار تمرين واحد على الأقل قبل الإرسال');
      return;
    }
    if (!hasRequiredVideoLinks()) return;
    const cleanPhone = normalizeEgyptianPhone(patientPhone);
    if (!cleanPhone || cleanPhone.length < 10) {
      notify('يرجى إدخال رقم هاتف صحيح للمريض (موبايل مصري أو دولي مسبوقاً بكود الدولة)');
      return;
    }

    try {
      setSavingPrescription(true);

      try {
        await saveCurrentPrescription(cleanPhone);
      } catch (error) {
        console.warn('Could not record exercise prescription in Firestore:', error);
        notify('تعذّر حفظ الروشتة. حاول مرة أخرى قبل إرسالها.');
        return;
      }

      // Open WhatsApp Web or Mobile
      const result = await sendOrOpenExerciseProgramWhatsApp({
        phone: cleanPhone,
        message: currentFormattedMessage,
        openFallbackWindow: true,
      });
      if (!result.success) throw new Error(result.error);

      showToast('جاري فتح تطبيق واتساب لإرسال التمارين للمريض 📲');
      setShowPreviewModal(false);
    } catch (err) {
      notify('حدث خطأ أثناء إرسال رسالة الواتساب: ' + err.message);
    } finally {
      setSavingPrescription(false);
    }
  };

  // Copy message to clipboard
  const handleCopyMessage = async () => {
    if (!selectedExercises.length || !hasRequiredVideoLinks()) return;
    try {
      await copyText(currentFormattedMessage);
      showToast('تم نسخ نص الروشتة بالكامل إلى الحافظة 📋');
    } catch {
      notify('تعذّر نسخ النص. حاول مرة أخرى.');
    }
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedMuscle('all');
    setSelectedEquipment('all');
    setSelectedCategory('all');
    setSelectedLevel('all');
  };

  const hasActiveFilters =
    searchQuery ||
    selectedMuscle !== 'all' ||
    selectedEquipment !== 'all' ||
    selectedCategory !== 'all' ||
    selectedLevel !== 'all';

  return {
    searchQuery,
    setSearchQuery,
    selectedMuscle,
    setSelectedMuscle,
    selectedEquipment,
    setSelectedEquipment,
    selectedCategory,
    setSelectedCategory,
    selectedLevel,
    setSelectedLevel,
    exercises,
    totalCount,
    hasMore,
    loading,
    loadingMore,
    errorMsg,
    isOffline,
    activeImageIndexes,
    failedImages,
    setFailedImages,
    selectedExerciseForModal,
    setSelectedExerciseForModal,
    modalVideoUrlDraft,
    setModalVideoUrlDraft,
    centerExerciseVideos,
    savingVideoId,
    handleSaveCenterExerciseVideo,
    previewImageUrl,
    setPreviewImageUrl,
    selectedExercises,
    isPrescriptionDrawerOpen,
    setIsPrescriptionDrawerOpen,
    patientName,
    setPatientName,
    patientId,
    setPatientId,
    patientPhone,
    setPatientPhone,
    diagnosis,
    setDiagnosis,
    generalNotes,
    setGeneralNotes,
    showPreviewModal,
    setShowPreviewModal,
    previewMessageText,
    program,
    handleSavePdf,
    toastMsg,
    savingPrescription,
    DOSAGE_PRESETS,
    PRECAUTION_PRESETS,
    handleLoadMore,
    handleToggleCardImage,
    handleToggleExercise,
    handleApplyDosagePreset,
    handleAppendPrecautionNote,
    handleUpdateExerciseParam,
    handleSelectPatientDropdown,
    handleOpenPreviewModal,
    handleSendWhatsApp,
    handleCopyMessage,
    handleResetFilters,
    hasActiveFilters,
    FREQUENCY_PRESETS,
    handleApplyFrequencyPreset,
  };
}
