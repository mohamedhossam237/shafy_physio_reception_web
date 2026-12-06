import { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Keyboard, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { isAvailableAsync, shareAsync } from 'expo-sharing';
import {
  CLINICAL_GOALS,
  CLINICAL_TAGS,
  FOOD_CATEGORIES,
  MEAL_SLOTS,
  NUTRITION_INSTRUCTION_PRESETS,
  NUTRITION_PROTOCOLS,
  foods,
  foodsById,
  portionValues,
  searchFoods,
} from '../../lib/nutritionCatalog';
import {
  buildNutritionProgramWhatsAppMessage,
  computeProgramNutritionSummary,
  saveNutritionPrescription,
} from '../../lib/nutritionPrescription';
import {
  subscribeCenterCustomFoods,
  subscribeCenterCustomProtocols,
} from '../../lib/centerCustomNutrition';
import { normalizeEgyptianPhone, normalizePhoneForWhatsApp } from '../../lib/exerciseService';
import { lookupFoodProduct } from '../../lib/nutritionProduct';
import { useExercisePatients } from '../../lib/reception/useExercisePatients';
import { notify } from '../../lib/receptionPlatform';
import { createNutritionPrescriptionPdf } from './nutritionPrescriptionPdf';
import { Action, Badge, Card, Choose, Copy, Detail, Feedback, Field, Icon, Page, Row, SectionTitle, Sheet, palette } from './ui';

const fmt = new Intl.NumberFormat('ar-EG', { maximumFractionDigits: 1 });
const QUICK_MEALS = [
  { id: 'breakfast', short: 'إفطار', emoji: '🌅' },
  { id: 'lunch', short: 'غداء', emoji: '☀️' },
  { id: 'dinner', short: 'عشاء', emoji: '🌙' },
  { id: 'snack', short: 'سناك', emoji: '⚡' },
];

function FoodPhoto({ uri, name, large, onPress }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) {
    return (
      <View style={[styles.photoFallback, large && styles.largePhoto]}>
        <Icon name="restaurant-outline" size={34} color={palette.accent} />
      </View>
    );
  }
  const img = (
    <Image
      source={{ uri }}
      style={[styles.photo, large && styles.largePhoto]}
      resizeMode="cover"
      accessibilityLabel={name}
      onError={() => setFailed(true)}
    />
  );
  return onPress ? (
    <Pressable accessibilityRole="imagebutton" accessibilityLabel={name} onPress={onPress}>
      {img}
    </Pressable>
  ) : img;
}

function FoodCard({ food, meals, onToggleMeal, onOpenDetails }) {
  const cat = FOOD_CATEGORIES.find((c) => c.id === food.category) || { label: 'منتج معبأ', emoji: '📦' };
  return (
    <Card>
      <FoodPhoto uri={food.image} name={food.name} onPress={() => onOpenDetails(food)} />
      <Row style={styles.badgeRow}>
        <Badge>{food.isCenterCustom ? '⭐ خاص بالمركز' : `${cat.emoji} ${cat.label}`}</Badge>
        {food.values?.energy != null && <Badge>{`${fmt.format(food.values.energy)} سعرة / 100جم`}</Badge>}
      </Row>
      <Copy kind="heading">{food.name}</Copy>
      <Copy kind="muted">{food.servingDesc || 'القيم لكل 100 جم'}</Copy>
      <Row style={styles.macroRow}>
        <View style={styles.macroPill}>
          <Copy kind="muted">بروتين</Copy>
          <Copy kind="label">{food.values?.protein != null ? `${fmt.format(food.values.protein)}جم` : '—'}</Copy>
        </View>
        <View style={styles.macroPill}>
          <Copy kind="muted">كارب</Copy>
          <Copy kind="label">{food.values?.carbs != null ? `${fmt.format(food.values.carbs)}جم` : '—'}</Copy>
        </View>
        <View style={styles.macroPill}>
          <Copy kind="muted">دهون</Copy>
          <Copy kind="label">{food.values?.fat != null ? `${fmt.format(food.values.fat)}جم` : '—'}</Copy>
        </View>
        <View style={styles.macroPill}>
          <Copy kind="muted">ألياف</Copy>
          <Copy kind="label">{food.values?.fiber != null ? `${fmt.format(food.values.fiber)}جم` : '—'}</Copy>
        </View>
      </Row>
      <Copy kind="muted">أضف مباشرة إلى الوجبة:</Copy>
      <Row style={styles.quickMealsRow}>
        {QUICK_MEALS.map((slot) => {
          const added = (meals[slot.id] || []).some((entry) => entry.food.id === food.id);
          return (
            <Pressable
              key={slot.id}
              onPress={() => onToggleMeal(food, slot.id)}
              style={[styles.quickMealBtn, added && styles.quickMealBtnActive]}
            >
              <Copy kind="label" style={[styles.quickMealText, added && styles.quickMealTextActive]}>
                {added ? `✓ ${slot.short}` : `${slot.emoji} ${slot.short}`}
              </Copy>
            </Pressable>
          );
        })}
      </Row>
      <Action compact tone="ghost" icon="information-circle-outline" onPress={() => onOpenDetails(food)}>
        عرض المكونات وطريقة التحضير
      </Action>
    </Card>
  );
}

