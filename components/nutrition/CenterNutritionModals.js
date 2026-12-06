import React, { useMemo, useState } from 'react';
import { BookmarkPlus, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { CLINICAL_GOALS, CLINICAL_TAGS, FOOD_CATEGORIES, MEAL_SLOTS, searchFoods } from '@/lib/nutritionCatalog';
import styles from './NutritionLibrary.module.css';

const CREATABLE_CATEGORIES = FOOD_CATEGORIES.filter(
  (cat) => cat.id !== 'all' && cat.id !== 'center_custom'
);

const CLINICAL_TAG_OPTIONS = CLINICAL_TAGS.filter((t) => t.id !== 'all');

function buildInitialFoodForm(editingFood) {
  if (!editingFood) {
    return {
      name: '',
      nameEn: '',
      category: 'ready_meals',
      image: '',
      defaultAmount: '250',
      servingDesc: 'طبق متوسط (250 جم)',
      energy: '',
      protein: '',
      carbs: '',
      fat: '',
      fiber: '',
      ingredientsText: '',
      highlightsText: '',
      preparation: '',
      benefits: '',
      precautions: '',
      clinicalTags: ['anti_inflammatory'],
    };
  }
  return {
    name: editingFood.name || '',
    nameEn: editingFood.nameEn || '',
    category: editingFood.category || 'ready_meals',
    image: editingFood.image || '',
    defaultAmount: String(editingFood.defaultAmount || 150),
    servingDesc: editingFood.servingDesc || '',
    energy: editingFood.values?.energy != null ? String(editingFood.values.energy) : '',
    protein: editingFood.values?.protein != null ? String(editingFood.values.protein) : '',
    carbs: editingFood.values?.carbs != null ? String(editingFood.values.carbs) : '',
    fat: editingFood.values?.fat != null ? String(editingFood.values.fat) : '',
    fiber: editingFood.values?.fiber != null ? String(editingFood.values.fiber) : '',
    ingredientsText: (editingFood.ingredients || []).join('\n'),
    highlightsText: (editingFood.microHighlights || []).join('، '),
    preparation: editingFood.preparation || '',
    benefits: editingFood.benefits || '',
    precautions: editingFood.precautions || '',
    clinicalTags: Array.isArray(editingFood.clinicalTags) ? editingFood.clinicalTags : [],
  };
}

export function CustomFoodModal({ editingFood = null, saving = false, onClose, onSubmit }) {
  const [form, setForm] = useState(() => buildInitialFoodForm(editingFood));
  const [error, setError] = useState('');

  function toggleTag(tagId) {
    setForm((prev) => ({
      ...prev,
      clinicalTags: prev.clinicalTags.includes(tagId)
        ? prev.clinicalTags.filter((id) => id !== tagId)
        : [...prev.clinicalTags, tagId],
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (!form.name.trim()) {
      setError('يرجى إدخال اسم الوجبة أو الصنف الغذائي.');
      return;
    }
    if (form.energy === '' || Number(form.energy) < 0) {
      setError('يرجى إدخال السعرات الحرارية لكل 100 جم.');
      return;
    }
    try {
      await onSubmit(form, editingFood?.docId || null);
    } catch {
      setError('تعذّر الحفظ في قاعدة البيانات. تأكد من الاتصال وحاول مرة أخرى.');
    }
  }

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
        <form className={styles.modalBody} onSubmit={handleSubmit}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0f766e' }}>
              {editingFood ? 'تعديل وجبة / غذاء المركز' : 'إضافة وجبة أو غذاء خاص بالمركز ⭐'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b' }}
            >
              <X size={20} />
            </button>
          </div>

          <p style={{ margin: 0, fontSize: '0.8rem', color: '#475569' }}>
            سيظهر هذا الصنف فوراً في مكتبة التغذية لجميع الأطباء وموظفي الاستقبال بالمركز.
          </p>

          <div className={styles.twoCol}>
            <label className={styles.fieldLabel}>
              اسم الوجبة أو الغذاء (بالعربية) *
              <input
                type="text"
                className={styles.fieldInput}
                placeholder="مثال: طبق صدور دجاج مشوي بالأرز البسمتي"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <label className={styles.fieldLabel}>
              الاسم بالإنجليزية (اختياري)
              <input
                type="text"
                dir="ltr"
                className={styles.fieldInput}
                placeholder="Grilled Chicken Bowl"
                value={form.nameEn}
                onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
              />
            </label>
          </div>

          <div className={styles.threeCol}>
            <label className={styles.fieldLabel}>
              التصنيف
              <select
                className={styles.fieldInput}
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {CREATABLE_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.emoji} {cat.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.fieldLabel}>
              الحصة الافتراضية (جم/مل)
              <input
                type="number"
                min="1"
                className={styles.fieldInput}
                value={form.defaultAmount}
                onChange={(e) => setForm({ ...form, defaultAmount: e.target.value })}
              />
            </label>
            <label className={styles.fieldLabel}>
              وصف الحصة
              <input
                type="text"
                className={styles.fieldInput}
                placeholder="طبق متوسط (250 جم)"
                value={form.servingDesc}
                onChange={(e) => setForm({ ...form, servingDesc: e.target.value })}
              />
            </label>
          </div>

          <label className={styles.fieldLabel}>
            رابط صورة للوجبة (اختياري)
            <input
              type="url"
              dir="ltr"
              className={styles.fieldInput}
              placeholder="https://..."
              value={form.image}
              onChange={(e) => setForm({ ...form, image: e.target.value })}
            />
          </label>

          <div className={styles.detailBox}>
            <h4>القيم الغذائية لكل 100 جم / مل</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '7px' }}>
              <label className={styles.fieldLabel}>
                السعرات *
                <input
                  type="number"
                  step="any"
                  min="0"
                  className={styles.fieldInput}
                  value={form.energy}
                  onChange={(e) => setForm({ ...form, energy: e.target.value })}
                  required
                />
              </label>
              <label className={styles.fieldLabel}>
                بروتين (جم)
                <input
                  type="number"
                  step="any"
                  min="0"
                  className={styles.fieldInput}
                  value={form.protein}
                  onChange={(e) => setForm({ ...form, protein: e.target.value })}
                />
              </label>
              <label className={styles.fieldLabel}>
                كارب (جم)
                <input
                  type="number"
                  step="any"
                  min="0"
                  className={styles.fieldInput}
                  value={form.carbs}
                  onChange={(e) => setForm({ ...form, carbs: e.target.value })}
                />
              </label>
              <label className={styles.fieldLabel}>
                دهون (جم)
                <input
                  type="number"
                  step="any"
                  min="0"
                  className={styles.fieldInput}
                  value={form.fat}
                  onChange={(e) => setForm({ ...form, fat: e.target.value })}
                />
              </label>
              <label className={styles.fieldLabel}>
                ألياف (جم)
                <input
                  type="number"
                  step="any"
                  min="0"
                  className={styles.fieldInput}
                  value={form.fiber}
                  onChange={(e) => setForm({ ...form, fiber: e.target.value })}
                />
              </label>
            </div>
          </div>

          <label className={styles.fieldLabel}>
            المكونات (كل مكون في سطر أو مفصول بفاصلة)
            <textarea
              rows={3}
              className={styles.fieldInput}
              placeholder={'150 جم صدر دجاج مشوي\n100 جم أرز بسمتي\nسلطة خضراء بزيت الزيتون'}
              value={form.ingredientsText}
              onChange={(e) => setForm({ ...form, ingredientsText: e.target.value })}
            />
          </label>

          <div className={styles.twoCol}>
            <label className={styles.fieldLabel}>
              طريقة التحضير والتقديم
              <textarea
                rows={2}
                className={styles.fieldInput}
                placeholder="مثال: يُشوى بدون زيت ويُقدم مع عصرة ليمون..."
                value={form.preparation}
                onChange={(e) => setForm({ ...form, preparation: e.target.value })}
              />
            </label>
            <label className={styles.fieldLabel}>
              الفوائد في العلاج الطبيعي والتأهيل
              <textarea
                rows={2}
                className={styles.fieldInput}
                placeholder="مثال: يدعم استشفاء العضلات ويقلل التهاب المفاصل..."
                value={form.benefits}
                onChange={(e) => setForm({ ...form, benefits: e.target.value })}
              />
            </label>
          </div>

          <div className={styles.twoCol}>
            <label className={styles.fieldLabel}>
              تنبيهات / احتياطات طبية (اختياري)
              <input
                type="text"
                className={styles.fieldInput}
                placeholder="مثال: يُقلل الملح لمرضى الضغط..."
                value={form.precautions}
                onChange={(e) => setForm({ ...form, precautions: e.target.value })}
              />
            </label>
            <label className={styles.fieldLabel}>
              أبرز العناصر (مفصولة بفاصلة)
              <input
                type="text"
                className={styles.fieldInput}
                placeholder="مثال: بروتين عالي، أوميجا-3، كالسيوم"
                value={form.highlightsText}
                onChange={(e) => setForm({ ...form, highlightsText: e.target.value })}
              />
            </label>
          </div>

          <div>
            <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '6px' }}>
              الحالات التأهيلية المناسبة:
            </div>
            <div className={styles.chipRow}>
              {CLINICAL_TAG_OPTIONS.map((tag) => {
                const active = form.clinicalTags.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    className={`${styles.clinicalChip} ${active ? styles.clinicalChipActive : ''}`}
                    style={active ? { background: tag.color } : undefined}
                    onClick={() => toggleTag(tag.id)}
                  >
                    {tag.label}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p role="alert" style={{ margin: 0, color: '#dc2626', fontSize: '0.82rem', fontWeight: 800 }}>
              {error}
            </p>
          )}

          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end', paddingTop: '6px' }}>
            <button type="button" className={styles.secondaryBtn} onClick={onClose}>
              إلغاء
            </button>
            <button type="submit" className={styles.primaryBtn} disabled={saving}>
              {editingFood ? <Save size={16} /> : <Plus size={16} />}
              {saving ? 'جاري الحفظ…' : editingFood ? 'حفظ التعديلات' : 'إضافة لمكتبة المركز'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const PROTOCOL_COLORS = [
  { id: '#0f766e', label: 'أخضر شافي' },
  { id: '#059669', label: 'أخضر التهاب' },
  { id: '#2563eb', label: 'أزرق استشفاء' },
  { id: '#7c3aed', label: 'بنفسجي وزن' },
  { id: '#d97706', label: 'برتقالي عظام' },
  { id: '#dc2626', label: 'أحمر عمليات' },
];

function hydrateInitialMeals(sourceMeals, allFoodsById) {
  const result = { breakfast: [], lunch: [], dinner: [], snack: [] };
  if (!sourceMeals) return result;
  for (const slot of MEAL_SLOTS) {
    const raw = Array.isArray(sourceMeals[slot.id]) ? sourceMeals[slot.id] : [];
    result[slot.id] = raw
      .map((entry) => {
        if (entry?.food) {
          return { food: entry.food, amount: String(entry.amount || entry.food.defaultAmount || 100), note: entry.note || '' };
        }
        const resolved = allFoodsById?.[entry.foodId] || entry.foodSnapshot;
        return resolved
          ? { food: resolved, amount: String(entry.amount || resolved.defaultAmount || 100), note: entry.note || '' }
          : null;
      })
      .filter(Boolean);
  }
  return result;
}

export function SaveProtocolModal({
  editingProtocol = null,
  initialDraft = null,
  allFoodsById = {},
  extraFoods = [],
  saving = false,
  onClose,
  onSubmit,
}) {
  const seed = editingProtocol || initialDraft || {};
  const [title, setTitle] = useState(editingProtocol?.title || '');
  const [subtitle, setSubtitle] = useState(editingProtocol?.subtitle || '');
  const [badge, setBadge] = useState(editingProtocol?.badge || 'بروتوكول المركز ⭐');
  const [color, setColor] = useState(editingProtocol?.color || '#0f766e');
  const [goalId, setGoalId] = useState(seed.goalId || seed.clinicalGoal || 'anti_inflammatory');
  const [targetCalories, setTargetCalories] = useState(String(seed.targetCalories || 1800));
  const [targetProtein, setTargetProtein] = useState(String(seed.targetProtein || 110));
  const [waterTargetLiters, setWaterTargetLiters] = useState(String(seed.waterTargetLiters || 2.5));
  const [supplementsNotes, setSupplementsNotes] = useState(seed.supplementsNotes || '');
  const [generalNotes, setGeneralNotes] = useState(seed.generalNotes || '');
  const [meals, setMeals] = useState(() => hydrateInitialMeals(seed.meals, allFoodsById));
  const [activeSlot, setActiveSlot] = useState('breakfast');
  const [foodSearch, setFoodSearch] = useState('');
  const [error, setError] = useState('');

  const foodSuggestions = useMemo(
    () => searchFoods(foodSearch, { extraFoods }).slice(0, 8),
    [foodSearch, extraFoods]
  );

  const totalItems = useMemo(
    () => MEAL_SLOTS.reduce((sum, s) => sum + (meals[s.id]?.length || 0), 0),
    [meals]
  );

  function addFoodToSlot(food) {
    setMeals((prev) => {
      const current = prev[activeSlot] || [];
      if (current.some((item) => item.food.id === food.id)) return prev;
      return {
        ...prev,
        [activeSlot]: [
          ...current,
          { food, amount: String(food.defaultAmount || 100), note: '' },
        ],
      };
    });
  }

  function updateSlotItem(foodId, patch) {
    setMeals((prev) => ({
      ...prev,
      [activeSlot]: (prev[activeSlot] || []).map((entry) =>
        entry.food.id === foodId ? { ...entry, ...patch } : entry
      ),
    }));
  }

  function removeSlotItem(foodId) {
    setMeals((prev) => ({
      ...prev,
      [activeSlot]: (prev[activeSlot] || []).filter((entry) => entry.food.id !== foodId),
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    if (!title.trim()) {
      setError('يرجى إدخال اسم البروتوكول.');
      return;
    }
    if (totalItems === 0) {
      setError('يرجى إضافة صنف غذائي واحد على الأقل إلى وجبات البروتوكول.');
      return;
    }
    try {
      await onSubmit(
        {
          title: title.trim(),
          subtitle: subtitle.trim(),
          badge: badge.trim() || 'بروتوكول المركز ⭐',
          color,
          goalId,
          targetCalories,
          targetProtein,
          waterTargetLiters,
          supplementsNotes: supplementsNotes.trim(),
          generalNotes: generalNotes.trim(),
          meals,
        },
        editingProtocol?.docId || null
      );
    } catch {
      setError('تعذّر حفظ البروتوكول. حاول مرة أخرى.');
    }
  }

  const currentSlotItems = meals[activeSlot] || [];

  return (
    <div className={styles.modalBackdrop} onClick={onClose}>
      <div className={styles.modalCard} style={{ maxWidth: '780px' }} onClick={(e) => e.stopPropagation()}>
        <form className={styles.modalBody} onSubmit={handleSubmit}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0f766e' }}>
              {editingProtocol
                ? 'تعديل بروتوكول التغذية الخاص بالمركز'
                : 'إنشاء بروتوكول تغذية علاجية خاص بالمركز ⭐'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b' }}
            >
              <X size={20} />
            </button>
          </div>

          <p style={{ margin: 0, fontSize: '0.8rem', color: '#475569' }}>
            سيظهر هذا البروتوكول الجاهز لجميع أطباء واستقبال المركز للتطبيق الفوري بضغطة واحدة.
          </p>

          <div className={styles.twoCol}>
            <label className={styles.fieldLabel}>
              اسم البروتوكول *
              <input
                type="text"
                className={styles.fieldInput}
                placeholder="مثال: بروتوكول المركز لتأهيل ما بعد الرباط الصليبي"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </label>
            <label className={styles.fieldLabel}>
              وصف مختصر
              <input
                type="text"
                className={styles.fieldInput}
                placeholder="مثال: عالي البروتين والكولاجين لتسريع التئام الأربطة"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
              />
            </label>
          </div>

          <div className={styles.threeCol}>
            <label className={styles.fieldLabel}>
              الهدف العلاجي
              <select
                className={styles.fieldInput}
                value={goalId}
                onChange={(e) => setGoalId(e.target.value)}
              >
                {CLINICAL_GOALS.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.fieldLabel}>
              شارة التصنيف
              <input
                type="text"
                className={styles.fieldInput}
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
              />
            </label>
            <label className={styles.fieldLabel}>
              لون الشارة
              <select
                className={styles.fieldInput}
                value={color}
                onChange={(e) => setColor(e.target.value)}
              >
                {PROTOCOL_COLORS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className={styles.threeCol}>
            <label className={styles.fieldLabel}>
              السعرات المستهدفة
              <input
                type="number"
                className={styles.fieldInput}
                value={targetCalories}
                onChange={(e) => setTargetCalories(e.target.value)}
              />
            </label>
            <label className={styles.fieldLabel}>
              البروتين المستهدف (جم)
              <input
                type="number"
                className={styles.fieldInput}
                value={targetProtein}
                onChange={(e) => setTargetProtein(e.target.value)}
              />
            </label>
            <label className={styles.fieldLabel}>
              الماء اليومي (لتر)
              <input
                type="number"
                step="0.1"
                className={styles.fieldInput}
                value={waterTargetLiters}
                onChange={(e) => setWaterTargetLiters(e.target.value)}
              />
            </label>
          </div>

          {/* Visual Meal Builder inside Protocol Modal */}
          <div className={styles.detailBox} style={{ display: 'grid', gap: '10px' }}>
            <h4 style={{ margin: 0 }}>🍽️ وجبات البروتوكول ({totalItems} صنف)</h4>
            <div className={styles.mealTabs} style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
              {MEAL_SLOTS.map((slot) => (
                <button
                  key={slot.id}
                  type="button"
                  className={`${styles.mealTab} ${activeSlot === slot.id ? styles.mealTabActive : ''}`}
                  onClick={() => setActiveSlot(slot.id)}
                >
                  <span>
                    {slot.emoji} {slot.label}
                  </span>
                  <span>({(meals[slot.id] || []).length})</span>
                </button>
              ))}
            </div>

            {/* Search & Quick Add Food to Active Meal */}
            <div style={{ position: 'relative' }}>
              <Search size={15} className={styles.searchIcon} />
              <input
                type="search"
                className={styles.searchInput}
                style={{ paddingTop: '8px', paddingBottom: '8px', fontSize: '0.82rem' }}
                placeholder={`ابحث لإضافة وجبة أو غذاء إلى ${MEAL_SLOTS.find((s) => s.id === activeSlot)?.label}...`}
                value={foodSearch}
                onChange={(e) => setFoodSearch(e.target.value)}
              />
            </div>

            <div className={styles.chipRow}>
              {foodSuggestions.map((f) => {
                const exists = currentSlotItems.some((item) => item.food.id === f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={styles.presetBtn}
                    style={exists ? { opacity: 0.5, cursor: 'default' } : undefined}
                    disabled={exists}
                    onClick={() => addFoodToSlot(f)}
                  >
                    + {f.name}
                  </button>
                );
              })}
            </div>

            {/* Current Meal Items */}
            {currentSlotItems.length === 0 ? (
              <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b' }}>
                اضغط على أي صنف أعلاه لإضافته لهذه الوجبة.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: '6px' }}>
                {currentSlotItems.map(({ food, amount, note }) => (
                  <div
                    key={food.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'minmax(0, 1.2fr) 85px minmax(0, 1fr) auto',
                      gap: '6px',
                      alignItems: 'center',
                      background: '#ffffff',
                      padding: '7px 9px',
                      borderRadius: '10px',
                      border: '1px solid #cbd5e1',
                    }}
                  >
                    <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a' }}>{food.name}</span>
                    <input
                      type="number"
                      min="1"
                      className={styles.fieldInput}
                      style={{ padding: '5px 7px', fontSize: '0.78rem' }}
                      value={amount}
                      onChange={(e) => updateSlotItem(food.id, { amount: e.target.value })}
                      title="الكمية بالجرام أو المل"
                    />
                    <input
                      type="text"
                      className={styles.fieldInput}
                      style={{ padding: '5px 7px', fontSize: '0.78rem' }}
                      placeholder="ملاحظة تحضير..."
                      value={note}
                      onChange={(e) => updateSlotItem(food.id, { note: e.target.value })}
                    />
                    <button
                      type="button"
                      onClick={() => removeSlotItem(food.id)}
                      style={{ border: 'none', background: 'transparent', color: '#ef4444', cursor: 'pointer' }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className={styles.twoCol}>
            <label className={styles.fieldLabel}>
              المكملات والمشروبات الداعمة (اختياري)
              <input
                type="text"
                className={styles.fieldInput}
                placeholder="مثال: أوميجا-3، كولاجين، فيتامين D3"
                value={supplementsNotes}
                onChange={(e) => setSupplementsNotes(e.target.value)}
              />
            </label>
            <label className={styles.fieldLabel}>
              تعليمات وإرشادات البروتوكول
              <textarea
                rows={2}
                className={styles.fieldInput}
                placeholder="أهم التعليمات المصاحبة لهذا البروتوكول..."
                value={generalNotes}
                onChange={(e) => setGeneralNotes(e.target.value)}
              />
            </label>
          </div>

          {error && (
            <p role="alert" style={{ margin: 0, color: '#dc2626', fontSize: '0.82rem', fontWeight: 800 }}>
              {error}
            </p>
          )}
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
            <button type="button" className={styles.secondaryBtn} onClick={onClose}>
              إلغاء
            </button>
            <button type="submit" className={styles.primaryBtn} disabled={saving}>
              {editingProtocol ? <Save size={16} /> : <BookmarkPlus size={16} />}
              {saving ? 'جاري الحفظ…' : editingProtocol ? 'حفظ التعديلات' : 'حفظ البروتوكول للمركز'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
