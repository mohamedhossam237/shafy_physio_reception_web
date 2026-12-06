import { useState } from 'react';
import { Keyboard, Linking, StyleSheet, View } from 'react-native';
import { meals, mealTotals, nutrients, searchFoods } from '../../lib/nutritionCatalog';
import { lookupFoodProduct } from '../../lib/nutritionProduct';
import { notify } from '../../lib/receptionPlatform';
import { Action, Card, Choose, Copy, Feedback, Field, Page, Row, SectionTitle } from './ui';

const number = new Intl.NumberFormat('ar', { maximumFractionDigits: 1 });

function NutritionValues({ values }) {
  return (
    <Row style={styles.values}>
      {nutrients.map(({ id, label, unit }) => (
        <View key={id} style={styles.metric}>
          <Copy kind="muted">{label}</Copy>
          <Copy kind="label">{values[id] == null ? 'غير متوفر' : `${number.format(values[id])} ${unit}`}</Copy>
        </View>
      ))}
    </Row>
  );
}

function FoodCard({ food, added, onAdd }) {
  return (
    <Card>
      <Copy kind="heading">{food.name}</Copy>
      <Copy kind="muted">{food.packaged ? 'القيم لكل ١٠٠ جم أو مل حسب بطاقة المنتج' : 'القيم لكل ١٠٠ جم'}</Copy>
      <NutritionValues values={food.values} />
      <Row>
        <Action compact disabled={added} icon="add-outline" onPress={() => onAdd(food)}>
          {added ? 'مضاف للوجبة' : 'أضف للوجبة'}
        </Action>
        <Action compact tone="ghost" icon="open-outline" onPress={() => {
          Linking.openURL(food.sourceUrl).catch(() => notify('تعذّر فتح مصدر البيانات.'));
        }}>{food.source}</Action>
      </Row>
    </Card>
  );
}

export function Nutrition() {
  const [meal, setMeal] = useState(meals[0]);
  const [draft, setDraft] = useState({});
  const [query, setQuery] = useState('');
  const [barcode, setBarcode] = useState('');
  const [product, setProduct] = useState(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const entries = draft[meal] || [];
  const matches = searchFoods(query);

  async function findProduct() {
    if (searching) return;
    Keyboard.dismiss();
    setSearching(true);
    setError('');
    setProduct(null);
    const { status, body } = await lookupFoodProduct(barcode.trim());
    if (status === 200) setProduct(body);
    else if (status === 400) setError('أدخل رقم الباركود كما هو على العبوة.');
    else if (status === 404) setError('المنتج غير موجود في Open Food Facts.');
    else setError('مصدر المنتجات غير متاح مؤقتًا. يمكنك متابعة استخدام الأغذية الأساسية.');
    setSearching(false);
  }

  function addFood(food) {
    setDraft(current => {
      const items = current[meal] || [];
      if (items.some(entry => entry.food.id === food.id)) return current;
      return { ...current, [meal]: [...items, { food, amount: '100' }] };
    });
  }

  function updatePortion(foodId, amount) {
    setDraft(current => ({
      ...current,
      [meal]: amount == null
        ? current[meal].filter(({ food }) => food.id !== foodId)
        : current[meal].map(entry => entry.food.id === foodId ? { ...entry, amount } : entry),
    }));
  }

  return (
    <Page>
      <SectionTitle>مسودة الوجبات</SectionTitle>
      <Card>
        <Choose label="الوجبة الحالية" options={meals} value={meal} onChange={setMeal} />
        {entries.length === 0 && <Copy kind="muted">اختَر أغذية من المكتبة لإضافتها للوجبة الحالية.</Copy>}
        {entries.map(({ food, amount }) => (
          <View key={food.id} style={styles.portion}>
            <Field label={`${food.name} (${food.packaged ? 'وحدة بطاقة المنتج' : 'جم'})`}
              value={amount} onChange={value => updatePortion(food.id, value)} keyboardType="decimal-pad" ltr />
            <Action compact tone="danger" icon="trash-outline" onPress={() => updatePortion(food.id, null)}>حذف الحصة</Action>
          </View>
        ))}
        {entries.length > 0 && <>
          <Copy kind="label">إجمالي {meal}</Copy>
          <NutritionValues values={mealTotals(entries)} />
        </>}
        <Copy kind="muted">المسودة مؤقتة في الصفحة. استخدم الكميات التي يحددها الأخصائي.</Copy>
      </Card>
      <SectionTitle>مكتبة الأغذية</SectionTitle>
      <Card>
        <Field label="بحث في الأغذية الأساسية" placeholder="مثل أرز أو شوفان" icon="search-outline"
          value={query} onChange={setQuery} />
        <Field label="باركود منتج معبأ" placeholder="الرقم على العبوة" value={barcode}
          onChange={value => { setBarcode(value); setProduct(null); setError(''); }}
          keyboardType="number-pad" maxLength={14} editable={!searching} onSubmitEditing={findProduct} ltr />
        <Action icon="barcode-outline" onPress={findProduct} busy={searching}>بحث بالباركود</Action>
        <Feedback message={error} error />
      </Card>
      {[...(product ? [product] : []), ...matches].map(food => (
        <FoodCard key={food.id} food={food} added={entries.some(entry => entry.food.id === food.id)} onAdd={addFood} />
      ))}
      {!matches.length && <Copy kind="muted">مفيش أغذية أساسية مطابقة للبحث.</Copy>}
    </Page>
  );
}

const styles = StyleSheet.create({
  values: { gap: 8 },
  metric: { width: '45%' },
  portion: { gap: 6 },
});