function FoodDetailsSheet({ food, meals, onToggleMeal, onClose }) {
  return (
    <Sheet title={food.name} close={onClose}>
      <Page>
        <FoodPhoto uri={food.image} name={food.name} large />
        <Card>
          <Copy kind="muted">{[food.nameEn, food.servingDesc].filter(Boolean).join(' · ')}</Copy>
          <Row style={styles.macroRow}>
            <View style={styles.macroPill}>
              <Copy kind="muted">السعرات</Copy>
              <Copy kind="label">{fmt.format(food.values?.energy || 0)}</Copy>
            </View>
            <View style={styles.macroPill}>
              <Copy kind="muted">بروتين</Copy>
              <Copy kind="label">{`${fmt.format(food.values?.protein || 0)} جم`}</Copy>
            </View>
            <View style={styles.macroPill}>
              <Copy kind="muted">كارب</Copy>
              <Copy kind="label">{`${fmt.format(food.values?.carbs || 0)} جم`}</Copy>
            </View>
            <View style={styles.macroPill}>
              <Copy kind="muted">دهون</Copy>
              <Copy kind="label">{`${fmt.format(food.values?.fat || 0)} جم`}</Copy>
            </View>
          </Row>
          {food.microHighlights?.length > 0 && (
            <Row style={styles.badgeRow}>
              {food.microHighlights.map((h, i) => (
                <Badge key={i}>{h}</Badge>
              ))}
            </Row>
          )}
        </Card>

        {food.ingredients?.length > 0 && (
          <Card>
            <Copy kind="heading">🥗 المكونات والعناصر الأساسية</Copy>
            {food.ingredients.map((item, idx) => (
              <Copy key={idx}>{`• ${item}`}</Copy>
            ))}
          </Card>
        )}

        {food.preparation ? (
          <Card>
            <Copy kind="heading">👨‍🍳 طريقة التحضير وتعزيز الامتصاص</Copy>
            <Copy>{food.preparation}</Copy>
          </Card>
        ) : null}

        {food.benefits ? (
          <Card>
            <Copy kind="heading">🩺 الفوائد في العلاج الطبيعي والتأهيل</Copy>
            <Copy>{food.benefits}</Copy>
          </Card>
        ) : null}

        {food.precautions ? (
          <Card>
            <Copy kind="heading">⚠️ تنبيهات واحتياطات طبية</Copy>
            <Copy kind="muted">{food.precautions}</Copy>
          </Card>
        ) : null}

        <Card>
          <Copy kind="label">إضافة / إزالة من الوجبات:</Copy>
          <Row style={styles.quickMealsRow}>
            {QUICK_MEALS.map((slot) => {
              const added = (meals[slot.id] || []).some((entry) => entry.food.id === food.id);
              return (
                <Pressable
                  key={slot.id}
                  onPress={() => onToggleMeal(food, slot.id)}
                  style={[styles.quickMealBtn, added && styles.quickMealBtnActive]}
                >
                  <Copy kind="label" style={[styles.quickMealText, added && styles.quickMealTextActive]}>
                    {added ? `✓ ${slot.short}` : `${slot.emoji} ${slot.short}`}
                  </Copy>
                </Pressable>
              );
            })}
          </Row>
          {food.sourceUrl ? (
            <Action
              compact
              tone="ghost"
              icon="open-outline"
              onPress={() => Linking.openURL(food.sourceUrl).catch(() => notify('تعذّر فتح المصدر.'))}
            >
              {`المصدر الموثوق: ${food.source}`}
            </Action>
          ) : null}
        </Card>
      </Page>
    </Sheet>
  );
}

