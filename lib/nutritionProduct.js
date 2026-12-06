const nutrientKeys = {
  energy: 'energy-kcal_100g',
  protein: 'proteins_100g',
  carbs: 'carbohydrates_100g',
  fat: 'fat_100g',
  fiber: 'fiber_100g',
};

export function isFoodBarcode(value) {
  return typeof value === 'string' && /^(?:\d{8}|\d{12,14})$/.test(value);
}

export async function lookupFoodProduct(barcode) {
  if (!isFoodBarcode(barcode)) return { status: 400, body: { error: 'barcode' } };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const fields = 'product_name_ar,product_name,product_name_en,brands,nutriments,image_front_url,image_front_small_url,ingredients_text_ar,ingredients_text,serving_size,nutriscore_grade';
    const url = `https://world.openfoodfacts.org/api/v3/product/${barcode}?fields=${fields}`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ShafyNutrition/1.0 (https://reception.physio.shafy.dev)' },
      signal: controller.signal,
    });
    if (response.status === 404) return { status: 404, body: { error: 'missing' } };
    if (!response.ok) return { status: 503, body: { error: 'unavailable' } };

    const { product } = await response.json();
    const name = [product?.product_name_ar, product?.product_name, product?.product_name_en]
      .find((value) => typeof value === 'string' && value.trim());
    if (!name) return { status: 404, body: { error: 'missing' } };

    const values = Object.fromEntries(
      Object.entries(nutrientKeys).map(([id, key]) => {
        const value = product.nutriments?.[key];
        return [id, typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null];
      })
    );

    const rawIngredients = [product?.ingredients_text_ar, product?.ingredients_text]
      .find((value) => typeof value === 'string' && value.trim());
    const ingredients = rawIngredients
      ? rawIngredients.split(/[,،;]+/).map((item) => item.trim()).filter(Boolean).slice(0, 12)
      : [];

    const image = product?.image_front_url || product?.image_front_small_url || '';
    const brand = typeof product?.brands === 'string' ? product.brands.trim() : '';
    const servingDesc = typeof product?.serving_size === 'string' && product.serving_size.trim()
      ? `حصة العبوة (${product.serving_size.trim()})`
      : 'لكل 100 جم / مل';
    const nutriscore = typeof product?.nutriscore_grade === 'string'
      ? product.nutriscore_grade.toUpperCase()
      : '';

    return {
      status: 200,
      body: {
        id: `off-${barcode}`,
        name: name.trim().slice(0, 200),
        nameEn: brand || 'Packaged Product',
        category: 'packaged',
        image,
        values,
        defaultAmount: 100,
        servingDesc,
        ingredients,
        microHighlights: [
          brand ? `العلامة: ${brand}` : null,
          nutriscore ? `Nutri-Score: ${nutriscore}` : null,
          'منتج معبأ (باركود)',
        ].filter(Boolean),
        preparation: 'راجع بطاقة المكونات والحصة الموضحة على العبوة قبل الإضافة لبرنامج المريض.',
        benefits: 'بيانات غذائية مستخرجة مباشرة من قاعدة Open Food Facts.',
        precautions: 'تحقق من السكريات المضافة والصوديوم في قائمة المكونات.',
        clinicalTags: [],
        packaged: true,
        source: 'Open Food Facts',
        sourceUrl: `https://world.openfoodfacts.org/product/${barcode}`,
      },
    };
  } catch {
    return { status: 503, body: { error: 'unavailable' } };
  } finally {
    clearTimeout(timeout);
  }
}
