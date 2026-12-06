import React, { useEffect, useMemo, useState } from 'react';
import {
  Apple,
  Barcode,
  BookmarkPlus,
  Calculator,
  Check,
  Copy,
  Droplets,
  Eye,
  Flame,
  Info,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
  Utensils,
  X,
} from 'lucide-react';
import {
  CLINICAL_GOALS,
  CLINICAL_TAGS,
  FOOD_CATEGORIES,
  MEAL_SLOTS,
  NUTRITION_INSTRUCTION_PRESETS,
  NUTRITION_PROTOCOLS,
  calculateDailyTargets,
  foods,
  foodsById,
  portionValues,
  searchFoods,
} from '@/lib/nutritionCatalog';
import {
  buildNutritionProgramWhatsAppMessage,
  computeProgramNutritionSummary,
  saveNutritionPrescription,
  sendOrOpenNutritionProgramWhatsApp,
} from '@/lib/nutritionPrescription';
import { normalizeEgyptianPhone } from '@/lib/exerciseService';
import {
  deleteCenterCustomFood,
  deleteCenterCustomProtocol,
  saveCenterCustomFood,
  saveCenterCustomProtocol,
  subscribeCenterCustomFoods,
  subscribeCenterCustomProtocols,
} from '@/lib/centerCustomNutrition';
import NutritionPrescriptionPdfActions from './NutritionPrescriptionPdfActions';
import { CustomFoodModal, SaveProtocolModal } from './CenterNutritionModals';
import styles from './NutritionLibrary.module.css';

const fmt = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 });
const digits = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';

function normalizeDigits(value) {
  return String(value || '').replace(/[٠-٩۰-۹]/g, (d) => String(digits.indexOf(d) % 10));
}

function getCategoryInfo(categoryId) {
  return FOOD_CATEGORIES.find((c) => c.id === categoryId) || { label: 'منتج معبأ', emoji: '📦' };
}

