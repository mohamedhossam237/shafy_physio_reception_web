import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Search,
  Dumbbell,
  Send,
  Plus,
  Check,
  Trash2,
  Copy,
  Eye,
  ExternalLink,
  Sparkles,
  Activity,
  Layers,
  ChevronDown,
  ChevronUp,
  X,
  MessageCircle,
  FileText,
  User,
  Phone,
  HelpCircle,
  Info,
  Clock,
  ShieldAlert,
  Award,
  RefreshCw,
  Zap,
  Video,
  Save,
} from 'lucide-react';
import {
  fetchExercisesFromDb,
  MUSCLE_GROUPS,
  EQUIPMENT_OPTIONS,
  DIFFICULTY_LEVELS,
  CATEGORIES,
  translateMuscle,
  translateEquipment,
  translateMechanic,
  translateForce,
  translateLevel,
  buildExerciseProgramWhatsAppMessage,
  sendOrOpenExerciseProgramWhatsApp,
  normalizeEgyptianPhone,
  normalizeVideoUrl,
  getPrescriptionVideoUrl,
  getMissingPrescriptionVideo,
  buildExerciseYouTubeSearchUrl,
} from '@/lib/exerciseService';
import { db } from '@/lib/firebase';
import { collection, addDoc, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';

export default function ExerciseLibraryView({
  initialPatient = null,
  patientsList = [],
  currentDoctorName = '',
  currentDoctorUid = '',
  centerName = '',
  centerId = '',
  onClose = null,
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
  const [selectedPatientId, setSelectedPatientId] = useState(initialPatient?.id || null);
  const [patientName, setPatientName] = useState(initialPatient?.name || initialPatient?.name_ar || '');
  const [patientPhone, setPatientPhone] = useState(initialPatient?.phone || initialPatient?.mobile || '');
  const [diagnosis, setDiagnosis] = useState(
    initialPatient?.diagnosis ||
    (Array.isArray(initialPatient?.diagnoses) ? initialPatient.diagnoses[0] : '') ||
    ''
  );
  const [generalNotes, setGeneralNotes] = useState('');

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

  // Save a default video link for an exercise to the center library (shared by Doctor, Admin & Reception)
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
      setIsPrescriptionDrawerOpen(true);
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
      setSelectedPatientId(found.id);
      setPatientName(found.name || found.name_ar || '');
      setPatientPhone(found.phone || found.mobile || '');
      setDiagnosis(found.diagnosis || (Array.isArray(found.diagnoses) ? found.diagnoses[0] : '') || '');
    }
  };

  // Build current message text
  const currentFormattedMessage = useMemo(() => {
    return buildExerciseProgramWhatsAppMessage({
      patientName: patientName.trim() || 'المريض العزيز',
      doctorName: currentDoctorName || 'أخصائي العلاج الطبيعي',
      centerName: centerName || 'مركز شافي للتأهيل والعلاج الطبيعي',
      diagnosis: diagnosis.trim(),
      exercises: selectedExercises,
      generalNotes: generalNotes.trim(),
    });
  }, [patientName, currentDoctorName, centerName, diagnosis, selectedExercises, generalNotes]);

  const hasRequiredVideoLinks = () => {
    const exercise = getMissingPrescriptionVideo(selectedExercises);
    if (!exercise) return true;
    alert(`أضف رابط فيديو صالح للتمرين «${exercise.name_ar || exercise.name}» قبل مشاركة الروشتة.`);
    return false;
  };

  // Open Preview Modal
  const handleOpenPreviewModal = () => {
    if (selectedExercises.length === 0) {
      alert('يرجى اختيار تمرين واحد على الأقل أولاً لإرساله للمريض');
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
      alert('يرجى اختيار تمرين واحد على الأقل قبل الإرسال');
      return;
    }
    if (!hasRequiredVideoLinks()) return;
    const cleanPhone = normalizeEgyptianPhone(patientPhone);
    if (!cleanPhone || cleanPhone.length < 10) {
      alert('يرجى إدخال رقم هاتف صحيح للمريض (موبايل مصري أو دولي مسبوقاً بكود الدولة)');
      return;
    }

    try {
      setSavingPrescription(true);

      // Save to Firestore history
      if (db && (selectedPatientId || initialPatient?.id || centerId)) {
        try {
          await addDoc(collection(db, 'exercise_prescriptions'), {
            patientId: selectedPatientId || initialPatient?.id || null,
            patientName: patientName.trim(),
            patientPhone: cleanPhone,
            doctorUid: currentDoctorUid || null,
            doctorName: currentDoctorName || 'أخصائي المركز',
            centerId: centerId || null,
            centerName: centerName || 'مركز شافي',
            diagnosis: diagnosis.trim() || '',
            exercisesCount: selectedExercises.length,
            exercises: selectedExercises.map((e) => ({
              id: e.id,
              name: e.name,
              name_ar: e.name_ar || e.name,
              muscle_group: e.muscle_group,
              sets: e.prescribedSets || e.defaultSets,
              reps: e.prescribedReps || e.defaultReps,
              holdTime: e.prescribedHoldTime || e.defaultHoldTime,
              frequency: e.prescribedFrequency || e.defaultFrequency,
              videoUrl: getPrescriptionVideoUrl(e),
              notes: e.prescribedNotes || '',
              images: e.images || [],
            })),
            generalNotes: generalNotes.trim(),
            sentViaWhatsApp: true,
            createdAt: serverTimestamp(),
          });
        } catch (dbErr) {
          console.warn('Could not record exercise prescription in Firestore:', dbErr);
          alert('تعذّر حفظ الروشتة. حاول مرة أخرى قبل إرسالها.');
          return;
        }
      }

      // Open WhatsApp Web or Mobile
      await sendOrOpenExerciseProgramWhatsApp({
        phone: cleanPhone,
        message: currentFormattedMessage,
        openFallbackWindow: true,
      });

      showToast('جاري فتح تطبيق واتساب لإرسال التمارين للمريض 📲');
      setShowPreviewModal(false);
    } catch (err) {
      alert('حدث خطأ أثناء إرسال رسالة الواتساب: ' + err.message);
    } finally {
      setSavingPrescription(false);
    }
  };

  // Copy message to clipboard
  const handleCopyMessage = () => {
    if (!selectedExercises.length || !hasRequiredVideoLinks()) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(currentFormattedMessage);
      showToast('تم نسخ نص الروشتة بالكامل إلى الحافظة 📋');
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

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: '100%',
        minHeight: '100%',
        direction: 'rtl',
        boxSizing: 'border-box',
        overflowX: 'hidden',
      }}
    >
      {/* Toast Notification */}
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            top: '24px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#0f172a',
            color: '#ffffff',
            padding: '12px 26px',
            borderRadius: '14px',
            boxShadow: '0 12px 30px rgba(0,0,0,0.25)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            fontWeight: 800,
            fontSize: '0.92rem',
            border: '1px solid rgba(255,255,255,0.15)',
          }}
        >
          <Sparkles size={18} color="#38bdf8" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #064e3b 0%, #0d9488 55%, #14b8a6 100%)',
          borderRadius: '20px',
          padding: '24px 28px',
          color: '#ffffff',
          marginBottom: '20px',
          boxShadow: '0 10px 25px rgba(13, 148, 136, 0.22)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        <div style={{ flex: 1, minWidth: '260px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '14px',
                background: 'rgba(255, 255, 255, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                flexShrink: 0,
              }}
            >
              <Dumbbell size={26} color="#ffffff" />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 900, letterSpacing: '-0.02em' }}>
                مكتبة التمارين العلاجية والتأهيل المنزلي 🏋️‍♂️
              </h1>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '4px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    background: 'rgba(255,255,255,0.2)',
                    fontSize: '0.72rem',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontWeight: 800,
                  }}
                >
                  873+ تمرين طبي
                </span>
                <span
                  style={{
                    background: 'rgba(16, 185, 129, 0.35)',
                    fontSize: '0.72rem',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <Zap size={12} /> تحميل فوري (1ms)
                </span>
                <span
                  style={{
                    background: 'rgba(255,255,255,0.2)',
                    fontSize: '0.72rem',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontWeight: 700,
                  }}
                >
                  وضعيتان للحركة لكل تمرين 🔄
                </span>
              </div>
            </div>
          </div>
          <p style={{ margin: '8px 0 0 0', fontSize: '0.85rem', opacity: 0.95, lineHeight: 1.6 }}>
            مكتبة طبية شاملة ومترجمة للمصطلحات التأهيلية. يمكنك معاينة وضعية البداية والحركة، وتخصيص الجرعات الحركية،
            وإرسالها مباشرة للمريض عبر واتساب مدعمة بالصور والخطوات.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {/* Floating Prescription Drawer Toggle Button */}
          <button
            type="button"
            onClick={() => setIsPrescriptionDrawerOpen(!isPrescriptionDrawerOpen)}
            style={{
              background: '#ffffff',
              color: '#0f766e',
              border: 'none',
              padding: '12px 18px',
              borderRadius: '14px',
              fontWeight: 900,
              fontSize: '0.9rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 6px 18px rgba(0,0,0,0.12)',
              transition: 'transform 0.15s ease',
            }}
          >
            <Send size={18} />
            <span>روشتة التمارين ({selectedExercises.length})</span>
            {selectedExercises.length > 0 && (
              <span
                style={{
                  background: '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.74rem',
                  padding: '2px 7px',
                  borderRadius: '10px',
                  fontWeight: 900,
                }}
              >
                {selectedExercises.length}
              </span>
            )}
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="إغلاق المكتبة"
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                color: '#ffffff',
                padding: '11px',
                borderRadius: '14px',
                cursor: 'pointer',
              }}
            >
              <X size={20} />
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Responsive Bounded Columns (minmax(0, 1fr) prevents ANY horizontal clipping) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isPrescriptionDrawerOpen ? 'minmax(0, 1fr) 380px' : 'minmax(0, 1fr)',
          gap: '20px',
          alignItems: 'start',
          width: '100%',
          maxWidth: '100%',
          boxSizing: 'border-box',
        }}
      >
        {/* Left Column: Search, Muscle Filter Tabs, Exercise Cards */}
        <div style={{ minWidth: 0, width: '100%', maxWidth: '100%', boxSizing: 'border-box' }}>
          {/* Search Box & Multi-Filter Toolbar */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '18px',
              padding: '18px 20px',
              border: '1px solid #e2e8f0',
              marginBottom: '18px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.02)',
              boxSizing: 'border-box',
              width: '100%',
            }}
          >
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
              {/* Search input */}
              <div style={{ flex: 1, minWidth: '220px', position: 'relative' }}>
                <Search
                  size={18}
                  color="#94a3b8"
                  style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder="ابحث باسم التمرين، العضلة، أو الحالة (مثال: ركبة، رقبة، ظهر، Cat Stretch، Squat)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 40px 11px 14px',
                    borderRadius: '12px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.86rem',
                    fontFamily: 'inherit',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    style={{
                      position: 'absolute',
                      left: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      border: 'none',
                      background: 'transparent',
                      cursor: 'pointer',
                      color: '#94a3b8',
                    }}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>

              {/* Equipment Selector */}
              <div style={{ minWidth: '160px', flex: '0 1 auto' }}>
                <select
                  value={selectedEquipment}
                  onChange={(e) => setSelectedEquipment(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.82rem',
                    fontFamily: 'inherit',
                    background: '#f8fafc',
                    cursor: 'pointer',
                    fontWeight: 700,
                    boxSizing: 'border-box',
                  }}
                >
                  {EQUIPMENT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Level Selector */}
              <div style={{ minWidth: '140px', flex: '0 1 auto' }}>
                <select
                  value={selectedLevel}
                  onChange={(e) => setSelectedLevel(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.82rem',
                    fontFamily: 'inherit',
                    background: '#f8fafc',
                    cursor: 'pointer',
                    fontWeight: 700,
                    boxSizing: 'border-box',
                  }}
                >
                  {DIFFICULTY_LEVELS.map((lvl) => (
                    <option key={lvl.id} value={lvl.id}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Category Selector */}
              <div style={{ minWidth: '140px', flex: '0 1 auto' }}>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1.5px solid #cbd5e1',
                    fontSize: '0.82rem',
                    fontFamily: 'inherit',
                    background: '#f8fafc',
                    cursor: 'pointer',
                    fontWeight: 700,
                    boxSizing: 'border-box',
                  }}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Reset Filters Button */}
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  title="مسح جميع الفلاتر"
                  style={{
                    background: '#fef2f2',
                    color: '#ef4444',
                    border: '1px solid #fecaca',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    cursor: 'pointer',
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <RefreshCw size={14} />
                  <span>إعادة ضبط</span>
                </button>
              )}
            </div>

            {/* Muscle Group Filter Pills (Properly bounded with overflowX) */}
            <div
              style={{
                display: 'flex',
                gap: '8px',
                overflowX: 'auto',
                maxWidth: '100%',
                width: '100%',
                paddingTop: '14px',
                paddingBottom: '8px',
                marginTop: '14px',
                borderTop: '1px solid #f1f5f9',
                scrollbarWidth: 'thin',
                boxSizing: 'border-box',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              {MUSCLE_GROUPS.map((m) => {
                const active = selectedMuscle === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMuscle(m.id)}
                    style={{
                      whiteSpace: 'nowrap',
                      padding: '7px 14px',
                      borderRadius: '24px',
                      border: `1.5px solid ${active ? '#0d9488' : '#e2e8f0'}`,
                      background: active ? '#f0fdfa' : '#ffffff',
                      color: active ? '#0f766e' : '#475569',
                      fontWeight: active ? 900 : 700,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      transition: 'all 0.15s ease',
                      flexShrink: 0,
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Status & Results Count Bar */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '16px',
              padding: '0 4px',
              flexWrap: 'wrap',
              gap: '8px',
              width: '100%',
              boxSizing: 'border-box',
            }}
          >
            <div style={{ fontSize: '0.88rem', color: '#475569', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span>
                عرض {exercises.length} من أصل <strong>{totalCount}</strong> تمرين متاح
              </span>
              {hasActiveFilters && (
                <span
                  style={{
                    background: '#e0f2fe',
                    color: '#0369a1',
                    fontSize: '0.72rem',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontWeight: 800,
                  }}
                >
                  نتائج مفلترة
                </span>
              )}
            </div>

            {selectedExercises.length > 0 && !isPrescriptionDrawerOpen && (
              <button
                type="button"
                onClick={() => setIsPrescriptionDrawerOpen(true)}
                style={{
                  background: '#f0fdfa',
                  color: '#0f766e',
                  border: '1.5px solid #99f6e4',
                  padding: '7px 14px',
                  borderRadius: '10px',
                  fontSize: '0.82rem',
                  fontWeight: 900,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <span>عرض روشتة المريض ({selectedExercises.length} تمرين)</span>
                <span>←</span>
              </button>
            )}
          </div>

          {/* Exercises Grid (Self-adjusting without clipping) */}
          {loading ? (
            <div
              style={{
                background: '#ffffff',
                borderRadius: '20px',
                padding: '60px 20px',
                textAlign: 'center',
                color: '#64748b',
                border: '1px solid #e2e8f0',
              }}
            >
              <Activity size={36} color="#0d9488" style={{ animation: 'spin 1.2s linear infinite' }} />
              <div style={{ marginTop: '14px', fontWeight: 900, fontSize: '1.05rem', color: '#0f172a' }}>
                جاري فهرسة وتحميل التمارين الطبية الفورية...
              </div>
            </div>
          ) : exercises.length === 0 ? (
            <div
              style={{
                background: '#ffffff',
                borderRadius: '20px',
                padding: '60px 20px',
                textAlign: 'center',
                border: '2px dashed #cbd5e1',
                color: '#64748b',
              }}
            >
              <Dumbbell size={48} color="#cbd5e1" style={{ margin: '0 auto 14px auto' }} />
              <div style={{ fontWeight: 900, fontSize: '1.1rem', color: '#1e293b' }}>
                لم يتم العثور على أي تمارين مطابقة لبحثك
              </div>
              <div style={{ fontSize: '0.85rem', marginTop: '8px', color: '#64748b' }}>
                جرّب البحث باسم عضلة أخرى أو اضغط على "إعادة ضبط" لعرض كافة التمارين المتاحة.
              </div>
              <button
                type="button"
                onClick={handleResetFilters}
                style={{
                  marginTop: '16px',
                  background: '#0d9488',
                  color: '#ffffff',
                  border: 'none',
                  padding: '10px 20px',
                  borderRadius: '10px',
                  fontWeight: 800,
                  fontSize: '0.86rem',
                  cursor: 'pointer',
                }}
              >
                عرض كل الـ 873 تمرين
              </button>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 255px), 1fr))',
                  gap: '16px',
                  width: '100%',
                  maxWidth: '100%',
                  boxSizing: 'border-box',
                }}
              >
                {exercises.map((exercise) => {
                  const isSelected = selectedExercises.some((x) => x.id === exercise.id);
                  const hasImages = Array.isArray(exercise.images) && exercise.images.length > 0;
                  const activeImgIdx = activeImageIndexes[exercise.id] || 0;
                  const currentImage = hasImages ? exercise.images[activeImgIdx] || exercise.images[0] : null;
                  const imgKey = `${exercise.id}_${activeImgIdx}`;
                  const isImgFailed = failedImages[imgKey];

                  const levelColor =
                    exercise.level === 'beginner'
                      ? '#16a34a'
                      : exercise.level === 'intermediate'
                      ? '#d97706'
                      : '#dc2626';

                  return (
                    <div
                      key={exercise.id}
                      style={{
                        background: '#ffffff',
                        borderRadius: '18px',
                        border: `2px solid ${isSelected ? '#0d9488' : '#e2e8f0'}`,
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column',
                        boxShadow: isSelected
                          ? '0 8px 24px rgba(13, 148, 136, 0.18)'
                          : '0 2px 8px rgba(0,0,0,0.03)',
                        transition: 'all 0.2s ease',
                        boxSizing: 'border-box',
                        minWidth: 0,
                      }}
                    >
                      {/* Exercise Image Demonstration Container */}
                      <div
                        style={{
                          position: 'relative',
                          height: '185px',
                          background: '#f8fafc',
                          overflow: 'hidden',
                          boxSizing: 'border-box',
                        }}
                      >
                        {hasImages && currentImage && !isImgFailed ? (
                          <>
                            <img
                              src={currentImage}
                              alt={exercise.name}
                              loading="lazy"
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'cover',
                                cursor: 'pointer',
                                display: 'block',
                              }}
                              onClick={() => setSelectedExerciseForModal(exercise)}
                              title="انقر لفتح التفاصيل الكاملة وتكبير الحركة"
                              onError={() => {
                                setFailedImages((prev) => ({ ...prev, [imgKey]: true }));
                              }}
                            />

                            {/* Dual Image Posture Switcher Buttons: Bottom Right */}
                            {exercise.images.length > 1 && (
                              <div
                                style={{
                                  position: 'absolute',
                                  bottom: '8px',
                                  right: '8px',
                                  display: 'flex',
                                  gap: '3px',
                                  background: 'rgba(15, 23, 42, 0.8)',
                                  backdropFilter: 'blur(4px)',
                                  padding: '3px 4px',
                                  borderRadius: '8px',
                                  zIndex: 2,
                                }}
                              >
                                <button
                                  type="button"
                                  onClick={(e) => handleToggleCardImage(exercise.id, 0, e)}
                                  style={{
                                    border: 'none',
                                    background: activeImgIdx === 0 ? '#0d9488' : 'transparent',
                                    color: '#ffffff',
                                    padding: '3px 7px',
                                    borderRadius: '5px',
                                    fontSize: '0.66rem',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                  }}
                                  title="وضعية البداية"
                                >
                                  1 البداية
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleToggleCardImage(exercise.id, 1, e)}
                                  style={{
                                    border: 'none',
                                    background: activeImgIdx === 1 ? '#0d9488' : 'transparent',
                                    color: '#ffffff',
                                    padding: '3px 7px',
                                    borderRadius: '5px',
                                    fontSize: '0.66rem',
                                    fontWeight: 800,
                                    cursor: 'pointer',
                                  }}
                                  title="وضعية الحركة / النهاية"
                                >
                                  2 الحركة
                                </button>
                              </div>
                            )}

                            {/* Zoom Button: Bottom Left */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreviewImageUrl(currentImage);
                              }}
                              title="تكبير الصورة"
                              style={{
                                position: 'absolute',
                                bottom: '8px',
                                left: '8px',
                                background: 'rgba(15, 23, 42, 0.8)',
                                color: '#ffffff',
                                border: 'none',
                                padding: '4px 8px',
                                borderRadius: '7px',
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                                cursor: 'pointer',
                                zIndex: 2,
                              }}
                            >
                              <Eye size={12} />
                              <span>تكبير</span>
                            </button>
                          </>
                        ) : (
                          /* Handsome Medical Placeholder when image is missing or loading */
                          <div
                            style={{
                              height: '100%',
                              width: '100%',
                              background: 'linear-gradient(135deg, #f0fdfa 0%, #e2e8f0 100%)',
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              padding: '12px',
                              textAlign: 'center',
                            }}
                            onClick={() => setSelectedExerciseForModal(exercise)}
                          >
                            <div
                              style={{
                                width: '48px',
                                height: '48px',
                                borderRadius: '50%',
                                background: '#ffffff',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 4px 10px rgba(13, 148, 136, 0.12)',
                                marginBottom: '6px',
                              }}
                            >
                              <Dumbbell size={24} color="#0d9488" />
                            </div>
                            <div style={{ fontSize: '0.74rem', fontWeight: 800, color: '#0f766e' }}>
                              {translateMuscle(exercise.muscle_group)}
                            </div>
                            <div style={{ fontSize: '0.66rem', color: '#64748b', marginTop: '2px' }}>
                              اضغط لمعاينة الحركة والخطوات
                            </div>
                          </div>
                        )}

                        {/* Level badge overlay: Top Right */}
                        <div
                          style={{
                            position: 'absolute',
                            top: '8px',
                            right: '8px',
                            background: 'rgba(255, 255, 255, 0.95)',
                            backdropFilter: 'blur(4px)',
                            padding: '3px 8px',
                            borderRadius: '7px',
                            fontSize: '0.68rem',
                            fontWeight: 900,
                            color: levelColor,
                            boxShadow: '0 2px 6px rgba(0,0,0,0.1)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                            zIndex: 2,
                          }}
                        >
                          <span
                            style={{
                              width: '6px',
                              height: '6px',
                              borderRadius: '50%',
                              background: levelColor,
                            }}
                          />
                          <span>{translateLevel(exercise.level)}</span>
                        </div>

                        {/* Saved Video Badge Overlay: Top Left */}
                        {(centerExerciseVideos[exercise.id] || exercise.videoUrl) && (
                          <div
                            style={{
                              position: 'absolute',
                              top: '8px',
                              left: '8px',
                              background: 'rgba(220, 38, 38, 0.92)',
                              color: '#ffffff',
                              padding: '3px 8px',
                              borderRadius: '7px',
                              fontSize: '0.66rem',
                              fontWeight: 900,
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                              zIndex: 2,
                              boxShadow: '0 2px 6px rgba(0,0,0,0.16)',
                            }}
                            title="يوجد رابط فيديو شرح محفوظ لهذا التمرين"
                          >
                            <Video size={11} />
                            <span>فيديو</span>
                          </div>
                        )}
                      </div>

                      {/* Card Content */}
                      <div style={{ padding: '14px', flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        {/* Muscle & Equipment Badges */}
                        <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap', marginBottom: '8px' }}>
                          <span
                            style={{
                              background: '#f0fdfa',
                              color: '#0f766e',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              fontSize: '0.7rem',
                              fontWeight: 800,
                            }}
                          >
                            {translateMuscle(exercise.muscle_group)}
                          </span>
                          <span
                            style={{
                              background: '#f8fafc',
                              color: '#475569',
                              border: '1px solid #e2e8f0',
                              padding: '2px 8px',
                              borderRadius: '6px',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                            }}
                          >
                            {translateEquipment(exercise.equipment)}
                          </span>
                        </div>

                        {/* Title */}
                        <h3
                          style={{
                            margin: '0 0 4px 0',
                            fontSize: '0.94rem',
                            fontWeight: 900,
                            color: '#0f172a',
                            lineHeight: 1.4,
                            wordBreak: 'break-word',
                          }}
                        >
                          {exercise.name_ar || exercise.name}
                        </h3>

                        <div style={{ marginBottom: '8px' }} />

                        {/* Dosage Recommendation Pill */}
                        <div
                          style={{
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            padding: '6px 10px',
                            borderRadius: '8px',
                            fontSize: '0.72rem',
                            color: '#334155',
                            marginBottom: '10px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '4px',
                          }}
                        >
                          <span style={{ fontWeight: 800, color: '#0f766e' }}>الجرعة:</span>
                          <span style={{ fontWeight: 700 }}>
                            {exercise.defaultSets} × {exercise.defaultReps}
                          </span>
                        </div>

                        {/* Action Buttons: Full Details Modal + Add to Prescription */}
                        <div
                          style={{
                            marginTop: 'auto',
                            paddingTop: '8px',
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: '8px',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedExerciseForModal(exercise)}
                            style={{
                              padding: '8px 10px',
                              borderRadius: '10px',
                              border: '1px solid #cbd5e1',
                              background: '#ffffff',
                              color: '#334155',
                              fontWeight: 800,
                              fontSize: '0.76rem',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                            }}
                          >
                            <Info size={13} color="#0284c7" />
                            <span>تفاصيل كاملة 🔍</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleExercise(exercise)}
                            style={{
                              padding: '8px 10px',
                              borderRadius: '10px',
                              border: 'none',
                              background: isSelected ? '#0d9488' : '#f1f5f9',
                              color: isSelected ? '#ffffff' : '#0f172a',
                              fontWeight: 900,
                              fontSize: '0.76rem',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            {isSelected ? (
                              <>
                                <Check size={13} />
                                <span>محدد ✓</span>
                              </>
                            ) : (
                              <>
                                <Plus size={13} />
                                <span>إضافة للروشتة</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Load More Button ("عرض المزيد من التمارين") */}
              {hasMore && (
                <div style={{ textAlign: 'center', marginTop: '26px', marginBottom: '20px' }}>
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                    style={{
                      background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                      color: '#ffffff',
                      border: 'none',
                      padding: '13px 30px',
                      borderRadius: '14px',
                      fontWeight: 900,
                      fontSize: '0.92rem',
                      cursor: loadingMore ? 'wait' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      boxShadow: '0 6px 20px rgba(13, 148, 136, 0.25)',
                    }}
                  >
                    {loadingMore ? (
                      <>
                        <Activity size={18} style={{ animation: 'spin 1.2s linear infinite' }} />
                        <span>جاري تحميل التمارين التالية...</span>
                      </>
                    ) : (
                      <>
                        <span>تحميل المزيد من التمارين 👇 (عرض {exercises.length} من {totalCount})</span>
                      </>
                    )}
                  </button>
                  <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '8px' }}>
                    تم تحميل {Math.round((exercises.length / (totalCount || 1)) * 100)}% من التمارين المتاحة في هذا القسم
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Column: Prescription Cart & WhatsApp Dispatch Drawer */}
        {isPrescriptionDrawerOpen && (
          <div
            style={{
              background: '#ffffff',
              borderRadius: '20px',
              border: '2px solid #0d9488',
              padding: '20px',
              boxShadow: '0 12px 36px rgba(0,0,0,0.08)',
              display: 'flex',
              flexDirection: 'column',
              maxHeight: 'calc(100vh - 110px)',
              position: 'sticky',
              top: '20px',
              boxSizing: 'border-box',
              minWidth: 0,
            }}
          >
            {/* Drawer Header */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: '14px',
                borderBottom: '1px solid #f1f5f9',
                marginBottom: '14px',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0f172a' }}>
                  روشتة التمارين المنزلية 📋
                </h2>
                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                  {selectedExercises.length} تمارين محددة للإرسال عبر واتساب
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPrescriptionDrawerOpen(false)}
                title="إغلاق اللوحة الجانبية"
                style={{
                  border: 'none',
                  background: '#f1f5f9',
                  padding: '7px',
                  borderRadius: '10px',
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Scrollable Content */}
            <div style={{ overflowY: 'auto', flex: 1, paddingLeft: '4px', paddingRight: '4px' }}>
              {/* Patient Selection & WhatsApp Phone */}
              <div
                style={{
                  background: '#f0fdfa',
                  border: '1.5px solid #ccfbf1',
                  borderRadius: '14px',
                  padding: '14px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ fontWeight: 900, fontSize: '0.84rem', color: '#0f766e', marginBottom: '8px' }}>
                  بيانات المريض ومستلم الواتساب:
                </div>

                {/* If patients list exists and not locked to initial patient */}
                {patientsList.length > 0 && !initialPatient && (
                  <div style={{ marginBottom: '10px' }}>
                    <label style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 800 }}>
                      اختر مريضاً مسجلاً بالمركز:
                    </label>
                    <select
                      onChange={(e) => handleSelectPatientDropdown(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '9px',
                        borderRadius: '10px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.82rem',
                        marginTop: '4px',
                        fontFamily: 'inherit',
                        background: '#ffffff',
                      }}
                    >
                      <option value="">-- اختر مريضاً من القائمة --</option>
                      {patientsList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name || p.name_ar} {p.phone ? `(${p.phone})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 800 }}>اسم المريض *</label>
                    <input
                      type="text"
                      placeholder="اسم المريض"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '9px 10px',
                        borderRadius: '10px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.84rem',
                        marginTop: '4px',
                        fontFamily: 'inherit',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 800 }}>
                      رقم واتساب *
                    </label>
                    <input
                      type="text"
                      placeholder="01xxxxxxxxx"
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      dir="ltr"
                      style={{
                        width: '100%',
                        padding: '9px 10px',
                        borderRadius: '10px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.84rem',
                        marginTop: '4px',
                        fontFamily: 'inherit',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 800 }}>
                    التشخيص / الشكوى الطبية (اختياري)
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: تأهيل خشونة الركبة، انزلاق غضروفي قطني..."
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '9px 10px',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.84rem',
                      marginTop: '4px',
                      fontFamily: 'inherit',
                    }}
                  />
                </div>
              </div>

              {/* Selected Exercises List & Prescription Customization */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#1e293b', marginBottom: '10px' }}>
                  التمارين المحددة وتخصيص الجرعات ({selectedExercises.length}):
                </div>

                {selectedExercises.length === 0 ? (
                  <div
                    style={{
                      padding: '30px 14px',
                      textAlign: 'center',
                      background: '#f8fafc',
                      borderRadius: '14px',
                      border: '2px dashed #cbd5e1',
                      color: '#64748b',
                      fontSize: '0.82rem',
                    }}
                  >
                    لم تقم باختيار أي تمرين بعد. اضغط على زر <strong>"إضافة للروشتة"</strong> من بطاقات التمارين
                    على اليمين.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {selectedExercises.map((item, idx) => (
                      <div
                        key={item.id}
                        style={{
                          background: '#f8fafc',
                          border: '1.5px solid #e2e8f0',
                          borderRadius: '14px',
                          padding: '14px',
                          position: 'relative',
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            marginBottom: '8px',
                          }}
                        >
                          <div style={{ fontWeight: 900, fontSize: '0.88rem', color: '#0f172a' }}>
                            {idx + 1}. {item.name_ar || item.name}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleExercise(item)}
                            title="حذف من الروشتة"
                            style={{
                              border: 'none',
                              background: '#fee2e2',
                              color: '#ef4444',
                              cursor: 'pointer',
                              padding: '5px',
                              borderRadius: '6px',
                            }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        {/* Quick Dosage Preset Chips */}
                        <div style={{ marginBottom: '8px' }}>
                          <div style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 800, marginBottom: '4px' }}>
                            جرعات سريعة جاهزة:
                          </div>
                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                            {DOSAGE_PRESETS.map((preset, pIdx) => (
                              <button
                                key={pIdx}
                                type="button"
                                onClick={() => handleApplyDosagePreset(item.id, preset)}
                                style={{
                                  background: '#ffffff',
                                  border: '1px solid #cbd5e1',
                                  padding: '2px 7px',
                                  borderRadius: '6px',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  cursor: 'pointer',
                                  color: '#0f766e',
                                }}
                              >
                                {preset.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Parameter Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '8px' }}>
                          <div>
                            <label style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 800 }}>
                              المجموعات والتكرار:
                            </label>
                            <input
                              type="text"
                              value={item.prescribedSets || '3 مجموعات × 10-12 تكراراً'}
                              onChange={(e) =>
                                handleUpdateExerciseParam(item.id, 'prescribedSets', e.target.value)
                              }
                              style={{
                                width: '100%',
                                padding: '6px 8px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                fontSize: '0.76rem',
                                fontFamily: 'inherit',
                              }}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 800 }}>
                              التكرار اليومي:
                            </label>
                            <input
                              type="text"
                              value={item.prescribedFrequency || 'مرتين يومياً'}
                              onChange={(e) =>
                                handleUpdateExerciseParam(item.id, 'prescribedFrequency', e.target.value)
                              }
                              style={{
                                width: '100%',
                                padding: '6px 8px',
                                borderRadius: '8px',
                                border: '1px solid #cbd5e1',
                                fontSize: '0.76rem',
                                fontFamily: 'inherit',
                              }}
                            />
                          </div>
                        </div>

                        {/* Hold Time */}
                        <div style={{ marginBottom: '8px' }}>
                          <label style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 800 }}>
                            مدة التثبيت (إن وجد):
                          </label>
                          <input
                            type="text"
                            placeholder="مثال: ثبات 15 ثانية، ثبات ثانيتين..."
                            value={item.prescribedHoldTime || ''}
                            onChange={(e) =>
                              handleUpdateExerciseParam(item.id, 'prescribedHoldTime', e.target.value)
                            }
                            style={{
                              width: '100%',
                              padding: '6px 8px',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              fontSize: '0.76rem',
                              fontFamily: 'inherit',
                            }}
                          />
                        </div>

                        {/* Per-Exercise Video Link (Doctor / Admin / Reception) */}
                        <div
                          style={{
                            marginBottom: '8px',
                            background: '#eff6ff',
                            border: '1px solid #bfdbfe',
                            borderRadius: '10px',
                            padding: '8px 10px',
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '6px',
                              marginBottom: '5px',
                            }}
                          >
                            <label
                              style={{
                                fontSize: '0.69rem',
                                color: '#1d4ed8',
                                fontWeight: 900,
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px',
                              }}
                            >
                              <Video size={12} color="#dc2626" />
                              <span>رابط فيديو شرح التمرين (مطلوب)</span>
                            </label>
                            <a
                              href={buildExerciseYouTubeSearchUrl(item)}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{
                                fontSize: '0.65rem',
                                fontWeight: 800,
                                color: '#dc2626',
                                textDecoration: 'none',
                                background: '#ffffff',
                                border: '1px solid #fecaca',
                                padding: '2px 6px',
                                borderRadius: '6px',
                              }}
                              title="البحث عن فيديو توضيحي على يوتيوب"
                            >
                              بحث يوتيوب 🔍
                            </a>
                          </div>

                          <input
                            type="url"
                            required
                            aria-label={`رابط فيديو ${item.name_ar || item.name}`}
                            aria-invalid={Boolean(item.prescribedVideoUrl?.trim()) && !normalizeVideoUrl(item.prescribedVideoUrl)}
                            dir="ltr"
                            placeholder="https://youtube.com/watch?v=... أو رابط الفيديو"
                            value={item.prescribedVideoUrl || ''}
                            onChange={(e) =>
                              handleUpdateExerciseParam(item.id, 'prescribedVideoUrl', e.target.value)
                            }
                            style={{
                              width: '100%',
                              padding: '6px 8px',
                              borderRadius: '8px',
                              border: '1px solid #93c5fd',
                              fontSize: '0.75rem',
                              fontFamily: 'inherit',
                              background: '#ffffff',
                              boxSizing: 'border-box',
                            }}
                          />

                          {item.prescribedVideoUrl?.trim() && !normalizeVideoUrl(item.prescribedVideoUrl) && (
                            <p style={{ color: '#b91c1c', fontSize: '0.7rem', margin: '4px 0 0' }}>
                              أدخل رابط فيديو صالحاً.
                            </p>
                          )}

                          {normalizeVideoUrl(item.prescribedVideoUrl) && (
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                gap: '6px',
                                marginTop: '6px',
                                flexWrap: 'wrap',
                              }}
                            >
                              <a
                                href={normalizeVideoUrl(item.prescribedVideoUrl)}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  color: '#0284c7',
                                  textDecoration: 'none',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                }}
                              >
                                <ExternalLink size={11} />
                                <span>معاينة الفيديو</span>
                              </a>

                              {centerId &&
                                normalizeVideoUrl(item.prescribedVideoUrl) !==
                                  centerExerciseVideos[item.id] && (
                                  <button
                                    type="button"
                                    disabled={savingVideoId !== null}
                                    onClick={() =>
                                      handleSaveCenterExerciseVideo(
                                        item.id,
                                        item.prescribedVideoUrl
                                      )
                                    }
                                    style={{
                                      background: '#0f766e',
                                      color: '#ffffff',
                                      border: 'none',
                                      padding: '3px 8px',
                                      borderRadius: '6px',
                                      fontSize: '0.66rem',
                                      fontWeight: 800,
                                      cursor: 'pointer',
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      fontFamily: 'inherit',
                                    }}
                                  >
                                    <Save size={10} />
                                    <span>
                                      {savingVideoId === item.id
                                        ? 'جاري الحفظ...'
                                        : 'حفظ افتراضياً للمركز'}
                                    </span>
                                  </button>
                                )}

                              {centerExerciseVideos[item.id] &&
                                normalizeVideoUrl(item.prescribedVideoUrl) ===
                                  centerExerciseVideos[item.id] && (
                                  <span
                                    style={{
                                      fontSize: '0.65rem',
                                      fontWeight: 800,
                                      color: '#0f766e',
                                    }}
                                  >
                                    ✓ محفوظ بالمركز
                                  </span>
                                )}
                            </div>
                          )}
                        </div>

                        {/* Notes with Quick Precaution Chips */}
                        <div>
                          <label style={{ fontSize: '0.68rem', color: '#64748b', fontWeight: 800 }}>
                            ملاحظات وتحذيرات التمرين:
                          </label>
                          <input
                            type="text"
                            placeholder="مثال: تجنب ثني الركبة بزاوية حادة..."
                            value={item.prescribedNotes || ''}
                            onChange={(e) =>
                              handleUpdateExerciseParam(item.id, 'prescribedNotes', e.target.value)
                            }
                            style={{
                              width: '100%',
                              padding: '6px 8px',
                              borderRadius: '8px',
                              border: '1px solid #cbd5e1',
                              fontSize: '0.76rem',
                              fontFamily: 'inherit',
                              marginBottom: '6px',
                            }}
                          />
                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                            {PRECAUTION_PRESETS.slice(0, 3).map((prec, prIdx) => (
                              <button
                                key={prIdx}
                                type="button"
                                onClick={() => handleAppendPrecautionNote(item.id, prec)}
                                style={{
                                  background: '#ffffff',
                                  border: '1px solid #e2e8f0',
                                  padding: '2px 6px',
                                  borderRadius: '6px',
                                  fontSize: '0.66rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  color: '#d97706',
                                }}
                              >
                                + {prec.slice(0, 18)}...
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* General Recommendations */}
              <div style={{ marginBottom: '16px' }}>
                <label style={{ fontSize: '0.74rem', color: '#475569', fontWeight: 800 }}>
                  توصيات وإرشادات عامة للمريض:
                </label>
                <textarea
                  rows={2}
                  placeholder="مثال: عمل كمادات دافئة قبل التمارين لمدة 10 دقائق، والراحة التامة عند الشعور بألم حاد..."
                  value={generalNotes}
                  onChange={(e) => setGeneralNotes(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.8rem',
                    marginTop: '4px',
                    fontFamily: 'inherit',
                  }}
                />
              </div>
            </div>

            {/* Bottom Action Buttons */}
            <div
              style={{
                borderTop: '1px solid #f1f5f9',
                paddingTop: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
              }}
            >
              <button
                type="button"
                onClick={handleSendWhatsApp}
                disabled={savingPrescription || selectedExercises.length === 0}
                style={{
                  width: '100%',
                  background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                  color: '#ffffff',
                  border: 'none',
                  padding: '13px 18px',
                  borderRadius: '14px',
                  fontWeight: 900,
                  fontSize: '0.94rem',
                  cursor: selectedExercises.length === 0 ? 'not-allowed' : 'pointer',
                  opacity: selectedExercises.length === 0 ? 0.6 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 6px 18px rgba(22, 163, 74, 0.28)',
                }}
              >
                <MessageCircle size={18} />
                <span>إرسال الروشتة للمريض عبر واتساب 📲</span>
              </button>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleOpenPreviewModal}
                  style={{
                    background: '#f8fafc',
                    color: '#334155',
                    border: '1.5px solid #cbd5e1',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  <Eye size={14} />
                  <span>معاينة المحادثة</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyMessage}
                  style={{
                    background: '#f8fafc',
                    color: '#334155',
                    border: '1.5px solid #cbd5e1',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    fontWeight: 800,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  <Copy size={14} />
                  <span>نسخ النص</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* FULL EXERCISE CLINICAL DETAILS MODAL ("نبين كل التفاصيل") */}
      {selectedExerciseForModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(5px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            direction: 'rtl',
            boxSizing: 'border-box',
          }}
          onClick={() => setSelectedExerciseForModal(null)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '24px',
              maxWidth: '820px',
              width: '100%',
              maxHeight: '92vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
              overflow: 'hidden',
              boxSizing: 'border-box',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '20px 24px',
                background: 'linear-gradient(135deg, #0d9488 0%, #0f766e 100%)',
                color: '#ffffff',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900 }}>
                    {selectedExerciseForModal.name_ar || selectedExerciseForModal.name}
                  </h2>
                  <span
                    style={{
                      background: 'rgba(255,255,255,0.25)',
                      padding: '3px 10px',
                      borderRadius: '12px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                    }}
                  >
                    {translateLevel(selectedExerciseForModal.level)}
                  </span>
                </div>
                <div style={{ fontSize: '0.8rem', opacity: 0.95, marginTop: '4px' }}>
                  {translateMuscle(selectedExerciseForModal.muscle_group)} • {translateEquipment(selectedExerciseForModal.equipment)}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedExerciseForModal(null)}
                style={{
                  border: 'none',
                  background: 'rgba(255,255,255,0.2)',
                  color: '#ffffff',
                  padding: '8px',
                  borderRadius: '12px',
                  cursor: 'pointer',
                }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
              {/* Dual Movement Demonstration Images (Side-by-Side) */}
              {Array.isArray(selectedExerciseForModal.images) && selectedExerciseForModal.images.length > 0 && (
                <div style={{ marginBottom: '22px' }}>
                  <div style={{ fontWeight: 900, fontSize: '0.92rem', color: '#0f172a', marginBottom: '10px' }}>
                    توضيح وضعيتي الحركة (وضعية البداية ووضعية الإتمام):
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns:
                        selectedExerciseForModal.images.length > 1 ? '1fr 1fr' : '1fr',
                      gap: '14px',
                    }}
                  >
                    {/* Position 1 */}
                    <div
                      style={{
                        borderRadius: '14px',
                        overflow: 'hidden',
                        border: '2px solid #e2e8f0',
                        background: '#f8fafc',
                        position: 'relative',
                        minHeight: '200px',
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          top: '10px',
                          right: '10px',
                          background: 'rgba(15, 23, 42, 0.8)',
                          color: '#ffffff',
                          padding: '3px 10px',
                          borderRadius: '8px',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          zIndex: 2,
                        }}
                      >
                        1️⃣ وضعية البداية
                      </div>
                      <img
                        src={selectedExerciseForModal.images[0]}
                        alt="وضعية البداية"
                        style={{ width: '100%', height: '220px', objectFit: 'contain', background: '#f8fafc', display: 'block' }}
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    </div>

                    {/* Position 2 (if available) */}
                    {selectedExerciseForModal.images[1] && (
                      <div
                        style={{
                          borderRadius: '14px',
                          overflow: 'hidden',
                          border: '2px solid #e2e8f0',
                          background: '#f8fafc',
                          position: 'relative',
                          minHeight: '200px',
                        }}
                      >
                        <div
                          style={{
                            position: 'absolute',
                            top: '10px',
                            right: '10px',
                            background: 'rgba(13, 148, 136, 0.9)',
                            color: '#ffffff',
                            padding: '3px 10px',
                            borderRadius: '8px',
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            zIndex: 2,
                          }}
                        >
                          2️⃣ وضعية الحركة والوصول
                        </div>
                        <img
                          src={selectedExerciseForModal.images[1]}
                          alt="وضعية الحركة"
                          style={{ width: '100%', height: '220px', objectFit: 'contain', background: '#f8fafc', display: 'block' }}
                          onError={(e) => {
                            e.target.style.display = 'none';
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Clinical Specs Grid (تشريح العضلات والخصائص الحركية) */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
                  gap: '12px',
                  marginBottom: '22px',
                }}
              >
                <div style={{ background: '#f0fdfa', padding: '12px', borderRadius: '12px', border: '1px solid #ccfbf1' }}>
                  <div style={{ fontSize: '0.72rem', color: '#0f766e', fontWeight: 800 }}>العضلة الرئيسية المستهدفة</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#134e4a', marginTop: '4px' }}>
                    {translateMuscle(selectedExerciseForModal.muscle_group)}
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 800 }}>الأدوات والمعدات المطلوبة</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#1e293b', marginTop: '4px' }}>
                    {translateEquipment(selectedExerciseForModal.equipment)}
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 800 }}>نوع الحركة الميكانيكية</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#1e293b', marginTop: '4px' }}>
                    {translateMechanic(selectedExerciseForModal.mechanic)}
                  </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '12px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                  <div style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 800 }}>نمط القوة الحركية</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 900, color: '#1e293b', marginTop: '4px' }}>
                    {translateForce(selectedExerciseForModal.force)}
                  </div>
                </div>
              </div>

              {/* Secondary Muscles (Synergists) */}
              {Array.isArray(selectedExerciseForModal.secondary_muscles) &&
                selectedExerciseForModal.secondary_muscles.length > 0 && (
                  <div style={{ marginBottom: '18px' }}>
                    <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#475569', marginBottom: '6px' }}>
                      العضلات المساعدة والداعمة (Synergist Muscles):
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {selectedExerciseForModal.secondary_muscles.map((sm, smIdx) => (
                        <span
                          key={smIdx}
                          style={{
                            background: '#f1f5f9',
                            color: '#334155',
                            padding: '4px 10px',
                            borderRadius: '8px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                          }}
                        >
                          {translateMuscle(sm)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

              {/* Step-by-Step Instructions */}
              {Array.isArray(selectedExerciseForModal.instructions) &&
                selectedExerciseForModal.instructions.length > 0 && (
                  <div style={{ marginBottom: '22px' }}>
                    <div style={{ fontWeight: 900, fontSize: '0.92rem', color: '#0f172a', marginBottom: '10px' }}>
                      خطوات الأداء الحركي الصحيح خطوة بخطوة:
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {selectedExerciseForModal.instructions.map((step, sIdx) => (
                        <div
                          key={sIdx}
                          style={{
                            display: 'flex',
                            gap: '12px',
                            alignItems: 'flex-start',
                            background: '#f8fafc',
                            padding: '12px 14px',
                            borderRadius: '12px',
                            border: '1px solid #e2e8f0',
                          }}
                        >
                          <div
                            style={{
                              background: '#0d9488',
                              color: '#ffffff',
                              width: '24px',
                              height: '24px',
                              borderRadius: '50%',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontWeight: 900,
                              fontSize: '0.75rem',
                              flexShrink: 0,
                            }}
                          >
                            {sIdx + 1}
                          </div>
                          <div style={{ fontSize: '0.86rem', color: '#334155', lineHeight: 1.6, flex: 1 }}>
                            {step}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Shared Center Video Link Box (Doctor / Admin / Reception) */}
              <div
                style={{
                  background: '#eff6ff',
                  border: '1.5px solid #bfdbfe',
                  borderRadius: '14px',
                  padding: '16px',
                  marginBottom: '18px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '8px',
                    marginBottom: '8px',
                  }}
                >
                  <div
                    style={{
                      fontWeight: 900,
                      fontSize: '0.88rem',
                      color: '#1e3a8a',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Video size={17} color="#dc2626" />
                    <span>رابط فيديو شرح التمرين (يُرسل تلقائياً في روشتة المريض):</span>
                  </div>
                  <a
                    href={buildExerciseYouTubeSearchUrl(selectedExerciseForModal)}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      color: '#dc2626',
                      textDecoration: 'none',
                      background: '#ffffff',
                      border: '1px solid #fecaca',
                      padding: '4px 10px',
                      borderRadius: '8px',
                    }}
                  >
                    بحث على يوتيوب 🔍
                  </a>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <input
                    type="url"
                    aria-label="رابط الفيديو التوضيحي"
                    dir="ltr"
                    placeholder="https://youtube.com/watch?v=... أو رابط الفيديو التوضيحي"
                    value={modalVideoUrlDraft}
                    onChange={(e) => setModalVideoUrlDraft(e.target.value)}
                    style={{
                      flex: 1,
                      minWidth: '220px',
                      padding: '9px 12px',
                      borderRadius: '10px',
                      border: '1.5px solid #93c5fd',
                      fontSize: '0.84rem',
                      fontFamily: 'inherit',
                      background: '#ffffff',
                    }}
                  />

                  {normalizeVideoUrl(modalVideoUrlDraft) && (
                    <a
                      href={normalizeVideoUrl(modalVideoUrlDraft)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        background: '#ffffff',
                        border: '1.5px solid #0284c7',
                        color: '#0284c7',
                        padding: '9px 14px',
                        borderRadius: '10px',
                        fontWeight: 800,
                        fontSize: '0.8rem',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <ExternalLink size={14} />
                      <span>فتح الفيديو</span>
                    </a>
                  )}

                  {selectedExercises.some((item) => item.id === selectedExerciseForModal.id) &&
                    normalizeVideoUrl(modalVideoUrlDraft) && (
                      <button
                        type="button"
                        onClick={() => {
                          handleUpdateExerciseParam(selectedExerciseForModal.id, 'prescribedVideoUrl', normalizeVideoUrl(modalVideoUrlDraft));
                          setSelectedExerciseForModal(null);
                        }}
                        style={{ padding: '9px 14px', color: '#0f766e', background: '#fff', border: '1px solid #0f766e', borderRadius: '10px', cursor: 'pointer' }}
                      >
                        تطبيق على الروشتة
                      </button>
                    )}

                  <button
                    type="button"
                    disabled={savingVideoId !== null || !normalizeVideoUrl(modalVideoUrlDraft)}
                    onClick={() =>
                      handleSaveCenterExerciseVideo(
                        selectedExerciseForModal.id,
                        modalVideoUrlDraft
                      )
                    }
                    style={{
                      background: '#0f766e',
                      color: '#ffffff',
                      border: 'none',
                      padding: '9px 15px',
                      borderRadius: '10px',
                      fontWeight: 800,
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      fontFamily: 'inherit',
                    }}
                  >
                    <Save size={14} />
                    <span>
                      {savingVideoId === selectedExerciseForModal.id
                        ? 'جاري الحفظ...'
                        : 'حفظ للمركز'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Clinical Physiotherapy Notes & Safety Advice */}
              <div
                style={{
                  background: '#fffbeb',
                  border: '1.5px solid #fde68a',
                  borderRadius: '14px',
                  padding: '16px',
                  display: 'flex',
                  gap: '12px',
                  alignItems: 'flex-start',
                }}
              >
                <ShieldAlert size={22} color="#d97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                <div>
                  <div style={{ fontWeight: 900, fontSize: '0.86rem', color: '#b45309' }}>
                    إرشادات وتنبيهات أخصائي التأهيل والعلاج الطبيعي:
                  </div>
                  <div style={{ fontSize: '0.82rem', color: '#92400e', lineHeight: 1.6, marginTop: '4px' }}>
                    {selectedExerciseForModal.clinicalNotes ||
                      'احرص على أداء التمرين في المدى الحركي الخالي من الألم، والتنفس بانتظام طوال الحركة والتوقف عند حدوث أي ألم حاد أو مفاجئ.'}
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Bottom Bar: Toggle in Prescription */}
            <div
              style={{
                padding: '16px 24px',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ fontSize: '0.84rem', color: '#64748b', fontWeight: 700 }}>
                الجرعة المقترحة: {selectedExerciseForModal.defaultSets} × {selectedExerciseForModal.defaultReps}
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setSelectedExerciseForModal(null)}
                  style={{
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    color: '#475569',
                    padding: '10px 18px',
                    borderRadius: '10px',
                    fontWeight: 800,
                    fontSize: '0.84rem',
                    cursor: 'pointer',
                  }}
                >
                  إغلاق
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleToggleExercise(
                      selectedExerciseForModal,
                      modalVideoUrlDraft.trim() || null
                    );
                    setSelectedExerciseForModal(null);
                  }}
                  style={{
                    background: selectedExercises.some((x) => x.id === selectedExerciseForModal.id)
                      ? '#ef4444'
                      : '#0d9488',
                    color: '#ffffff',
                    border: 'none',
                    padding: '10px 22px',
                    borderRadius: '10px',
                    fontWeight: 900,
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {selectedExercises.some((x) => x.id === selectedExerciseForModal.id) ? (
                    <>
                      <Trash2 size={16} />
                      <span>إلغاء التحديد من الروشتة</span>
                    </>
                  ) : (
                    <>
                      <Plus size={16} />
                      <span>إضافة إلى روشتة المريض ➕</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WHATSAPP CHAT PREVIEW MODAL (Authentic WhatsApp Chat Experience) */}
      {showPreviewModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(5px)',
            zIndex: 10001,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            direction: 'rtl',
            boxSizing: 'border-box',
          }}
          onClick={() => setShowPreviewModal(false)}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '24px',
              maxWidth: '560px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 60px rgba(0,0,0,0.3)',
              overflow: 'hidden',
              boxSizing: 'border-box',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* WhatsApp Header Bar */}
            <div
              style={{
                background: '#075e54',
                color: '#ffffff',
                padding: '16px 20px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div
                  style={{
                    width: '40px',
                    height: '40px',
                    borderRadius: '50%',
                    background: '#128c7e',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontWeight: 900,
                    fontSize: '1rem',
                  }}
                >
                  {patientName.trim() ? patientName.trim()[0] : '👤'}
                </div>
                <div>
                  <div style={{ fontWeight: 900, fontSize: '0.96rem' }}>
                    {patientName.trim() || 'المريض العزيز'}
                  </div>
                  <div style={{ fontSize: '0.72rem', opacity: 0.85 }}>
                    {patientPhone ? patientPhone : 'متصل الآن 🟢'}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                style={{
                  border: 'none',
                  background: 'rgba(255,255,255,0.2)',
                  color: '#ffffff',
                  padding: '7px',
                  borderRadius: '10px',
                  cursor: 'pointer',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {/* Chat Bubble Area with WhatsApp background */}
            <div
              style={{
                padding: '20px',
                overflowY: 'auto',
                flex: 1,
                background: '#efeae2',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  alignSelf: 'flex-start',
                  background: '#ffffff',
                  borderRadius: '14px 14px 14px 0',
                  padding: '16px 18px',
                  maxWidth: '92%',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                  fontSize: '0.84rem',
                  lineHeight: 1.7,
                  whiteSpace: 'pre-wrap',
                  color: '#111827',
                  position: 'relative',
                }}
              >
                {previewMessageText}
                <div
                  style={{
                    textAlign: 'left',
                    fontSize: '0.68rem',
                    color: '#6b7280',
                    marginTop: '8px',
                    display: 'flex',
                    justifyContent: 'flex-end',
                    alignItems: 'center',
                    gap: '4px',
                  }}
                >
                  <span>
                    {new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <span style={{ color: '#53bdeb', fontWeight: 900 }}>✓✓</span>
                </div>
              </div>
            </div>

            {/* Modal Footer Controls */}
            <div
              style={{
                padding: '16px 20px',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '10px',
              }}
            >
              <button
                type="button"
                onClick={handleCopyMessage}
                style={{
                  background: '#ffffff',
                  border: '1.5px solid #cbd5e1',
                  color: '#334155',
                  padding: '10px 16px',
                  borderRadius: '10px',
                  fontWeight: 800,
                  fontSize: '0.84rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                <Copy size={16} />
                <span>نسخ النص 📋</span>
              </button>

              <button
                type="button"
                onClick={handleSendWhatsApp}
                style={{
                  background: 'linear-gradient(135deg, #16a34a 0%, #15803d 100%)',
                  border: 'none',
                  color: '#ffffff',
                  padding: '10px 22px',
                  borderRadius: '10px',
                  fontWeight: 900,
                  fontSize: '0.9rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(22, 163, 74, 0.25)',
                }}
              >
                <Send size={16} />
                <span>فتح وإرسال عبر واتساب الآن 📲</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* LARGE IMAGE ZOOM MODAL */}
      {previewImageUrl && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            zIndex: 10002,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            boxSizing: 'border-box',
          }}
          onClick={() => setPreviewImageUrl(null)}
        >
          <div
            style={{ position: 'relative', maxWidth: '820px', width: '100%', textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewImageUrl}
              alt="توضيح التمرين"
              style={{
                maxWidth: '100%',
                maxHeight: '82vh',
                borderRadius: '18px',
                boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
                display: 'block',
                margin: '0 auto',
              }}
            />
            <button
              type="button"
              onClick={() => setPreviewImageUrl(null)}
              style={{
                position: 'absolute',
                top: '-16px',
                left: '-16px',
                background: '#ffffff',
                border: 'none',
                borderRadius: '50%',
                width: '38px',
                height: '38px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
              }}
            >
              <X size={20} color="#0f172a" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
