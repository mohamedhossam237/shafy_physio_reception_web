import { useState } from 'react';
import { meals, mealTotals, nutrients, searchFoods } from '@/lib/nutritionCatalog';
import styles from './NutritionLibrary.module.css';

const number = new Intl.NumberFormat('ar', { maximumFractionDigits: 1 });
const digits = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';

function normalizeDigits(value) {
  return value.replace(/[٠-٩۰-۹]/g, digit => String(digits.indexOf(digit) % 10));
}

function NutritionValues({ values }) {
  return (
    <dl className={styles.values}>
      {nutrients.map(({ id, label, unit }) => (
        <div key={id}>
          <dt>{label}</dt>
          <dd>{values[id] == null ? 'غير متوفر' : `${number.format(values[id])} ${unit}`}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function NutritionLibrary() {
  const [query, setQuery] = useState('');
  const [barcode, setBarcode] = useState('');
  const [product, setProduct] = useState(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [meal, setMeal] = useState(meals[0]);
  const [draft, setDraft] = useState({});
  const matches = searchFoods(query);
  const entries = draft[meal] || [];
  const totals = mealTotals(entries);

  async function findProduct(event) {
    event.preventDefault();
    if (searching) return;
    const code = normalizeDigits(barcode.trim());
    setProduct(null);
    setError('');
    if (!/^(?:\d{8}|\d{12,14})$/.test(code)) {
      setError('أدخل رقم الباركود كما هو على العبوة.');
      return;
    }
    setSearching(true);
    try {
      const response = await fetch(`/api/nutrition/product?barcode=${code}`);
      if (response.status === 404) setError('المنتج غير موجود في Open Food Facts.');
      else if (!response.ok) throw new Error('Product lookup failed');
      else setProduct(await response.json());
    } catch {
      setError('مصدر المنتجات غير متاح مؤقتًا. يمكنك متابعة استخدام الأغذية الأساسية.');
    } finally {
      setSearching(false);
    }
  }

  function add(food) {
    setDraft(current => {
      const items = current[meal] || [];
      if (items.some(entry => entry.food.id === food.id)) return current;
      return { ...current, [meal]: [...items, { food, amount: '100' }] };
    });
  }

  function update(foodId, amount) {
    setDraft(current => ({
      ...current,
      [meal]: amount == null
        ? current[meal].filter(({ food }) => food.id !== foodId)
        : current[meal].map(entry => entry.food.id === foodId ? { ...entry, amount } : entry),
    }));
  }

  function foodCard(food) {
    return (
      <article key={food.id} className={styles.food}>
        <h3>{food.name}</h3>
        <small>{food.packaged ? 'القيم لكل ١٠٠ جم أو مل حسب بطاقة المنتج' : 'القيم لكل ١٠٠ جم'}</small>
        <NutritionValues values={food.values} />
        <div className={styles.actions}>
          <button type="button" onClick={() => add(food)} disabled={entries.some(entry => entry.food.id === food.id)}>
            {entries.some(entry => entry.food.id === food.id) ? 'مضاف للوجبة' : 'أضف للوجبة'}
          </button>
          <a href={food.sourceUrl} target="_blank" rel="noreferrer">{food.source}</a>
        </div>
      </article>
    );
  }

  return (
    <div className={styles.page} dir="rtl">
      <header>
        <h1>التغذية وإدارة الوزن</h1>
        <p>ابحث عن الأغذية، واختَر الوجبة والحصص لحساب قيمها الغذائية.</p>
      </header>
      <div className={styles.columns}>
        <section className={styles.panel} aria-labelledby="food-library-title">
          <h2 id="food-library-title">مكتبة الأغذية</h2>
          <label className={styles.field}>بحث في الأغذية الأساسية<input type="search" placeholder="مثل أرز أو شوفان" value={query} onChange={event => setQuery(event.target.value)} /></label>
          <form className={styles.barcode} onSubmit={findProduct}>
            <label className={styles.field}>باركود منتج معبأ<input dir="ltr" inputMode="numeric" maxLength={14} value={barcode} onChange={event => { setBarcode(event.target.value); setProduct(null); setError(''); }} disabled={searching} /></label>
            <button type="submit" disabled={searching}>{searching ? 'جاري البحث…' : 'بحث بالباركود'}</button>
          </form>
          {error && <p role="alert" className={styles.error}>{error}</p>}
          {product && foodCard(product)}
          <div className={styles.foods}>{matches.map(foodCard)}</div>
          {!matches.length && <p>مفيش أغذية أساسية مطابقة للبحث.</p>}
        </section>
        <section className={styles.panel} aria-labelledby="meal-draft-title">
          <h2 id="meal-draft-title">مسودة الوجبات</h2>
          <label className={styles.field}>الوجبة الحالية<select value={meal} onChange={event => setMeal(event.target.value)}>{meals.map(item => <option key={item}>{item}</option>)}</select></label>
          {entries.length === 0 ? <p>اختَر أغذية من المكتبة لإضافتها للوجبة الحالية.</p> : (
            <>
              {entries.map(({ food, amount }) => (
                <div key={food.id} className={styles.portion}>
                  <label className={styles.field}>
                    {food.name} ({food.packaged ? 'وحدة بطاقة المنتج' : 'جم'})
                    <input type="number" min="0.1" step="any" value={amount} onChange={event => update(food.id, event.target.value)} />
                  </label>
                  <button type="button" onClick={() => update(food.id, null)} aria-label={`حذف ${food.name}`}>حذف</button>
                </div>
              ))}
              <h3>إجمالي {meal}</h3>
              <NutritionValues values={totals} />
            </>
          )}
          <small>المسودة مؤقتة في الصفحة. استخدم الكميات التي يحددها الأخصائي.</small>
        </section>
      </div>
    </div>
  );
}