export default function NutritionLibrary({
  initialPatient = null,
  patientsList = [],
  currentDoctorName = '',
  currentDoctorUid = '',
  centerName = '',
  centerId = '',
  canManageCenterItems = false,
  onClose = null,
}) {
  // Search & Filters
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedClinicalTag, setSelectedClinicalTag] = useState('all');
  const [showBarcodePanel, setShowBarcodePanel] = useState(false);
  const [showCalculatorPanel, setShowCalculatorPanel] = useState(false);
  const [failedImages, setFailedImages] = useState({});

  // Barcode Lookup
  const [barcode, setBarcode] = useState('');
  const [scannedProduct, setScannedProduct] = useState(null);
  const [searchingBarcode, setSearchingBarcode] = useState(false);
  const [barcodeError, setBarcodeError] = useState('');

  // Quick BMR/Calorie Calculator
  const [calcWeight, setCalcWeight] = useState('78');
  const [calcHeight, setCalcHeight] = useState('172');
  const [calcAge, setCalcAge] = useState('35');
  const [calcGender, setCalcGender] = useState('male');
  const [calcActivity, setCalcActivity] = useState('light');

  // Prescription Drawer & Meals State
  const [isDrawerOpen, setIsDrawerOpen] = useState(true);
  const [activeMeal, setActiveMeal] = useState('breakfast');
  const [meals, setMeals] = useState({
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
  });

  // Patient & Clinical Plan Details
  const [selectedPatientId, setSelectedPatientId] = useState(initialPatient?.id || null);
  const [patientName, setPatientName] = useState(initialPatient?.name || initialPatient?.name_ar || '');
  const [patientPhone, setPatientPhone] = useState(initialPatient?.phone || initialPatient?.mobile || '');
  const [diagnosis, setDiagnosis] = useState(
    initialPatient?.diagnosis ||
      (Array.isArray(initialPatient?.diagnoses) ? initialPatient.diagnoses[0] : '') ||
      ''
  );
  const [clinicalGoal, setClinicalGoal] = useState('anti_inflammatory');
  const [targetCalories, setTargetCalories] = useState('1800');
  const [targetProtein, setTargetProtein] = useState('110');
  const [waterTargetLiters, setWaterTargetLiters] = useState('2.5');
  const [supplementsNotes, setSupplementsNotes] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');

  // Modals & UI feedback
  const [modalFood, setModalFood] = useState(null);
  const [modalMealTarget, setModalMealTarget] = useState('breakfast');
  const [modalAmount, setModalAmount] = useState('100');
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [savingPrescription, setSavingPrescription] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Center Custom Foods & Protocols (Synced from Firestore; Admin-only create/edit/delete)
  const [centerCustomFoods, setCenterCustomFoods] = useState([]);
  const [centerCustomProtocols, setCenterCustomProtocols] = useState([]);
  const [customFoodModalOpen, setCustomFoodModalOpen] = useState(false);
  const [editingCustomFood, setEditingCustomFood] = useState(null);
  const [savingCustomFood, setSavingCustomFood] = useState(false);
  const [saveProtocolModalOpen, setSaveProtocolModalOpen] = useState(false);
  const [editingCustomProtocol, setEditingCustomProtocol] = useState(null);
  const [protocolInitialDraft, setProtocolInitialDraft] = useState(null);
  const [savingCustomProtocol, setSavingCustomProtocol] = useState(false);
  const [visibleCount, setVisibleCount] = useState(24);
  const [aiNotes, setAiNotes] = useState('');
  const [generatingAiPlan, setGeneratingAiPlan] = useState(false);

  useEffect(() => {
    const unsubFoods = subscribeCenterCustomFoods(centerId, setCenterCustomFoods);
    const unsubProtocols = subscribeCenterCustomProtocols(centerId, setCenterCustomProtocols);
    return () => {
      unsubFoods();
      unsubProtocols();
    };
  }, [centerId]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3400);
  };

  const allFoodsById = useMemo(
    () => ({
      ...foodsById,
      ...Object.fromEntries(centerCustomFoods.map((f) => [f.id, f])),
    }),
    [centerCustomFoods]
  );

  const allProtocols = useMemo(
    () => [...centerCustomProtocols, ...NUTRITION_PROTOCOLS],
    [centerCustomProtocols]
  );

  const matches = useMemo(
    () =>
      searchFoods(query, {
        category: selectedCategory,
        clinicalTag: selectedClinicalTag,
        extraFoods: centerCustomFoods,
      }),
    [query, selectedCategory, selectedClinicalTag, centerCustomFoods]
  );

  const summary = useMemo(() => computeProgramNutritionSummary(meals), [meals]);
  const activeEntries = meals[activeMeal] || [];
  const activeMealMeta = MEAL_SLOTS.find((m) => m.id === activeMeal) || MEAL_SLOTS[0];

  const calcResult = useMemo(
    () =>
      calculateDailyTargets({
        weightKg: calcWeight,
        heightCm: calcHeight,
        age: calcAge,
        gender: calcGender,
        activity: calcActivity,
        goal: clinicalGoal,
      }),
    [calcWeight, calcHeight, calcAge, calcGender, calcActivity, clinicalGoal]
  );

  const program = useMemo(
    () => ({
      patientName: patientName.trim() || 'المريض العزيز',
      doctorName: currentDoctorName || 'أخصائي التغذية والعلاج الطبيعي',
      centerName: centerName || 'مركز شافي للعلاج الطبيعي والتأهيل',
      diagnosis: diagnosis.trim(),
      clinicalGoal,
      targetCalories,
      targetProtein,
      waterTargetLiters: Number(waterTargetLiters) || 2.5,
      meals,
      generalNotes: generalNotes.trim(),
      supplementsNotes: supplementsNotes.trim(),
    }),
    [
      patientName,
      currentDoctorName,
      centerName,
      diagnosis,
      clinicalGoal,
      targetCalories,
      targetProtein,
      waterTargetLiters,
      meals,
      generalNotes,
      supplementsNotes,
    ]
  );

  const formattedWhatsAppMessage = useMemo(() => buildNutritionProgramWhatsAppMessage(program), [program]);

  // Barcode Search
  async function handleBarcodeSearch(event) {
    event.preventDefault();
    if (searchingBarcode) return;
    const code = normalizeDigits(barcode.trim());
    setScannedProduct(null);
    setBarcodeError('');
    if (!/^(?:\d{8}|\d{12,14})$/.test(code)) {
      setBarcodeError('أدخل رقم باركود صحيح (8 أو 12–14 رقماً) كما هو على العبوة.');
      return;
    }
    setSearchingBarcode(true);
    try {
      const response = await fetch(`/api/nutrition/product?barcode=${code}`);
      if (response.status === 404) setBarcodeError('المنتج غير موجود في قاعدة Open Food Facts.');
      else if (!response.ok) throw new Error('Lookup failed');
      else {
        const data = await response.json();
        setScannedProduct(data);
        showToast(`تم العثور على "${data.name}" ✨`);
      }
    } catch {
      setBarcodeError('مصدر المنتجات غير متاح مؤقتاً. يمكنك الاستمرار باستخدام مكتبة الأغذية العلاجية.');
    } finally {
      setSearchingBarcode(false);
    }
  }

  // Add food to meal
  function handleAddFood(food, targetMealId = activeMeal, customAmount = null, customNote = '') {
    const amountVal = String(customAmount || food.defaultAmount || 100);
    setMeals((prev) => {
      const current = prev[targetMealId] || [];
      if (current.some((item) => item.food.id === food.id)) {
        return prev;
      }
      return {
        ...prev,
        [targetMealId]: [...current, { food, amount: amountVal, note: customNote }],
      };
    });
    setIsDrawerOpen(true);
    const mealLabel = MEAL_SLOTS.find((m) => m.id === targetMealId)?.label || 'الوجبة';
    showToast(`تمت إضافة "${food.name}" إلى ${mealLabel} ✨`);
  }

  function handleUpdateItem(mealId, foodId, patch) {
    setMeals((prev) => ({
      ...prev,
      [mealId]: (prev[mealId] || []).map((entry) =>
        entry.food.id === foodId ? { ...entry, ...patch } : entry
      ),
    }));
  }

  function handleRemoveItem(mealId, foodId) {
    setMeals((prev) => ({
      ...prev,
      [mealId]: (prev[mealId] || []).filter((entry) => entry.food.id !== foodId),
    }));
  }

  // Apply 1-Click Clinical Protocol (supports both built-in and center custom protocols)
  function handleApplyProtocol(protocol) {
    const nextMeals = { breakfast: [], lunch: [], dinner: [], snack: [] };
    for (const slot of MEAL_SLOTS) {
      const protoItems = protocol.meals?.[slot.id] || [];
      nextMeals[slot.id] = protoItems
        .map(({ foodId, amount, note, foodSnapshot }) => {
          const food = allFoodsById[foodId] || foodSnapshot;
          return food ? { food, amount: String(amount), note: note || '' } : null;
        })
        .filter(Boolean);
    }
    setMeals(nextMeals);
    setClinicalGoal(protocol.goalId || 'balanced');
    setTargetCalories(String(protocol.targetCalories || 1800));
    setTargetProtein(String(protocol.targetProtein || 110));
    setWaterTargetLiters(String(protocol.waterTargetLiters || 2.5));
    setGeneralNotes(protocol.generalNotes || '');
    if (protocol.supplementsNotes) setSupplementsNotes(protocol.supplementsNotes);
    setIsDrawerOpen(true);
    showToast(`تم تطبيق "${protocol.title}" على الروشتة بنجاح 🎯`);
  }

  // Admin-only: Create / Edit / Delete Custom Center Food
  async function handleSaveCustomFood(formPayload, docId) {
    setSavingCustomFood(true);
    try {
      await saveCenterCustomFood({
        centerId,
        userUid: currentDoctorUid,
        userName: currentDoctorName,
        docId,
        payload: formPayload,
      });
      setCustomFoodModalOpen(false);
      setEditingCustomFood(null);
      showToast(docId ? 'تم تحديث الصنف الخاص بالمركز ✓' : 'تمت إضافة الوجبة لمكتبة المركز بنجاح ⭐');
    } finally {
      setSavingCustomFood(false);
    }
  }

  async function handleDeleteCustomFood(food) {
    if (!food?.docId) return;
    if (!window.confirm(`هل تريد حذف "${food.name}" من مكتبة المركز؟`)) return;
    try {
      await deleteCenterCustomFood(food.docId);
      showToast(`تم حذف "${food.name}" من مكتبة المركز`);
    } catch {
      alert('تعذّر حذف الصنف. حاول مرة أخرى.');
    }
  }

  // Toggle food in a specific meal slot (1-click add/remove for Breakfast, Lunch, Dinner, or Snack)
  function handleToggleFoodInMeal(food, targetMealId) {
    const exists = (meals[targetMealId] || []).some((item) => item.food.id === food.id);
    const mealLabel = MEAL_SLOTS.find((m) => m.id === targetMealId)?.label || 'الوجبة';
    if (exists) {
      handleRemoveItem(targetMealId, food.id);
      showToast(`تم حذف "${food.name}" من ${mealLabel}`);
    } else {
      handleAddFood(food, targetMealId);
      setActiveMeal(targetMealId);
    }
  }

  // Admin-only: Create / Edit Custom Center Protocol
  async function handleSaveCustomProtocol(protocolPayload, docId = null) {
    setSavingCustomProtocol(true);
    try {
      await saveCenterCustomProtocol({
        centerId,
        userUid: currentDoctorUid,
        userName: currentDoctorName,
        docId,
        protocol: protocolPayload,
      });
      setSaveProtocolModalOpen(false);
      setEditingCustomProtocol(null);
      setProtocolInitialDraft(null);
      showToast(
        docId
          ? `تم تحديث البروتوكول "${protocolPayload.title}" بنجاح ✓`
          : `تم حفظ "${protocolPayload.title}" كبروتوكول خاص بالمركز ⭐`
      );
    } finally {
      setSavingCustomProtocol(false);
    }
  }

  async function handleDeleteCustomProtocol(proto) {
    if (!proto?.docId) return;
    if (!window.confirm(`هل تريد حذف البروتوكول "${proto.title}" من بروتوكولات المركز؟`)) return;
    try {
      await deleteCenterCustomProtocol(proto.docId);
      showToast(`تم حذف البروتوكول "${proto.title}"`);
    } catch {
      alert('تعذّر حذف البروتوكول. حاول مرة أخرى.');
    }
  }

  async function handleGenerateAiPlan() {
    if (generatingAiPlan) return;
    setGeneratingAiPlan(true);
    try {
      const response = await fetch('/api/nutrition/ai-suggest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          patientName,
          diagnosis,
          clinicalGoal,
          targetCalories,
          targetProtein,
          waterTargetLiters,
          notes: aiNotes,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data?.error || 'تعذّر توليد الخطة الذكية.');
      }
      const nextMeals = { breakfast: [], lunch: [], dinner: [], snack: [] };
      for (const slot of MEAL_SLOTS) {
        const list = Array.isArray(data.meals?.[slot.id]) ? data.meals[slot.id] : [];
        nextMeals[slot.id] = list
          .map(({ foodId, amount, note }) => {
            const resolved = allFoodsById[foodId];
            return resolved ? { food: resolved, amount: String(amount || resolved.defaultAmount || 100), note: note || '' } : null;
          })
          .filter(Boolean);
      }
      setMeals(nextMeals);
      if (data.targetCalories) setTargetCalories(String(data.targetCalories));
      if (data.targetProtein) setTargetProtein(String(data.targetProtein));
      if (data.waterTargetLiters) setWaterTargetLiters(String(data.waterTargetLiters));
      if (data.supplementsNotes) setSupplementsNotes(data.supplementsNotes);
      if (data.generalNotes) setGeneralNotes(data.generalNotes);
      setIsDrawerOpen(true);
      showToast('تم إنشاء خطة تغذية علاجية ذكية عبر Fanar AI ✨');
    } catch (err) {
      alert(err?.message || 'تعذّر الاتصال بمحرك Fanar AI حالياً.');
    } finally {
      setGeneratingAiPlan(false);
    }
  }

  function handleSelectPatientDropdown(pId) {
    if (!pId) return;
    const found = patientsList.find((p) => p.id === pId);
    if (found) {
      setSelectedPatientId(found.id);
      setPatientName(found.name || found.name_ar || '');
      setPatientPhone(found.phone || found.mobile || '');
      setDiagnosis(found.diagnosis || (Array.isArray(found.diagnoses) ? found.diagnoses[0] : '') || '');
    }
  }

  function handleAppendInstruction(text) {
    setGeneralNotes((prev) => {
      const clean = prev.trim();
      if (clean.includes(text)) return clean;
      return clean ? `${clean}\n• ${text}` : `• ${text}`;
    });
  }

  const saveCurrentPrescription = (cleanPhone, format) =>
    saveNutritionPrescription({
      ...program,
      patientId: selectedPatientId || initialPatient?.id,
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
    await saveCurrentPrescription(cleanPhone, 'pdf');
  };

  async function handleSendWhatsApp() {
    if (savingPrescription) return;
    if (summary.totalItems === 0) {
      alert('يرجى إضافة صنف غذائي واحد على الأقل إلى الروشتة قبل الإرسال.');
      return;
    }
    const cleanPhone = normalizeEgyptianPhone(patientPhone);
    if (!cleanPhone || cleanPhone.length < 10) {
      alert('يرجى إدخال رقم هاتف صحيح للمريض لإرسال الروشتة عبر واتساب.');
      return;
    }
    try {
      setSavingPrescription(true);
      try {
        await saveCurrentPrescription(cleanPhone, 'whatsapp');
      } catch (err) {
        console.warn('Could not save nutrition prescription to Firestore:', err);
      }
      await sendOrOpenNutritionProgramWhatsApp({
        phone: cleanPhone,
        message: formattedWhatsAppMessage,
        openFallbackWindow: true,
      });
      showToast('جاري فتح واتساب لإرسال روشتة التغذية العلاجية للمريض 📲');
      setShowPreviewModal(false);
    } finally {
      setSavingPrescription(false);
    }
  }

  function handleCopyMessage() {
    if (summary.totalItems === 0) return;
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(formattedWhatsAppMessage);
      showToast('تم نسخ روشتة التغذية بالكامل إلى الحافظة 📋');
    }
  }

  function openFoodDetails(food) {
    setModalFood(food);
    setModalMealTarget(activeMeal);
    setModalAmount(String(food.defaultAmount || 100));
  }

  const calPercent =
    Number(targetCalories) > 0 && summary.dailyTotals.energy != null
      ? Math.min(100, Math.round((summary.dailyTotals.energy / Number(targetCalories)) * 100))
      : 0;
  const protPercent =
    Number(targetProtein) > 0 && summary.dailyTotals.protein != null
      ? Math.min(100, Math.round((summary.dailyTotals.protein / Number(targetProtein)) * 100))
      : 0;

  function renderFoodCard(food) {
    const cat = getCategoryInfo(food.category);
    const inActiveMeal = activeEntries.some((entry) => entry.food.id === food.id);
    const imgBroken = failedImages[food.id] || !food.image;

    return (
      <article
        key={food.id}
        className={`${styles.foodCard} ${inActiveMeal ? styles.foodCardSelected : ''}`}
      >
        <div className={styles.cardMedia} onClick={() => openFoodDetails(food)}>
          {!imgBroken ? (
            <img
              src={food.image}
              alt={food.name}
              className={styles.cardImg}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setFailedImages((prev) => ({ ...prev, [food.id]: true }))}
            />
          ) : (
            <div className={styles.cardImgFallback}>{cat.emoji}</div>
          )}
          <span className={styles.cardCatBadge}>
            {food.isCenterCustom ? '⭐ خاص بالمركز' : `${cat.emoji} ${cat.label}`}
          </span>
          {food.values?.energy != null && (
            <span className={styles.cardKcalBadge}>{fmt.format(food.values.energy)} سعرة / 100جم</span>
          )}
        </div>

        <div className={styles.cardBody}>
          <div>
            <h3 className={styles.cardTitle}>{food.name}</h3>
            <div className={styles.cardServing}>
              {food.servingDesc || (food.packaged ? 'لكل 100 جم / مل' : 'القيم لكل 100 جم')}
            </div>
          </div>

          <div className={styles.macroGrid}>
            <div className={styles.macroBox}>
              <small>بروتين</small>
              <strong>{food.values?.protein != null ? `${fmt.format(food.values.protein)}ج` : '—'}</strong>
            </div>
            <div className={styles.macroBox}>
              <small>كارب</small>
              <strong>{food.values?.carbs != null ? `${fmt.format(food.values.carbs)}ج` : '—'}</strong>
            </div>
            <div className={styles.macroBox}>
              <small>دهون</small>
              <strong>{food.values?.fat != null ? `${fmt.format(food.values.fat)}ج` : '—'}</strong>
            </div>
            <div className={styles.macroBox}>
              <small>ألياف</small>
              <strong>{food.values?.fiber != null ? `${fmt.format(food.values.fiber)}ج` : '—'}</strong>
            </div>
          </div>

          {food.microHighlights?.length > 0 && (
            <div className={styles.highlightsRow}>
              {food.microHighlights.slice(0, 3).map((item, idx) => (
                <span key={idx} className={styles.highlightPill}>
                  {item}
                </span>
              ))}
            </div>
          )}

          <div className={styles.cardActions}>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#475569' }}>
              أضف مباشرة إلى الوجبة:
            </div>
            <div className={styles.quickMealGrid}>
              {[
                { id: 'breakfast', short: 'إفطار', emoji: '🌅' },
                { id: 'lunch', short: 'غداء', emoji: '☀️' },
                { id: 'dinner', short: 'عشاء', emoji: '🌙' },
                { id: 'snack', short: 'سناك', emoji: '⚡' },
              ].map((slot) => {
                const inSlot = (meals[slot.id] || []).some((entry) => entry.food.id === food.id);
                return (
                  <button
                    key={slot.id}
                    type="button"
                    className={`${styles.quickMealBtn} ${inSlot ? styles.quickMealBtnActive : ''}`}
                    onClick={() => handleToggleFoodInMeal(food, slot.id)}
                    title={inSlot ? `حذف من ${slot.short}` : `إضافة إلى ${slot.short}`}
                  >
                    {inSlot ? <Check size={11} /> : <span>{slot.emoji}</span>}
                    <span>{slot.short}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className={styles.detailsBtn}
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => openFoodDetails(food)}
              title="عرض المكونات والتفاصيل العلاجية"
            >
              <Info size={14} /> عرض المكونات وطريقة التحضير
            </button>
          </div>
          {canManageCenterItems && food.isCenterCustom && (
            <div style={{ display: 'flex', gap: '6px', paddingTop: '4px', borderTop: '1px dashed #e2e8f0' }}>
              <button
                type="button"
                className={styles.detailsBtn}
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={() => {
                  setEditingCustomFood(food);
                  setCustomFoodModalOpen(true);
                }}
              >
                <Pencil size={13} /> تعديل
              </button>
              <button
                type="button"
                className={styles.detailsBtn}
                style={{ color: '#dc2626', borderColor: '#fecaca', background: '#fef2f2' }}
                onClick={() => handleDeleteCustomFood(food)}
                title="حذف من مكتبة المركز"
              >
                <Trash2 size={13} />
              </button>
            </div>
          )}
        </div>
      </article>
    );
  }

  return (
    <div className={styles.wrapper}>
      {toastMsg && (
        <div className={styles.toast} role="status">
          <Sparkles size={17} color="#38bdf8" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Hero Banner */}
      <header className={styles.banner}>
        <div className={styles.bannerMain}>
          <div className={styles.bannerTitleRow}>
            <div className={styles.bannerIcon}>
              <Utensils size={25} color="#ffffff" />
            </div>
            <div>
              <h1>مكتبة التغذية العلاجية والتأهيل الغذائي 🥗</h1>
              <div className={styles.bannerBadges}>
                <span className={styles.badge}>
                  {foods.length + centerCustomFoods.length}+ وجبة وغذاء علاجي بالصور
                </span>
                <span className={`${styles.badge} ${styles.badgeHighlight}`}>
                  <Sparkles size={12} /> {allProtocols.length} بروتوكولات تأهيلية جاهزة
                </span>
                <span className={styles.badge}>روشتة PDF وواتساب فورية 📄</span>
              </div>
            </div>
          </div>
          <p className={styles.bannerDesc}>
            صمّم روشتة تغذية علاجية متكاملة لمريضك بالصور والمكونات والحصص الدقيقة لدعم استشفاء العضلات،
            تخفيف التهابات المفاصل، وإدارة الوزن — مع إرسال مباشر عبر واتساب وتصدير PDF معتمد للمركز.
          </p>
        </div>

        <div className={styles.bannerActions}>
          {canManageCenterItems && (
            <button
              type="button"
              className={styles.drawerToggleBtn}
              style={{ background: '#fef3c7', color: '#92400e' }}
              onClick={() => {
                setEditingCustomFood(null);
                setCustomFoodModalOpen(true);
              }}
            >
              <Plus size={17} />
              <span>إضافة وجبة / غذاء للمركز</span>
            </button>
          )}
          <button
            type="button"
            className={styles.drawerToggleBtn}
            onClick={() => setIsDrawerOpen((prev) => !prev)}
          >
            <Send size={17} />
            <span>روشتة التغذية</span>
            {summary.totalItems > 0 && <span className={styles.countPill}>{summary.totalItems}</span>}
          </button>
          {onClose && (
            <button type="button" className={styles.closeBtn} onClick={onClose} title="إغلاق">
              <X size={20} />
            </button>
          )}
        </div>
      </header>

      <div className={`${styles.mainGrid} ${isDrawerOpen ? styles.mainGridWithDrawer : ''}`}>
        {/* Right / Main Catalog Column */}
        <div style={{ minWidth: 0 }}>
          {/* Ready-to-Apply Clinical Rehab Protocols */}
          <section className={styles.protocolsCard} aria-label="بروتوكولات التغذية العلاجية الجاهزة">
            <div className={styles.sectionHeader}>
              <h2 className={styles.sectionTitle}>
                <Sparkles size={17} color="#0d9488" />
                بروتوكولات التغذية العلاجية الجاهزة (تطبيق بضغطة واحدة)
              </h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.76rem', color: '#64748b', fontWeight: 700 }}>
                  تملأ الإفطار والغداء والعشاء والسناك والأهداف تلقائياً
                </span>
                {canManageCenterItems && (
                  <button
                    type="button"
                    className={styles.primaryBtn}
                    style={{ padding: '7px 12px', fontSize: '0.78rem', background: '#d97706' }}
                    onClick={() => {
                      setEditingCustomProtocol(null);
                      setProtocolInitialDraft(null);
                      setSaveProtocolModalOpen(true);
                    }}
                  >
                    <Plus size={15} /> إضافة بروتوكول جديد للمركز
                  </button>
                )}
              </div>
            </div>
            <div className={styles.protocolsGrid}>
              {allProtocols.map((proto) => (
                <div key={proto.id} className={styles.protocolItem}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                    <span className={styles.protocolBadge} style={{ background: proto.color }}>
                      {proto.badge} · {proto.targetCalories} سعرة
                    </span>
                    {canManageCenterItems && proto.isCenterCustom && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCustomProtocol(proto);
                            setProtocolInitialDraft(null);
                            setSaveProtocolModalOpen(true);
                          }}
                          style={{ border: 'none', background: 'transparent', color: '#0f766e', cursor: 'pointer', padding: '2px' }}
                          title="تعديل بروتوكول المركز"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomProtocol(proto)}
                          style={{ border: 'none', background: 'transparent', color: '#ef4444', cursor: 'pointer', padding: '2px' }}
                          title="حذف بروتوكول المركز"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className={styles.protocolName}>{proto.title}</div>
                  <div className={styles.protocolSub}>{proto.subtitle}</div>
                  <button
                    type="button"
                    className={styles.protocolBtn}
                    onClick={() => handleApplyProtocol(proto)}
                  >
                    تطبيق البروتوكول على الروشتة
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Search, Barcode, Calculator & Filter Toolbar */}
          <section className={styles.toolbar}>
            <div className={styles.searchRow}>
              <div className={styles.searchBox}>
                <Apple size={17} className={styles.searchIcon} />
                <input
                  type="search"
                  className={styles.searchInput}
                  placeholder="ابحث بالاسم أو المكون أو الفائدة (مثل: سلمون، كولاجين، أوميجا، شوفان، ركبة)..."
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {query && (
                  <button
                    type="button"
                    className={styles.clearSearchBtn}
                    onClick={() => setQuery('')}
                    aria-label="مسح البحث"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>

              <button
                type="button"
                className={`${styles.toolToggleBtn} ${showBarcodePanel ? styles.toolToggleBtnActive : ''}`}
                onClick={() => setShowBarcodePanel((prev) => !prev)}
              >
                <Barcode size={16} /> بحث بالباركود
              </button>

              <button
                type="button"
                className={`${styles.toolToggleBtn} ${showCalculatorPanel ? styles.toolToggleBtnActive : ''}`}
                onClick={() => setShowCalculatorPanel((prev) => !prev)}
              >
                <Calculator size={16} /> حاسبة السعرات والبروتين
              </button>
            </div>

            {showBarcodePanel && (
              <div className={styles.subToolPanel}>
                <form className={styles.barcodeForm} onSubmit={handleBarcodeSearch}>
                  <label className={styles.fieldLabel} style={{ flex: 1 }}>
                    باركود منتج معبأ (Open Food Facts)
                    <input
                      dir="ltr"
                      inputMode="numeric"
                      maxLength={14}
                      className={styles.barcodeInput}
                      placeholder="مثال: 6221155000000"
                      value={barcode}
                      onChange={(e) => {
                        setBarcode(e.target.value);
                        setBarcodeError('');
                      }}
                      disabled={searchingBarcode}
                    />
                  </label>
                  <button type="submit" className={styles.primaryBtn} disabled={searchingBarcode}>
                    {searchingBarcode ? 'جاري البحث…' : 'بحث عن المنتج'}
                  </button>
                </form>
                {barcodeError && (
                  <p role="alert" style={{ margin: 0, color: '#dc2626', fontSize: '0.8rem', fontWeight: 700 }}>
                    {barcodeError}
                  </p>
                )}
                {scannedProduct && <div style={{ maxWidth: '320px' }}>{renderFoodCard(scannedProduct)}</div>}
              </div>
            )}

            {showCalculatorPanel && (
              <div className={styles.subToolPanel}>
                <div className={styles.calcGrid}>
                  <label className={styles.fieldLabel}>
                    الوزن (كجم)
                    <input
                      type="number"
                      className={styles.fieldInput}
                      value={calcWeight}
                      onChange={(e) => setCalcWeight(e.target.value)}
                    />
                  </label>
                  <label className={styles.fieldLabel}>
                    الطول (سم)
                    <input
                      type="number"
                      className={styles.fieldInput}
                      value={calcHeight}
                      onChange={(e) => setCalcHeight(e.target.value)}
                    />
                  </label>
                  <label className={styles.fieldLabel}>
                    العمر (سنة)
                    <input
                      type="number"
                      className={styles.fieldInput}
                      value={calcAge}
                      onChange={(e) => setCalcAge(e.target.value)}
                    />
                  </label>
                  <label className={styles.fieldLabel}>
                    النوع
                    <select
                      className={styles.fieldInput}
                      value={calcGender}
                      onChange={(e) => setCalcGender(e.target.value)}
                    >
                      <option value="male">ذكر</option>
                      <option value="female">أنثى</option>
                    </select>
                  </label>
                  <label className={styles.fieldLabel}>
                    النشاط الحركي
                    <select
                      className={styles.fieldInput}
                      value={calcActivity}
                      onChange={(e) => setCalcActivity(e.target.value)}
                    >
                      <option value="sedentary">محدود الحركة / راحة</option>
                      <option value="light">نشاط خفيف / جلسات تأهيل</option>
                      <option value="moderate">نشاط متوسط</option>
                      <option value="active">رياضي نشط</option>
                    </select>
                  </label>
                </div>
                {calcResult && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: '10px',
                      background: '#ffffff',
                      padding: '10px 12px',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                    }}
                  >
                    <div style={{ fontSize: '0.82rem', fontWeight: 800, color: '#0f172a' }}>
                      BMI: <span style={{ color: '#0f766e' }}>{calcResult.bmi}</span> · المقترح:{' '}
                      <span style={{ color: '#0f766e' }}>{calcResult.targetCalories} سعرة</span> ·{' '}
                      <span style={{ color: '#2563eb' }}>{calcResult.targetProtein} جم بروتين</span> ·{' '}
                      <span style={{ color: '#0284c7' }}>{calcResult.waterTargetLiters} لتر ماء</span>
                    </div>
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      onClick={() => {
                        setTargetCalories(String(calcResult.targetCalories));
                        setTargetProtein(String(calcResult.targetProtein));
                        setWaterTargetLiters(String(calcResult.waterTargetLiters));
                        setIsDrawerOpen(true);
                        showToast('تم اعتماد السعرات والبروتين والماء في الروشتة ✓');
                      }}
                    >
                      اعتماد الأهداف في الروشتة
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Category Filter Tabs */}
            <div className={styles.chipRow}>
              {FOOD_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`${styles.chip} ${selectedCategory === cat.id ? styles.chipActive : ''}`}
                  onClick={() => setSelectedCategory(cat.id)}
                >
                  <span>{cat.emoji}</span>
                  <span>{cat.label}</span>
                </button>
              ))}
            </div>

            {/* Clinical Rehab Condition Filter */}
            <div className={styles.chipRow}>
              {CLINICAL_TAGS.map((tag) => {
                const active = selectedClinicalTag === tag.id;
                return (
                  <button
                    key={tag.id}
                    type="button"
                    className={`${styles.clinicalChip} ${active ? styles.clinicalChipActive : ''}`}
                    style={active ? { background: tag.color } : undefined}
                    onClick={() => setSelectedClinicalTag(tag.id)}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Quick Active Meal Switcher Bar (Breakfast / Lunch / Dinner / Snack) */}
          <div className={styles.activeMealBar}>
            <span style={{ fontSize: '0.82rem', fontWeight: 900, color: '#0f766e' }}>
              🍽️ توزيع وجبات الروشتة ({matches.length} صنف متاح):
            </span>
            <div className={styles.chipRow}>
              {MEAL_SLOTS.map((slot) => {
                const count = (meals[slot.id] || []).length;
                const active = activeMeal === slot.id;
                return (
                  <button
                    key={slot.id}
                    type="button"
                    className={`${styles.chip} ${active ? styles.chipActive : ''}`}
                    onClick={() => {
                      setActiveMeal(slot.id);
                      setIsDrawerOpen(true);
                    }}
                  >
                    <span>{slot.emoji}</span>
                    <span>{slot.label}</span>
                    <span style={{ fontWeight: 900 }}>({count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Food Cards Grid */}
          {matches.length === 0 ? (
            <div className={styles.toolbar} style={{ textAlign: 'center', padding: '32px' }}>
              <p style={{ margin: 0, fontWeight: 800, color: '#475569' }}>
                لا توجد أغذية مطابقة للبحث أو الفلاتر الحالية.
              </p>
              <div>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => {
                    setQuery('');
                    setSelectedCategory('all');
                    setSelectedClinicalTag('all');
                  }}
                >
                  إعادة تعيين الفلاتر
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.cardsGrid}>{matches.slice(0, visibleCount).map(renderFoodCard)}</div>
              {matches.length > visibleCount && (
                <div style={{ textAlign: 'center', marginTop: '18px' }}>
                  <button
                    type="button"
                    className={styles.secondaryBtn}
                    style={{ padding: '10px 24px', fontSize: '0.88rem' }}
                    onClick={() => setVisibleCount((prev) => prev + 24)}
                  >
                    عرض المزيد من الأغذية والوجبات ({matches.length - visibleCount} متبقي)
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky Nutrition Prescription Drawer */}
        {isDrawerOpen && (
          <aside className={styles.drawer} aria-label="روشتة التغذية العلاجية">
            <div className={styles.drawerHeader}>
              <h2 className={styles.drawerTitle}>
                <Utensils size={18} /> روشتة التغذية العلاجية ({summary.totalItems})
              </h2>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b' }}
                title="إخفاء اللوحة"
              >
                <X size={18} />
              </button>
            </div>

            {/* Patient Info */}
            <div className={styles.drawerSection}>
              <h3 className={styles.drawerSectionTitle}>
                <User size={15} color="#0f766e" /> بيانات المريض والهدف العلاجي
              </h3>
              {patientsList.length > 0 && (
                <select
                  className={styles.fieldInput}
                  value={selectedPatientId || ''}
                  onChange={(e) => handleSelectPatientDropdown(e.target.value)}
                >
                  <option value="">-- اختر مريضاً من المركز --</option>
                  {patientsList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name || p.name_ar || 'مريض'} {p.phone ? `(${p.phone})` : ''}
                    </option>
                  ))}
                </select>
              )}
              <div className={styles.twoCol}>
                <input
                  type="text"
                  className={styles.fieldInput}
                  placeholder="اسم المريض"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                />
                <input
                  type="tel"
                  dir="ltr"
                  className={styles.fieldInput}
                  placeholder="01xxxxxxxxx"
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                />
              </div>
              <input
                type="text"
                className={styles.fieldInput}
                placeholder="التشخيص / الحالة (مثال: خشونة ركبة، تأهيل رباط صليبي)"
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
              />
              <select
                className={styles.fieldInput}
                value={clinicalGoal}
                onChange={(e) => setClinicalGoal(e.target.value)}
              >
                {CLINICAL_GOALS.map((g) => (
                  <option key={g.id} value={g.id}>
                    الهدف: {g.label}
                  </option>
                ))}
              </select>
              <div className={styles.threeCol}>
                <label className={styles.fieldLabel}>
                  سعرات مستهدفة
                  <input
                    type="number"
                    className={styles.fieldInput}
                    value={targetCalories}
                    onChange={(e) => setTargetCalories(e.target.value)}
                  />
                </label>
                <label className={styles.fieldLabel}>
                  بروتين (جم)
                  <input
                    type="number"
                    className={styles.fieldInput}
                    value={targetProtein}
                    onChange={(e) => setTargetProtein(e.target.value)}
                  />
                </label>
                <label className={styles.fieldLabel}>
                  ماء (لتر)
                  <input
                    type="number"
                    step="0.1"
                    className={styles.fieldInput}
                    value={waterTargetLiters}
                    onChange={(e) => setWaterTargetLiters(e.target.value)}
                  />
                </label>
              </div>
              <input
                type="text"
                className={styles.fieldInput}
                placeholder="ملاحظة للذكاء الاصطناعي (مثال: سكري، لا يحب السمك، حساسية ألبان)"
                value={aiNotes}
                onChange={(e) => setAiNotes(e.target.value)}
              />
              <button
                type="button"
                className={styles.primaryBtn}
                style={{ background: 'linear-gradient(135deg, #0f766e 0%, #2563eb 100%)' }}
                onClick={handleGenerateAiPlan}
                disabled={generatingAiPlan}
              >
                <Sparkles size={15} />
                {generatingAiPlan ? 'جاري تصميم الخطة عبر Fanar AI…' : 'اقتراح خطة وجبات ذكية (Fanar AI)'}
              </button>
            </div>

            {/* Daily Totals Dashboard */}
            <div className={styles.drawerSection}>
              <h3 className={styles.drawerSectionTitle}>
                <Flame size={15} color="#ea580c" /> ملخص القيم اليومية للروشتة
              </h3>
              <div className={styles.progressWrap}>
                <div className={styles.progressRow}>
                  <div className={styles.progressMeta}>
                    <span>السعرات</span>
                    <span>
                      {fmt.format(summary.dailyTotals.energy || 0)} / {targetCalories || '—'} سعرة
                    </span>
                  </div>
                  <div className={styles.progressTrack}>
                    <div
                      className={styles.progressFill}
                      style={{ width: `${calPercent}%`, background: '#0d9488' }}
                    />
                  </div>
                </div>
                <div className={styles.progressRow}>
                  <div className={styles.progressMeta}>
                    <span>البروتين</span>
                    <span>
                      {fmt.format(summary.dailyTotals.protein || 0)} / {targetProtein || '—'} جم
                    </span>
                  </div>
                  <div className={styles.progressTrack}>
                    <div
                      className={styles.progressFill}
                      style={{ width: `${protPercent}%`, background: '#2563eb' }}
                    />
                  </div>
                </div>
              </div>
              <div className={styles.threeCol} style={{ textAlign: 'center', fontSize: '0.75rem', fontWeight: 800 }}>
                <div className={styles.macroBox}>
                  <small>كارب</small>
                  <strong>{fmt.format(summary.dailyTotals.carbs || 0)} جم</strong>
                </div>
                <div className={styles.macroBox}>
                  <small>دهون</small>
                  <strong>{fmt.format(summary.dailyTotals.fat || 0)} جم</strong>
                </div>
                <div className={styles.macroBox}>
                  <small>ألياف</small>
                  <strong>{fmt.format(summary.dailyTotals.fiber || 0)} جم</strong>
                </div>
              </div>
            </div>

            {/* Meal Slot Tabs */}
            <div className={styles.drawerSection}>
              <h3 className={styles.drawerSectionTitle}>
                <Droplets size={15} color="#0284c7" /> جدول الوجبات (اختر الوجبة لإضافة أصناف لها)
              </h3>
              <div className={styles.mealTabs}>
                {MEAL_SLOTS.map((slot) => {
                  const count = (meals[slot.id] || []).length;
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      className={`${styles.mealTab} ${activeMeal === slot.id ? styles.mealTabActive : ''}`}
                      onClick={() => setActiveMeal(slot.id)}
                    >
                      <span>
                        {slot.emoji} {slot.label}
                      </span>
                      <span>({count})</span>
                    </button>
                  );
                })}
              </div>

              {activeEntries.length === 0 ? (
                <p style={{ margin: '4px 0', fontSize: '0.79rem', color: '#64748b', textAlign: 'center' }}>
                  اضغط «أضف لـ {activeMealMeta.label}» من المكتبة أو طبّق بروتوكولاً جاهزاً.
                </p>
              ) : (
                <div style={{ display: 'grid', gap: '8px' }}>
                  {activeEntries.map(({ food, amount, note }) => {
                    const p = portionValues(food, Number(amount));
                    return (
                      <div key={food.id} className={styles.mealItemCard}>
                        <div className={styles.mealItemTop}>
                          {food.image && !failedImages[food.id] && (
                            <img
                              src={food.image}
                              alt={food.name}
                              className={styles.mealThumb}
                              referrerPolicy="no-referrer"
                            />
                          )}
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ fontWeight: 900, fontSize: '0.84rem', color: '#0f172a' }}>
                              {food.name}
                            </div>
                            <div style={{ fontSize: '0.73rem', color: '#0f766e', fontWeight: 800 }}>
                              {p.energy != null ? `${fmt.format(p.energy)} سعرة` : '—'} ·{' '}
                              {p.protein != null ? `${fmt.format(p.protein)} جم بروتين` : '—'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(activeMeal, food.id)}
                            style={{ border: 'none', background: 'transparent', color: '#ef4444', cursor: 'pointer' }}
                            title="حذف الصنف"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>

                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <input
                            type="number"
                            min="1"
                            step="any"
                            className={styles.fieldInput}
                            style={{ width: '88px' }}
                            value={amount}
                            onChange={(e) => handleUpdateItem(activeMeal, food.id, { amount: e.target.value })}
                          />
                          <span style={{ fontSize: '0.74rem', fontWeight: 800, color: '#64748b' }}>
                            {food.packaged ? 'جم/مل' : 'جم'}
                          </span>
                          <div className={styles.portionPresets}>
                            {[50, 100, 150, 200].map((g) => (
                              <button
                                key={g}
                                type="button"
                                className={styles.presetBtn}
                                onClick={() => handleUpdateItem(activeMeal, food.id, { amount: String(g) })}
                              >
                                {g}
                              </button>
                            ))}
                          </div>
                        </div>

                        <input
                          type="text"
                          className={styles.fieldInput}
                          placeholder="ملاحظة تحضير أو توقيت (اختياري)..."
                          value={note || ''}
                          onChange={(e) => handleUpdateItem(activeMeal, food.id, { note: e.target.value })}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Supplements & General Notes */}
            <div className={styles.drawerSection}>
              <label className={styles.fieldLabel}>
                المكملات والمشروبات الداعمة (اختياري)
                <input
                  type="text"
                  className={styles.fieldInput}
                  placeholder="مثال: أوميجا-3، فيتامين D3، كولاجين، مغنيسيوم قبل النوم"
                  value={supplementsNotes}
                  onChange={(e) => setSupplementsNotes(e.target.value)}
                />
              </label>
              <label className={styles.fieldLabel}>
                تعليمات وإرشادات الأخصائي
                <textarea
                  rows={3}
                  className={styles.fieldInput}
                  placeholder="أضف تعليمات خاصة أو اختر من الإرشادات الجاهزة أدناه..."
                  value={generalNotes}
                  onChange={(e) => setGeneralNotes(e.target.value)}
                />
              </label>
              <div className={styles.portionPresets}>
                {NUTRITION_INSTRUCTION_PRESETS.slice(0, 4).map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={styles.presetBtn}
                    onClick={() => handleAppendInstruction(preset)}
                  >
                    + {preset.slice(0, 32)}…
                  </button>
                ))}
              </div>
            </div>

            {/* WhatsApp & Copy Actions */}
            <div className={styles.waActions}>
              <button
                type="button"
                className={styles.waBtn}
                onClick={handleSendWhatsApp}
                disabled={savingPrescription || summary.totalItems === 0}
              >
                <MessageCircle size={18} />
                {savingPrescription ? 'جاري الحفظ والإرسال…' : 'إرسال روشتة التغذية عبر واتساب'}
              </button>

              <div className={styles.twoCol}>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => setShowPreviewModal(true)}
                  disabled={summary.totalItems === 0}
                >
                  <Eye size={15} /> معاينة الرسالة
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={handleCopyMessage}
                  disabled={summary.totalItems === 0}
                >
                  <Copy size={15} /> نسخ النص
                </button>
              </div>

              <NutritionPrescriptionPdfActions
                program={program}
                totalItems={summary.totalItems}
                patientId={selectedPatientId || initialPatient?.id}
                patientPhone={patientPhone}
                onSave={handleSavePdf}
              />

              {canManageCenterItems && summary.totalItems > 0 && (
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  style={{ borderColor: '#d97706', color: '#b45309', background: '#fffbeb' }}
                  onClick={() => {
                    setEditingCustomProtocol(null);
                    setProtocolInitialDraft({
                      goalId: clinicalGoal,
                      targetCalories,
                      targetProtein,
                      waterTargetLiters,
                      supplementsNotes,
                      generalNotes,
                      meals,
                    });
                    setSaveProtocolModalOpen(true);
                  }}
                >
                  <BookmarkPlus size={16} /> حفظ هذه الروشتة كبروتوكول للمركز ⭐
                </button>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Food Clinical Details Modal */}
      {modalFood && (
        <div className={styles.modalBackdrop} onClick={() => setModalFood(null)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHero}>
              {modalFood.image && !failedImages[modalFood.id] ? (
                <img
                  src={modalFood.image}
                  alt={modalFood.name}
                  className={styles.modalHeroImg}
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className={styles.cardImgFallback}>{getCategoryInfo(modalFood.category).emoji}</div>
              )}
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setModalFood(null)}
                aria-label="إغلاق"
              >
                <X size={20} />
              </button>
            </div>

            <div className={styles.modalBody}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.28rem', fontWeight: 900 }}>{modalFood.name}</h2>
                <div style={{ fontSize: '0.82rem', color: '#64748b', fontWeight: 700, marginTop: '3px', display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span>{modalFood.nameEn} · {modalFood.servingDesc}</span>
                  {modalFood.source && (
                    modalFood.sourceUrl ? (
                      <a
                        href={modalFood.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        style={{ color: '#0f766e', fontSize: '0.76rem', fontWeight: 800, textDecoration: 'underline' }}
                      >
                        المصدر الموثوق: {modalFood.source} ↗
                      </a>
                    ) : (
                      <span style={{ color: '#0f766e', fontSize: '0.76rem', fontWeight: 800 }}>
                        المصدر: {modalFood.source}
                      </span>
                    )
                  )}
                </div>
              </div>

              <div className={styles.macroGrid} style={{ gridTemplateColumns: 'repeat(5, 1fr)' }}>
                <div className={styles.macroBox}>
                  <small>السعرات</small>
                  <strong>{fmt.format(modalFood.values?.energy || 0)}</strong>
                </div>
                <div className={styles.macroBox}>
                  <small>بروتين</small>
                  <strong>{fmt.format(modalFood.values?.protein || 0)} جم</strong>
                </div>
                <div className={styles.macroBox}>
                  <small>كارب</small>
                  <strong>{fmt.format(modalFood.values?.carbs || 0)} جم</strong>
                </div>
                <div className={styles.macroBox}>
                  <small>دهون</small>
                  <strong>{fmt.format(modalFood.values?.fat || 0)} جم</strong>
                </div>
                <div className={styles.macroBox}>
                  <small>ألياف</small>
                  <strong>{fmt.format(modalFood.values?.fiber || 0)} جم</strong>
                </div>
              </div>

              {modalFood.ingredients?.length > 0 && (
                <div className={styles.detailBox}>
                  <h4>🥗 المكونات والعناصر الأساسية</h4>
                  <ul>
                    {modalFood.ingredients.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {modalFood.preparation && (
                <div className={styles.detailBox}>
                  <h4>👨‍🍳 طريقة التحضير وتعزيز الامتصاص</h4>
                  <p>{modalFood.preparation}</p>
                </div>
              )}

              {modalFood.benefits && (
                <div className={styles.detailBox}>
                  <h4>🩺 الفوائد في العلاج الطبيعي والتأهيل</h4>
                  <p>{modalFood.benefits}</p>
                </div>
              )}

              {modalFood.precautions && (
                <div className={styles.detailBox} style={{ borderColor: '#fecaca', background: '#fef2f2' }}>
                  <h4 style={{ color: '#b91c1c', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <ShieldAlert size={15} /> تنبيهات واحتياطات طبية
                  </h4>
                  <p>{modalFood.precautions}</p>
                </div>
              )}

              {/* Quick Add to Selected Meal */}
              <div
                style={{
                  display: 'flex',
                  gap: '8px',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  borderTop: '1px solid #e2e8f0',
                  paddingTop: '12px',
                }}
              >
                <select
                  className={styles.fieldInput}
                  style={{ width: 'auto', minWidth: '150px' }}
                  value={modalMealTarget}
                  onChange={(e) => setModalMealTarget(e.target.value)}
                >
                  {MEAL_SLOTS.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.emoji} {slot.label}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  className={styles.fieldInput}
                  style={{ width: '100px' }}
                  value={modalAmount}
                  onChange={(e) => setModalAmount(e.target.value)}
                />
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#64748b' }}>جم/مل</span>
                <button
                  type="button"
                  className={styles.primaryBtn}
                  style={{ flex: 1 }}
                  onClick={() => {
                    handleAddFood(modalFood, modalMealTarget, modalAmount);
                    setModalFood(null);
                  }}
                >
                  <Plus size={16} /> إضافة للروشتة
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Preview Modal */}
      {showPreviewModal && (
        <div className={styles.modalBackdrop} onClick={() => setShowPreviewModal(false)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalBody}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 900, color: '#0f766e' }}>
                  معاينة رسالة روشتة التغذية (واتساب)
                </h2>
                <button
                  type="button"
                  onClick={() => setShowPreviewModal(false)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}
                >
                  <X size={20} />
                </button>
              </div>
              <textarea readOnly className={styles.previewText} value={formattedWhatsAppMessage} />
              <div className={styles.twoCol}>
                <button type="button" className={styles.waBtn} onClick={handleSendWhatsApp}>
                  <MessageCircle size={17} /> إرسال الآن عبر واتساب
                </button>
                <button type="button" className={styles.secondaryBtn} onClick={handleCopyMessage}>
                  <Copy size={16} /> نسخ النص
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Admin-Only: Add / Edit Custom Center Food Modal */}
      {canManageCenterItems && customFoodModalOpen && (
        <CustomFoodModal
          editingFood={editingCustomFood}
          saving={savingCustomFood}
          onClose={() => {
            setCustomFoodModalOpen(false);
            setEditingCustomFood(null);
          }}
          onSubmit={handleSaveCustomFood}
        />
      )}

      {/* Admin-Only: Create / Edit Center Protocol Modal */}
      {canManageCenterItems && saveProtocolModalOpen && (
        <SaveProtocolModal
          editingProtocol={editingCustomProtocol}
          initialDraft={protocolInitialDraft}
          allFoodsById={allFoodsById}
          extraFoods={centerCustomFoods}
          saving={savingCustomProtocol}
          onClose={() => {
            setSaveProtocolModalOpen(false);
            setEditingCustomProtocol(null);
            setProtocolInitialDraft(null);
          }}
          onSubmit={handleSaveCustomProtocol}
        />
      )}
    </div>
  );
}
