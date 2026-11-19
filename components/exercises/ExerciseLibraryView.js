import React, { useState, useEffect, useMemo } from 'react';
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
} from 'lucide-react';
import {
  fetchExercisesFromDb,
  MUSCLE_GROUPS,
  EQUIPMENT_OPTIONS,
  CATEGORIES,
  translateMuscle,
  translateEquipment,
  buildExerciseProgramWhatsAppMessage,
  sendOrOpenExerciseProgramWhatsApp,
  normalizeEgyptianPhone,
} from '@/lib/exerciseService';
import { db } from '@/lib/firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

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

  // Exercise List State
  const [exercises, setExercises] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [isOffline, setIsOffline] = useState(false);

  // Expanded Exercise Details / Image Modal
  const [expandedExerciseId, setExpandedExerciseId] = useState(null);
  const [previewImageUrl, setPreviewImageUrl] = useState(null);

  // Prescription Cart (الروشتة العلاجية المنزلية)
  const [selectedExercises, setSelectedExercises] = useState([]);
  const [isPrescriptionDrawerOpen, setIsPrescriptionDrawerOpen] = useState(false);

  // Patient Info for WhatsApp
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

  // Load exercises from Open Exercise DB
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        const res = await fetchExercisesFromDb({
          q: searchQuery,
          muscle_group: selectedMuscle,
          equipment: selectedEquipment,
          category: selectedCategory,
          per_page: 50,
        });
        if (active) {
          setExercises(res.exercises || []);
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
    }, 350);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchQuery, selectedMuscle, selectedEquipment, selectedCategory]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  // Toggle exercise in prescription
  const handleToggleExercise = (exercise) => {
    const exists = selectedExercises.find((x) => x.id === exercise.id);
    if (exists) {
      setSelectedExercises((prev) => prev.filter((x) => x.id !== exercise.id));
      showToast(`تم حذف "${exercise.name_ar || exercise.name}" من الروشتة`);
    } else {
      const newItem = {
        ...exercise,
        prescribedSets: exercise.defaultSets || '3 مجموعات',
        prescribedReps: exercise.defaultReps || '10-12 تكراراً',
        prescribedHoldTime: exercise.defaultHoldTime || 'ثبات 5 ثوانٍ',
        prescribedFrequency: exercise.defaultFrequency || 'مرتين يومياً',
        prescribedNotes: '',
      };
      setSelectedExercises((prev) => [...prev, newItem]);
      setIsPrescriptionDrawerOpen(true);
      showToast(`تمت إضافة "${exercise.name_ar || exercise.name}" إلى الروشتة`);
    }
  };

  // Update specific exercise prescription detail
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

  // Open Preview Modal
  const handleOpenPreviewModal = () => {
    if (selectedExercises.length === 0) {
      alert('يرجى اختيار تمرين واحد على الأقل أولاً لإرساله للمريض');
      return;
    }
    setPreviewMessageText(currentFormattedMessage);
    setShowPreviewModal(true);
  };

  // Direct WhatsApp Send
  const handleSendWhatsApp = async () => {
    if (selectedExercises.length === 0) {
      alert('يرجى اختيار تمرين واحد على الأقل قبل الإرسال');
      return;
    }
    const cleanPhone = normalizeEgyptianPhone(patientPhone);
    if (!cleanPhone || cleanPhone.length < 10) {
      alert('يرجى إدخال رقم هاتف صحيح للمريض (موبايل مصري أو دولي مسبوقاً بكود الدولة)');
      return;
    }

    try {
      setSavingPrescription(true);

      // Save to Firestore history if patient ID is available
      if (db && (initialPatient?.id || centerId)) {
        try {
          await addDoc(collection(db, 'exercise_prescriptions'), {
            patientId: initialPatient?.id || null,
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
              notes: e.prescribedNotes || '',
              imageUrl: e.images?.[0] || null,
            })),
            generalNotes: generalNotes.trim(),
            sentViaWhatsApp: true,
            createdAt: serverTimestamp(),
          });
        } catch (dbErr) {
          console.warn('Could not record exercise prescription in Firestore:', dbErr);
        }
      }

      // Open WhatsApp Web or Mobile
      await sendOrOpenExerciseProgramWhatsApp({
        phone: cleanPhone,
        message: currentFormattedMessage,
        openFallbackWindow: true,
      });

      showToast('جاري فتح واتساب لإرسال التمارين للمريض 📲');
      setShowPreviewModal(false);
    } catch (err) {
      alert('حدث خطأ أثناء إرسال رسالة الواتساب: ' + err.message);
    } finally {
      setSavingPrescription(false);
    }
  };

  // Copy message to clipboard
  const handleCopyMessage = () => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(currentFormattedMessage);
      showToast('تم نسخ نص الرسالة بالكامل إلى الحافظة 📋');
    }
  };

  return (
    <div style={{ position: 'relative', width: '100%', minHeight: '100%' }}>
      {/* Toast Notification */}
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            top: '20px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#0f172a',
            color: '#ffffff',
            padding: '12px 24px',
            borderRadius: '12px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontWeight: 700,
            fontSize: '0.9rem',
          }}
        >
          <Sparkles size={18} color="#38bdf8" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #0f766e 0%, #0d9488 50%, #14b8a6 100%)',
          borderRadius: '16px',
          padding: '24px 28px',
          color: '#ffffff',
          marginBottom: '24px',
          boxShadow: '0 8px 24px rgba(13, 148, 136, 0.2)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '8px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'rgba(255, 255, 255, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Dumbbell size={24} color="#ffffff" />
            </div>
            <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 900 }}>
              مكتبة التمارين العلاجية والتأهيل المنزلي 🏋️‍♂️
            </h1>
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', opacity: 0.95, lineHeight: 1.6 }}>
            مكتبة طبية متكاملة مدعومة بقاعدة بيانات التمارين المفتوحة (Open Exercise DB) لاختيار التمارين العلاجية
            وتخصيص الجرعات الحركية وإرسالها مباشرة للمريض عبر واتساب.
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
              padding: '10px 18px',
              borderRadius: '12px',
              fontWeight: 800,
              fontSize: '0.88rem',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
              transition: 'all 0.15s ease',
            }}
          >
            <Send size={18} />
            <span>روشتة التمارين ({selectedExercises.length})</span>
            {selectedExercises.length > 0 && (
              <span
                style={{
                  background: '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.72rem',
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
              style={{
                background: 'rgba(255, 255, 255, 0.2)',
                border: 'none',
                color: '#ffffff',
                padding: '10px',
                borderRadius: '12px',
                cursor: 'pointer',
              }}
            >
              <X size={20} />
            </button>
          )}
        </div>
      </div>

      {/* Main Grid: Exercises (Left/Center) + Prescription Builder Drawer/Sidebar (Right) */}
      <div style={{ display: 'grid', gridTemplateColumns: isPrescriptionDrawerOpen ? '1fr 380px' : '1fr', gap: '24px' }}>
        {/* Left Column: Search, Muscle Filter Tabs, Exercise Cards */}
        <div>
          {/* Search Box & Equipment Filters */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              padding: '18px 20px',
              border: '1px solid #e2e8f0',
              marginBottom: '18px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
            }}
          >
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
              {/* Search input */}
              <div style={{ flex: 1, minWidth: '240px', position: 'relative' }}>
                <Search
                  size={18}
                  color="#94a3b8"
                  style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)' }}
                />
                <input
                  type="text"
                  placeholder="ابحث باسم التمرين، العضلة، أو الحالة (مثال: Neck, Spine, الركبة, Cat Stretch)..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 40px 11px 14px',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.88rem',
                    fontFamily: 'inherit',
                    outline: 'none',
                    transition: 'border-color 0.15s ease',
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
              <div style={{ minWidth: '180px' }}>
                <select
                  value={selectedEquipment}
                  onChange={(e) => setSelectedEquipment(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.85rem',
                    fontFamily: 'inherit',
                    background: '#f8fafc',
                    cursor: 'pointer',
                  }}
                >
                  {EQUIPMENT_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Category Selector */}
              <div style={{ minWidth: '170px' }}>
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.85rem',
                    fontFamily: 'inherit',
                    background: '#f8fafc',
                    cursor: 'pointer',
                  }}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Muscle Group Filter Pills */}
            <div
              style={{
                display: 'flex',
                gap: '8px',
                overflowX: 'auto',
                paddingTop: '16px',
                paddingBottom: '4px',
                marginTop: '14px',
                borderTop: '1px solid #f1f5f9',
                scrollbarWidth: 'thin',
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
                      borderRadius: '20px',
                      border: `1.5px solid ${active ? '#0d9488' : '#e2e8f0'}`,
                      background: active ? '#f0fdfa' : '#ffffff',
                      color: active ? '#0f766e' : '#475569',
                      fontWeight: active ? 800 : 600,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Status & Results Count */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: '14px',
              padding: '0 4px',
            }}
          >
            <div style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 700 }}>
              تم العثور على {exercises.length} تمرين علاجي
              {isOffline && (
                <span style={{ color: '#d97706', marginRight: '8px' }}>(المكتبة الطبية المدمجة)</span>
              )}
            </div>

            {selectedExercises.length > 0 && !isPrescriptionDrawerOpen && (
              <button
                type="button"
                onClick={() => setIsPrescriptionDrawerOpen(true)}
                style={{
                  background: '#f0fdfa',
                  color: '#0f766e',
                  border: '1px solid #99f6e4',
                  padding: '6px 12px',
                  borderRadius: '8px',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                عرض الروشتة المحددة ({selectedExercises.length} تمرين) ←
              </button>
            )}
          </div>

          {/* Exercises Grid */}
          {loading ? (
            <div
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                padding: '60px 20px',
                textAlign: 'center',
                color: '#64748b',
                border: '1px solid #e2e8f0',
              }}
            >
              <Activity size={32} color="#0d9488" style={{ animation: 'spin 1.5s linear infinite' }} />
              <div style={{ marginTop: '12px', fontWeight: 800 }}>جاري جلب وفهرسة التمارين الطبية...</div>
            </div>
          ) : exercises.length === 0 ? (
            <div
              style={{
                background: '#ffffff',
                borderRadius: '16px',
                padding: '50px 20px',
                textAlign: 'center',
                border: '1px dashed #cbd5e1',
                color: '#64748b',
              }}
            >
              <Dumbbell size={40} color="#cbd5e1" style={{ margin: '0 auto 12px auto' }} />
              <div style={{ fontWeight: 800, fontSize: '1rem', color: '#334155' }}>
                لا توجد نتائج مطابقة لبحثك
              </div>
              <div style={{ fontSize: '0.82rem', marginTop: '6px' }}>
                جرب البحث باسم عضلة أخرى، أو مسح خانة البحث للاطلاع على التمارين الشاملة.
              </div>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))',
                gap: '16px',
              }}
            >
              {exercises.map((exercise) => {
                const isSelected = selectedExercises.some((x) => x.id === exercise.id);
                const isExpanded = expandedExerciseId === exercise.id;
                const hasImages = Array.isArray(exercise.images) && exercise.images.length > 0;
                const primaryImage = hasImages ? exercise.images[0] : null;

                return (
                  <div
                    key={exercise.id}
                    style={{
                      background: '#ffffff',
                      borderRadius: '16px',
                      border: `2px solid ${isSelected ? '#0d9488' : '#e2e8f0'}`,
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      boxShadow: isSelected ? '0 6px 18px rgba(13, 148, 136, 0.15)' : '0 2px 6px rgba(0,0,0,0.03)',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {/* Exercise Image Demonstration */}
                    {hasImages ? (
                      <div
                        style={{
                          position: 'relative',
                          height: '180px',
                          background: '#f8fafc',
                          overflow: 'hidden',
                          cursor: 'pointer',
                        }}
                        onClick={() => setPreviewImageUrl(primaryImage)}
                        title="انقر لتكبير الصورة ومعاينة الحركة"
                      >
                        <img
                          src={primaryImage}
                          alt={exercise.name}
                          style={{
                            width: '100%',
                            height: '100%',
                            objectFit: 'cover',
                          }}
                          onError={(e) => {
                            e.target.style.display = 'none';
                          }}
                        />
                        <div
                          style={{
                            position: 'absolute',
                            bottom: '8px',
                            left: '8px',
                            background: 'rgba(15, 23, 42, 0.75)',
                            color: '#ffffff',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <Eye size={12} />
                          <span>معاينة الحركة</span>
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          height: '110px',
                          background: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#94a3b8',
                        }}
                      >
                        <Dumbbell size={32} />
                      </div>
                    )}

                    {/* Card Content */}
                    <div style={{ padding: '16px', flex: 1, display: 'flex', flexDirection: 'column' }}>
                      {/* Muscle & Equipment Badges */}
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
                        <span
                          style={{
                            background: '#f0fdfa',
                            color: '#0f766e',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '0.72rem',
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
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                          }}
                        >
                          {translateEquipment(exercise.equipment)}
                        </span>
                      </div>

                      {/* Title */}
                      <h3
                        style={{
                          margin: '0 0 6px 0',
                          fontSize: '1rem',
                          fontWeight: 900,
                          color: '#0f172a',
                          lineHeight: 1.4,
                        }}
                      >
                        {exercise.name_ar || exercise.name}
                      </h3>
                      {exercise.name_ar && exercise.name && exercise.name_ar !== exercise.name && (
                        <div style={{ fontSize: '0.74rem', color: '#64748b', marginBottom: '8px' }} dir="ltr">
                          {exercise.name}
                        </div>
                      )}

                      {/* Default Reps / Sets Recommendation */}
                      <div
                        style={{
                          background: '#f8fafc',
                          padding: '8px 10px',
                          borderRadius: '8px',
                          fontSize: '0.74rem',
                          color: '#334155',
                          marginBottom: '12px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <span style={{ fontWeight: 800, color: '#0f766e' }}>الجرعة المقترحة:</span>
                        <span>
                          {exercise.defaultSets} × {exercise.defaultReps}
                        </span>
                      </div>

                      {/* Steps Accordion */}
                      {Array.isArray(exercise.instructions) && exercise.instructions.length > 0 && (
                        <div style={{ marginBottom: '14px' }}>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedExerciseId(isExpanded ? null : exercise.id)
                            }
                            style={{
                              background: 'transparent',
                              border: 'none',
                              color: '#0284c7',
                              padding: 0,
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <span>{isExpanded ? 'إخفاء خطوات الأداء' : 'عرض خطوات الأداء بالتفصيل'}</span>
                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>

                          {isExpanded && (
                            <div
                              style={{
                                background: '#f8fafc',
                                border: '1px solid #e2e8f0',
                                borderRadius: '10px',
                                padding: '10px',
                                marginTop: '8px',
                                fontSize: '0.75rem',
                                color: '#475569',
                                lineHeight: 1.6,
                              }}
                            >
                              <ol style={{ margin: 0, paddingRight: '18px' }}>
                                {exercise.instructions.map((step, sIdx) => (
                                  <li key={sIdx} style={{ marginBottom: '4px' }}>
                                    {step}
                                  </li>
                                ))}
                              </ol>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Actions: Add to Prescription */}
                      <div style={{ marginTop: 'auto', paddingTop: '8px' }}>
                        <button
                          type="button"
                          onClick={() => handleToggleExercise(exercise)}
                          style={{
                            width: '100%',
                            padding: '10px 14px',
                            borderRadius: '10px',
                            border: 'none',
                            background: isSelected ? '#0d9488' : '#f1f5f9',
                            color: isSelected ? '#ffffff' : '#1e293b',
                            fontWeight: 800,
                            fontSize: '0.84rem',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: '6px',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          {isSelected ? (
                            <>
                              <Check size={16} />
                              <span>محدد في الروشتة (اضغط للإلغاء)</span>
                            </>
                          ) : (
                            <>
                              <Plus size={16} />
                              <span>إضافة إلى برنامج المريض</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Prescription Cart & WhatsApp Dispatch Drawer */}
        {isPrescriptionDrawerOpen && (
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              border: '2px solid #0d9488',
              padding: '20px',
              boxShadow: '0 8px 30px rgba(0,0,0,0.06)',
              display: 'flex',
              flexDirection: 'column',
              maxHeight: 'calc(100vh - 120px)',
              position: 'sticky',
              top: '20px',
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
                marginBottom: '16px',
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900, color: '#0f172a' }}>
                  روشتة التمارين المنزلية 📋
                </h2>
                <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>
                  {selectedExercises.length} تمارين محددة للإرسال
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPrescriptionDrawerOpen(false)}
                style={{
                  border: 'none',
                  background: '#f1f5f9',
                  padding: '6px',
                  borderRadius: '8px',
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
                  border: '1px solid #ccfbf1',
                  borderRadius: '12px',
                  padding: '14px',
                  marginBottom: '16px',
                }}
              >
                <div style={{ fontWeight: 800, fontSize: '0.82rem', color: '#0f766e', marginBottom: '8px' }}>
                  بيانات المريض ومستلم الواتساب:
                </div>

                {/* If patients list exists and not locked to initial patient */}
                {patientsList.length > 0 && !initialPatient && (
                  <div style={{ marginBottom: '10px' }}>
                    <label style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 700 }}>
                      اختر مريضاً مسجلاً بالمركز:
                    </label>
                    <select
                      onChange={(e) => handleSelectPatientDropdown(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.8rem',
                        marginTop: '4px',
                        fontFamily: 'inherit',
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
                    <label style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 700 }}>اسم المريض *</label>
                    <input
                      type="text"
                      placeholder="اسم المريض"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.82rem',
                        marginTop: '4px',
                        fontFamily: 'inherit',
                      }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 700 }}>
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
                        padding: '8px 10px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        fontSize: '0.82rem',
                        marginTop: '4px',
                        fontFamily: 'inherit',
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 700 }}>
                    التشخيص / الشكوى الطبية (اختياري)
                  </label>
                  <input
                    type="text"
                    placeholder="مثال: تأهيل انزلاق غضروفي قطني، خشونة الركبة..."
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      fontSize: '0.82rem',
                      marginTop: '4px',
                      fontFamily: 'inherit',
                    }}
                  />
                </div>
              </div>

              {/* Selected Exercises List & Prescription Customization */}
              <div style={{ marginBottom: '16px' }}>
                <div style={{ fontWeight: 800, fontSize: '0.84rem', color: '#1e293b', marginBottom: '10px' }}>
                  التمارين المحددة وتخصيص الجرعة:
                </div>

                {selectedExercises.length === 0 ? (
                  <div
                    style={{
                      padding: '30px 14px',
                      textAlign: 'center',
                      background: '#f8fafc',
                      borderRadius: '12px',
                      border: '1px dashed #cbd5e1',
                      color: '#64748b',
                      fontSize: '0.8rem',
                    }}
                  >
                    لم تقم باختيار أي تمرين بعد. اضغط على زر <strong>"إضافة إلى برنامج المريض"</strong> من البطاقات
                    على اليمين.
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {selectedExercises.map((item, idx) => (
                      <div
                        key={item.id}
                        style={{
                          background: '#f8fafc',
                          border: '1px solid #e2e8f0',
                          borderRadius: '12px',
                          padding: '12px',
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
                          <div style={{ fontWeight: 900, fontSize: '0.85rem', color: '#0f172a' }}>
                            {idx + 1}. {item.name_ar || item.name}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleToggleExercise(item)}
                            title="حذف من الروشتة"
                            style={{
                              border: 'none',
                              background: 'transparent',
                              color: '#ef4444',
                              cursor: 'pointer',
                              padding: '2px',
                            }}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        {/* Parameter Grid */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '6px' }}>
                          <div>
                            <label style={{ fontSize: '0.68rem', color: '#64748b' }}>المجموعات والتكرار:</label>
                            <input
                              type="text"
                              value={item.prescribedSets || '3 مجموعات × 10 تكرارات'}
                              onChange={(e) =>
                                handleUpdateExerciseParam(item.id, 'prescribedSets', e.target.value)
                              }
                              style={{
                                width: '100%',
                                padding: '5px 8px',
                                borderRadius: '6px',
                                border: '1px solid #cbd5e1',
                                fontSize: '0.74rem',
                                fontFamily: 'inherit',
                              }}
                            />
                          </div>

                          <div>
                            <label style={{ fontSize: '0.68rem', color: '#64748b' }}>التكرار اليومي:</label>
                            <input
                              type="text"
                              value={item.prescribedFrequency || 'مرتين يومياً'}
                              onChange={(e) =>
                                handleUpdateExerciseParam(item.id, 'prescribedFrequency', e.target.value)
                              }
                              style={{
                                width: '100%',
                                padding: '5px 8px',
                                borderRadius: '6px',
                                border: '1px solid #cbd5e1',
                                fontSize: '0.74rem',
                                fontFamily: 'inherit',
                              }}
                            />
                          </div>
                        </div>

                        <div>
                          <label style={{ fontSize: '0.68rem', color: '#64748b' }}>ملاحظات خاصة بالتمرين:</label>
                          <input
                            type="text"
                            placeholder="مثال: تجنب ثني الركبة بزاوية حادة..."
                            value={item.prescribedNotes || ''}
                            onChange={(e) =>
                              handleUpdateExerciseParam(item.id, 'prescribedNotes', e.target.value)
                            }
                            style={{
                              width: '100%',
                              padding: '5px 8px',
                              borderRadius: '6px',
                              border: '1px solid #cbd5e1',
                              fontSize: '0.74rem',
                              fontFamily: 'inherit',
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* General Recommendations */}
              <div style={{ marginBottom: '14px' }}>
                <label style={{ fontSize: '0.72rem', color: '#475569', fontWeight: 700 }}>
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
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    fontSize: '0.78rem',
                    marginTop: '4px',
                    fontFamily: 'inherit',
                  }}
                />
              </div>
            </div>

            {/* Bottom Actions */}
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
                  padding: '12px 16px',
                  borderRadius: '12px',
                  fontWeight: 900,
                  fontSize: '0.92rem',
                  cursor: selectedExercises.length === 0 ? 'not-allowed' : 'pointer',
                  opacity: selectedExercises.length === 0 ? 0.6 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(22, 163, 74, 0.25)',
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
                    border: '1px solid #cbd5e1',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                  }}
                >
                  <Eye size={14} />
                  <span>معاينة النص</span>
                </button>

                <button
                  type="button"
                  onClick={handleCopyMessage}
                  style={{
                    background: '#f8fafc',
                    color: '#334155',
                    border: '1px solid #cbd5e1',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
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

      {/* WhatsApp Message Preview Modal */}
      {showPreviewModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.7)',
            backdropFilter: 'blur(4px)',
            zIndex: 10000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '20px',
              maxWidth: '600px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 25px 50px rgba(0,0,0,0.25)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                padding: '18px 22px',
                background: '#f8fafc',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MessageCircle size={20} color="#16a34a" />
                <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900 }}>
                  معاينة رسالة التمارين على واتساب
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPreviewModal(false)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  color: '#64748b',
                }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '20px', overflowY: 'auto', flex: 1 }}>
              <div
                style={{
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '14px',
                  padding: '16px',
                  fontFamily: 'inherit',
                  fontSize: '0.85rem',
                  lineHeight: 1.7,
                  whiteSpace: 'pre-wrap',
                  color: '#14532d',
                }}
              >
                {previewMessageText}
              </div>
            </div>

            <div
              style={{
                padding: '16px 20px',
                borderTop: '1px solid #e2e8f0',
                background: '#f8fafc',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <button
                type="button"
                onClick={handleCopyMessage}
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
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
                <span>نسخ النص</span>
              </button>

              <button
                type="button"
                onClick={handleSendWhatsApp}
                style={{
                  background: '#16a34a',
                  border: 'none',
                  color: '#ffffff',
                  padding: '10px 20px',
                  borderRadius: '10px',
                  fontWeight: 900,
                  fontSize: '0.88rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <Send size={16} />
                <span>فتح وإرسال عبر واتساب الآن</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Large Image Zoom Modal */}
      {previewImageUrl && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            zIndex: 10001,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
          onClick={() => setPreviewImageUrl(null)}
        >
          <div
            style={{ position: 'relative', maxWidth: '800px', width: '100%', textAlign: 'center' }}
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewImageUrl}
              alt="توضيح التمرين"
              style={{
                maxWidth: '100%',
                maxHeight: '80vh',
                borderRadius: '16px',
                boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
              }}
            />
            <button
              type="button"
              onClick={() => setPreviewImageUrl(null)}
              style={{
                position: 'absolute',
                top: '-14px',
                left: '-14px',
                background: '#ffffff',
                border: 'none',
                borderRadius: '50%',
                width: '36px',
                height: '36px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                boxShadow: '0 4px 10px rgba(0,0,0,0.3)',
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
