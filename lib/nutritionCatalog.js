export const nutrients = [
  { id: 'energy', label: 'الطاقة', unit: 'سعرة' },
  { id: 'protein', label: 'البروتين', unit: 'جم' },
  { id: 'carbs', label: 'الكربوهيدرات', unit: 'جم' },
  { id: 'fat', label: 'الدهون', unit: 'جم' },
];

export const meals = ['الإفطار', 'الغداء', 'العشاء', 'وجبة خفيفة'];

// USDA FoodData Central, SR Legacy. Values per 100 grams of the specified preparation.
const staples = [
  [168878, 'أرز أبيض مطبوخ', 'cooked white rice', 130, 2.69, 28.2, 0.28],
  [171477, 'صدر دجاج مشوي بدون جلد', 'roasted chicken breast', 165, 31, 0, 3.57],
  [173424, 'بيض مسلوق', 'hard-boiled egg', 155, 12.6, 1.12, 10.6],
  [173904, 'شوفان جاف', 'dry oats', 379, 13.2, 67.7, 6.52],
  [172421, 'عدس مسلوق بدون ملح', 'boiled lentils', 116, 9.02, 20.1, 0.38],
  [171284, 'زبادي سادة كامل الدسم', 'plain whole milk yogurt', 61, 3.47, 4.66, 3.25],
  [170440, 'بطاطس مسلوقة بدون قشر أو ملح', 'boiled potatoes', 86, 1.71, 20, 0.1],
  [171689, 'تفاح نيئ بدون قشر', 'raw apple without skin', 48, 0.27, 12.8, 0.13],
  [173944, 'موز نيئ', 'raw banana', 89, 1.09, 22.8, 0.33],
];

export const foods = staples.map(([id, name, search, energy, protein, carbs, fat]) => ({
  id: `fdc-${id}`, name, search, source: 'USDA FoodData Central',
  sourceUrl: `https://fdc.nal.usda.gov/food-details/${id}/nutrients`,
  values: { energy, protein, carbs, fat },
}));

function normalize(value) {
  return value.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
}

export function searchFoods(query) {
  const terms = normalize(query).trim().split(/\s+/);
  return foods.filter(({ name, search }) => {
    const label = normalize(`${name} ${search}`);
    return terms.every(term => label.includes(term));
  });
}

export function portionValues(food, quantity) {
  return Object.fromEntries(nutrients.map(({ id }) => [
    id, food.values[id] == null || !Number.isFinite(quantity) || quantity <= 0
      ? null : food.values[id] * quantity / 100,
  ]));
}

export function mealTotals(entries) {
  const portions = entries.map(({ food, amount }) => portionValues(food, Number(amount)));
  return Object.fromEntries(nutrients.map(({ id }) => [
    id, portions.every(values => values[id] != null) ? portions.reduce((sum, values) => sum + values[id], 0) : null,
  ]));
}