export function Nutrition({ router }) {
  const { user, profile, centerId, centerName, patientsList, initialPatient } = useExercisePatients(router);

  // Catalog Filters
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedClinicalTag, setSelectedClinicalTag] = useState('all');
  const [visibleCount, setVisibleCount] = useState(20);
  const [showBarcode, setShowBarcode] = useState(false);

  // Barcode
  const [barcode, setBarcode] = useState('');
  const [product, setProduct] = useState(null);
  const [searching, setSearching] = useState(false);
  const [barcodeError, setBarcodeError] = useState('');

  // Custom Center Items synced from Firestore
  const [centerCustomFoods, setCenterCustomFoods] = useState([]);
  const [centerCustomProtocols, setCenterCustomProtocols] = useState([]);

  useEffect(() => {
    const u1 = subscribeCenterCustomFoods(centerId, setCenterCustomFoods);
    const u2 = subscribeCenterCustomProtocols(centerId, setCenterCustomProtocols);
    return () => {
      u1();
      u2();
    };
  }, [centerId]);

  // Prescription State
  const [activeMeal, setActiveMeal] = useState('breakfast');
  const [meals, setMeals] = useState({ breakfast: [], lunch: [], dinner: [], snack: [] });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailsFood, setDetailsFood] = useState(null);

  const [selectedPatientId, setSelectedPatientId] = useState(initialPatient?.id || null);
  const [patientName, setPatientName] = useState(initialPatient?.name || initialPatient?.name_ar || '');
  const [patientPhone, setPatientPhone] = useState(initialPatient?.phone || initialPatient?.mobile || '');
  const [diagnosis, setDiagnosis] = useState(initialPatient?.diagnosis || '');
  const [clinicalGoal, setClinicalGoal] = useState('anti_inflammatory');
  const [targetCalories, setTargetCalories] = useState('1800');
  const [targetProtein, setTargetProtein] = useState('110');
  const [waterTargetLiters, setWaterTargetLiters] = useState('2.5');
  const [supplementsNotes, setSupplementsNotes] = useState('');
  const [generalNotes, setGeneralNotes] = useState('');

  const [busyPdf, setBusyPdf] = useState(false);
  const [busyWa, setBusyWa] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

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

  const program = useMemo(
    () => ({
      patientName: patientName.trim() || 'المريض العزيز',
      doctorName: profile?.name_ar || profile?.name || 'موظف الاستقبال والتأهيل',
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
      profile,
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

  const whatsappMessage = useMemo(() => buildNutritionProgramWhatsAppMessage(program), [program]);

  function handleToggleMeal(food, mealId) {
    const slotLabel = MEAL_SLOTS.find((s) => s.id === mealId)?.label || 'الوجبة';
    const exists = (meals[mealId] || []).some((entry) => entry.food.id === food.id);
    if (exists) {
      setMeals((prev) => ({
        ...prev,
        [mealId]: (prev[mealId] || []).filter((entry) => entry.food.id !== food.id),
      }));
      notify(`تم حذف "${food.name}" من ${slotLabel}`);
    } else {
      setMeals((prev) => ({
        ...prev,
        [mealId]: [
          ...(prev[mealId] || []),
          { food, amount: String(food.defaultAmount || 100), note: '' },
        ],
      }));
      setActiveMeal(mealId);
      notify(`تمت إضافة "${food.name}" إلى ${slotLabel}`);
    }
  }

  function handleUpdateItem(mealId, foodId, patch) {
    setMeals((prev) => ({
      ...prev,
      [mealId]: (prev[mealId] || []).map((entry) =>
        entry.food.id === foodId ? { ...entry, ...patch } : entry
      ),
    }));
  }

  function handleApplyProtocol(proto) {
    const nextMeals = { breakfast: [], lunch: [], dinner: [], snack: [] };
    for (const slot of MEAL_SLOTS) {
      const items = proto.meals?.[slot.id] || [];
      nextMeals[slot.id] = items
        .map(({ foodId, amount, note, foodSnapshot }) => {
          const resolved = allFoodsById[foodId] || foodSnapshot;
          return resolved ? { food: resolved, amount: String(amount || resolved.defaultAmount || 100), note: note || '' } : null;
        })
        .filter(Boolean);
    }
    setMeals(nextMeals);
    setClinicalGoal(proto.goalId || 'balanced');
    setTargetCalories(String(proto.targetCalories || 1800));
    setTargetProtein(String(proto.targetProtein || 110));
    setWaterTargetLiters(String(proto.waterTargetLiters || 2.5));
    setGeneralNotes(proto.generalNotes || '');
    if (proto.supplementsNotes) setSupplementsNotes(proto.supplementsNotes);
    setDrawerOpen(true);
    notify(`تم تطبيق "${proto.title}" على الروشتة`);
  }

  async function findProduct() {
    if (searching) return;
    Keyboard.dismiss();
    setSearching(true);
    setBarcodeError('');
    setProduct(null);
    const { status, body } = await lookupFoodProduct(barcode.trim());
    if (status === 200) setProduct(body);
    else if (status === 400) setBarcodeError('أدخل رقم الباركود كما هو على العبوة.');
    else if (status === 404) setBarcodeError('المنتج غير موجود في Open Food Facts.');
    else setBarcodeError('مصدر المنتجات غير متاح مؤقتاً. يمكنك متابعة استخدام مكتبة الأغذية.');
    setSearching(false);
  }

  async function saveHistory(cleanPhone, format) {
    try {
      await saveNutritionPrescription({
        ...program,
        patientId: selectedPatientId || initialPatient?.id,
        patientName,
        patientPhone: cleanPhone,
        doctorUid: user?.uid || '',
        doctorName: program.doctorName,
        centerId,
        centerName: program.centerName,
        format,
      });
    } catch (err) {
      console.warn('Could not save nutrition prescription:', err);
    }
  }

  async function handleSendWhatsApp() {
    if (busyWa || summary.totalItems === 0) return;
    const cleanPhone = normalizeEgyptianPhone(patientPhone);
    const waPhone = normalizePhoneForWhatsApp(patientPhone);
    if (!waPhone || waPhone.length < 10) {
      notify('أدخل رقم هاتف صحيح للمريض قبل الإرسال عبر واتساب.');
      return;
    }
    setBusyWa(true);
    try {
      await saveHistory(cleanPhone, 'whatsapp');
      const waUrl = `https://api.whatsapp.com/send?phone=${waPhone}&text=${encodeURIComponent(whatsappMessage)}`;
      await Linking.openURL(waUrl);
    } catch {
      notify('تعذّر فتح واتساب على هذا الجهاز.');
    } finally {
      if (mounted.current) setBusyWa(false);
    }
  }

  async function handleSharePdf() {
    if (busyPdf || summary.totalItems === 0) return;
    setBusyPdf(true);
    setPdfError('');
    try {
      if (!(await isAvailableAsync())) {
        setPdfError('مشاركة ملفات PDF غير متاحة على هذا الجهاز. يمكنك الإرسال عبر واتساب.');
        return;
      }
      const uri = await createNutritionPrescriptionPdf(program);
      if (!mounted.current) return;
      await saveHistory(normalizeEgyptianPhone(patientPhone), 'pdf');
      await shareAsync(uri, {
        mimeType: 'application/pdf',
        dialogTitle: 'مشاركة روشتة التغذية العلاجية',
        UTI: 'com.adobe.pdf',
      });
    } catch (err) {
      console.error('Nutrition PDF error:', err);
      if (mounted.current) setPdfError('تعذّر إنشاء ملف PDF حالياً.');
    } finally {
      if (mounted.current) setBusyPdf(false);
    }
  }

  async function handleCopyText() {
    if (summary.totalItems === 0) return;
    await Clipboard.setStringAsync(whatsappMessage);
    notify('تم نسخ روشتة التغذية العلاجية بالكامل');
  }

  const activeEntries = meals[activeMeal] || [];
  const visibleItems = [...(product ? [product] : []), ...matches.slice(0, visibleCount)];

  return (
    <Page>
      {/* Top Prescription Summary Bar */}
      <Card>
        <Copy kind="heading">مكتبة التغذية العلاجية والتأهيل الغذائي 🥗</Copy>
        <Copy kind="muted">
          {`${foods.length + centerCustomFoods.length}+ غذاء وسناك ووجبة صحية بالصور والمكونات + ${allProtocols.length} بروتوكولات جاهزة.`}
        </Copy>
        <Action
          tone="primary"
          icon="document-text-outline"
          onPress={() => setDrawerOpen(true)}
        >
          {`فتح روشتة التغذية (${summary.totalItems} صنف)`}
        </Action>
      </Card>

      {/* Ready-to-Apply Clinical Protocols */}
      <SectionTitle>بروتوكولات التغذية العلاجية الجاهزة</SectionTitle>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalRow}>
        {allProtocols.map((proto) => (
          <View key={proto.id} style={styles.protocolCard}>
            <Badge>{`${proto.badge} · ${proto.targetCalories} سعرة`}</Badge>
            <Copy kind="label">{proto.title}</Copy>
            <Copy kind="muted">{proto.subtitle}</Copy>
            <Action compact tone="primary" onPress={() => handleApplyProtocol(proto)}>
              تطبيق البروتوكول
            </Action>
          </View>
        ))}
      </ScrollView>

      {/* Search, Barcode & Filters */}
      <SectionTitle>البحث والتصنيفات</SectionTitle>
      <Card>
        <Field
          label="بحث بالاسم أو المكون أو الفائدة"
          placeholder="مثل سلمون، شوفان، سناك، كولاجين، ركبة..."
          icon="search-outline"
          value={query}
          onChange={setQuery}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {FOOD_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => {
                  setSelectedCategory(cat.id);
                  setVisibleCount(20);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Copy kind="label" style={[styles.chipText, active && styles.chipTextActive]}>
                  {`${cat.emoji} ${cat.label}`}
                </Copy>
              </Pressable>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {CLINICAL_TAGS.map((tag) => {
            const active = selectedClinicalTag === tag.id;
            return (
              <Pressable
                key={tag.id}
                onPress={() => {
                  setSelectedClinicalTag(tag.id);
                  setVisibleCount(20);
                }}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Copy kind="label" style={[styles.chipText, active && styles.chipTextActive]}>
                  {tag.label}
                </Copy>
              </Pressable>
            );
          })}
        </ScrollView>

        <Action compact tone="ghost" icon="barcode-outline" onPress={() => setShowBarcode((prev) => !prev)}>
          {showBarcode ? 'إخفاء البحث بالباركود' : 'بحث بباركود منتج معبأ'}
        </Action>

        {showBarcode && (
          <>
            <Field
              label="رقم الباركود على العبوة"
              placeholder="مثال: 6221155000000"
              value={barcode}
              onChange={(value) => {
                setBarcode(value);
                setProduct(null);
                setBarcodeError('');
              }}
              keyboardType="number-pad"
              maxLength={14}
              editable={!searching}
              onSubmitEditing={findProduct}
              ltr
            />
            <Action icon="barcode-outline" onPress={findProduct} busy={searching}>
              بحث في Open Food Facts
            </Action>
            <Feedback message={barcodeError} error />
          </>
        )}
      </Card>

      {/* Food Cards */}
      <SectionTitle>{`الأغذية والوجبات (${matches.length})`}</SectionTitle>
      {visibleItems.map((food) => (
        <FoodCard
          key={food.id}
          food={food}
          meals={meals}
          onToggleMeal={handleToggleMeal}
          onOpenDetails={setDetailsFood}
        />
      ))}

      {matches.length > visibleCount && (
        <Action tone="ghost" onPress={() => setVisibleCount((prev) => prev + 20)}>
          {`عرض المزيد (${matches.length - visibleCount} متبقي)`}
        </Action>
      )}

      {!visibleItems.length && (
        <Card>
          <Copy kind="muted">لا توجد أغذية مطابقة للبحث أو الفلاتر الحالية.</Copy>
          <Action
            compact
            onPress={() => {
              setQuery('');
              setSelectedCategory('all');
              setSelectedClinicalTag('all');
            }}
          >
            إعادة تعيين الفلاتر
          </Action>
        </Card>
      )}

      {/* Food Details Modal */}
      {detailsFood && (
        <FoodDetailsSheet
          food={detailsFood}
          meals={meals}
          onToggleMeal={handleToggleMeal}
          onClose={() => setDetailsFood(null)}
        />
      )}

      {/* Nutrition Prescription Sheet */}
      {drawerOpen && (
        <Sheet title={`روشتة التغذية العلاجية (${summary.totalItems})`} close={() => setDrawerOpen(false)}>
          <Page>
            {/* Patient Info */}
            <Card>
              <Copy kind="heading">بيانات المريض والهدف العلاجي</Copy>
              {patientsList.length > 0 && (
                <Choose
                  label="اختيار مريض من المركز"
                  value={selectedPatientId || ''}
                  options={[
                    { value: '', label: '-- اختر مريضاً --' },
                    ...patientsList.map((p) => ({
                      value: p.id,
                      label: `${p.name || p.name_ar || 'مريض'}${p.phone ? ` (${p.phone})` : ''}`,
                    })),
                  ]}
                  onChange={(pid) => {
                    const found = patientsList.find((p) => p.id === pid);
                    if (found) {
                      setSelectedPatientId(found.id);
                      setPatientName(found.name || found.name_ar || '');
                      setPatientPhone(found.phone || found.mobile || '');
                      setDiagnosis(found.diagnosis || '');
                    }
                  }}
                />
              )}
              <Field label="اسم المريض" value={patientName} onChange={setPatientName} />
              <Field label="رقم واتساب المريض" value={patientPhone} onChange={setPatientPhone} keyboardType="phone-pad" ltr />
              <Field label="التشخيص / الحالة" value={diagnosis} onChange={setDiagnosis} />
              <Choose
                label="الهدف العلاجي"
                value={clinicalGoal}
                options={CLINICAL_GOALS.map((g) => ({ value: g.id, label: g.label }))}
                onChange={setClinicalGoal}
              />
              <Row style={styles.macroRow}>
                <View style={styles.thirdField}>
                  <Field label="سعرات" value={targetCalories} onChange={setTargetCalories} keyboardType="number-pad" ltr />
                </View>
                <View style={styles.thirdField}>
                  <Field label="بروتين (جم)" value={targetProtein} onChange={setTargetProtein} keyboardType="number-pad" ltr />
                </View>
                <View style={styles.thirdField}>
                  <Field label="ماء (لتر)" value={waterTargetLiters} onChange={setWaterTargetLiters} keyboardType="decimal-pad" ltr />
                </View>
              </Row>
            </Card>

            {/* Daily Totals */}
            <Card>
              <Copy kind="heading">إجمالي القيم اليومية للروشتة</Copy>
              <Row style={styles.macroRow}>
                <View style={styles.macroPill}>
                  <Copy kind="muted">السعرات</Copy>
                  <Copy kind="label">{`${fmt.format(summary.dailyTotals.energy || 0)} سعرة`}</Copy>
                </View>
                <View style={styles.macroPill}>
                  <Copy kind="muted">البروتين</Copy>
                  <Copy kind="label">{`${fmt.format(summary.dailyTotals.protein || 0)} جم`}</Copy>
                </View>
                <View style={styles.macroPill}>
                  <Copy kind="muted">الكارب</Copy>
                  <Copy kind="label">{`${fmt.format(summary.dailyTotals.carbs || 0)} جم`}</Copy>
                </View>
                <View style={styles.macroPill}>
                  <Copy kind="muted">الدهون</Copy>
                  <Copy kind="label">{`${fmt.format(summary.dailyTotals.fat || 0)} جم`}</Copy>
                </View>
              </Row>
            </Card>

            {/* Meal Tabs & Items */}
            <Card>
              <Copy kind="heading">جدول الوجبات اليومية</Copy>
              <Row style={styles.quickMealsRow}>
                {QUICK_MEALS.map((slot) => {
                  const active = activeMeal === slot.id;
                  const count = (meals[slot.id] || []).length;
                  return (
                    <Pressable
                      key={slot.id}
                      onPress={() => setActiveMeal(slot.id)}
                      style={[styles.quickMealBtn, active && styles.quickMealBtnActive]}
                    >
                      <Copy kind="label" style={[styles.quickMealText, active && styles.quickMealTextActive]}>
                        {`${slot.emoji} ${slot.short} (${count})`}
                      </Copy>
                    </Pressable>
                  );
                })}
              </Row>

              {activeEntries.length === 0 ? (
                <Copy kind="muted">لم تتم إضافة أصناف لهذه الوجبة بعد.</Copy>
              ) : (
                activeEntries.map(({ food, amount, note }) => {
                  const p = portionValues(food, Number(amount));
                  return (
                    <View key={food.id} style={styles.mealItemBox}>
                      <Copy kind="label">{food.name}</Copy>
                      <Copy kind="muted">
                        {`${p.energy != null ? `${fmt.format(p.energy)} سعرة` : '—'} · ${p.protein != null ? `${fmt.format(p.protein)} جم بروتين` : '—'}`}
                      </Copy>
                      <Field
                        label={`الكمية (${food.packaged ? 'جم/مل' : 'جم'})`}
                        value={amount}
                        onChange={(val) => handleUpdateItem(activeMeal, food.id, { amount: val })}
                        keyboardType="decimal-pad"
                        ltr
                      />
                      <Row style={styles.quickMealsRow}>
                        {[50, 100, 150, 200].map((g) => (
                          <Pressable
                            key={g}
                            onPress={() => handleUpdateItem(activeMeal, food.id, { amount: String(g) })}
                            style={styles.quickMealBtn}
                          >
                            <Copy kind="label" style={styles.quickMealText}>{`${g} جم`}</Copy>
                          </Pressable>
                        ))}
                      </Row>
                      <Field
                        label="ملاحظة تحضير (اختياري)"
                        value={note || ''}
                        onChange={(val) => handleUpdateItem(activeMeal, food.id, { note: val })}
                      />
                      <Action compact tone="danger" icon="trash-outline" onPress={() => handleToggleMeal(food, activeMeal)}>
                        حذف من الوجبة
                      </Action>
                    </View>
                  );
                })
              )}
            </Card>

            {/* Supplements & Notes */}
            <Card>
              <Field
                label="المكملات والمشروبات الداعمة (اختياري)"
                placeholder="مثال: أوميجا-3، فيتامين D3، كولاجين"
                value={supplementsNotes}
                onChange={setSupplementsNotes}
              />
              <Field
                label="تعليمات وإرشادات الأخصائي"
                multiline
                value={generalNotes}
                onChange={setGeneralNotes}
              />
              <Row style={styles.badgeRow}>
                {NUTRITION_INSTRUCTION_PRESETS.slice(0, 3).map((preset, idx) => (
                  <Action
                    key={idx}
                    compact
                    tone="ghost"
                    onPress={() =>
                      setGeneralNotes((prev) =>
                        prev.includes(preset) ? prev : prev.trim() ? `${prev.trim()}\n• ${preset}` : `• ${preset}`
                      )
                    }
                  >
                    {`+ ${preset.slice(0, 28)}…`}
                  </Action>
                ))}
              </Row>
            </Card>

            {/* Share & Send Actions */}
            <Card>
              <Action
                tone="primary"
                icon="logo-whatsapp"
                disabled={summary.totalItems === 0}
                busy={busyWa}
                onPress={handleSendWhatsApp}
              >
                إرسال روشتة التغذية عبر واتساب
              </Action>
              <Action
                icon="document-attach-outline"
                disabled={summary.totalItems === 0}
                busy={busyPdf}
                onPress={handleSharePdf}
              >
                إنشاء ومشاركة روشتة PDF
              </Action>
              <Action
                tone="ghost"
                icon="copy-outline"
                disabled={summary.totalItems === 0}
                onPress={handleCopyText}
              >
                نسخ نص الروشتة
              </Action>
              <Feedback message={pdfError} error />
            </Card>
          </Page>
        </Sheet>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  photo: { width: '100%', height: 150, borderRadius: 14, backgroundColor: '#eef6f5' },
  largePhoto: { height: 210 },
  photoFallback: {
    width: '100%',
    height: 150,
    borderRadius: 14,
    backgroundColor: '#eef6f5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeRow: { flexWrap: 'wrap', gap: 6 },
  macroRow: { flexWrap: 'wrap', gap: 6 },
  macroPill: {
    flex: 1,
    minWidth: 68,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  quickMealsRow: { flexWrap: 'wrap', gap: 6 },
  quickMealBtn: {
    flex: 1,
    minWidth: 68,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 6,
    alignItems: 'center',
  },
  quickMealBtnActive: {
    backgroundColor: '#0f766e',
    borderColor: '#0f766e',
  },
  quickMealText: { fontSize: 12, color: '#1e293b' },
  quickMealTextActive: { color: '#ffffff' },
  horizontalRow: { gap: 10, paddingVertical: 4 },
  protocolCard: {
    width: 240,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#dbe8e7',
    borderRadius: 16,
    padding: 12,
    gap: 6,
  },
  chipRow: { gap: 6, paddingVertical: 4 },
  chip: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
    borderRadius: 999,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  chipActive: {
    backgroundColor: '#0f766e',
    borderColor: '#0f766e',
  },
  chipText: { fontSize: 12, color: '#334155' },
  chipTextActive: { color: '#ffffff' },
  thirdField: { flex: 1, minWidth: 90 },
  mealItemBox: {
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingTop: 10,
    marginTop: 8,
    gap: 6,
  },
});
