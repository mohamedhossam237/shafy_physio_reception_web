const nutrientKeys = {
  energy: 'energy-kcal_100g',
  protein: 'proteins_100g',
  carbs: 'carbohydrates_100g',
  fat: 'fat_100g',
};

export function isFoodBarcode(value) {
  return typeof value === 'string' && /^(?:\d{8}|\d{12,14})$/.test(value);
}

export async function lookupFoodProduct(barcode) {
  if (!isFoodBarcode(barcode)) return { status: 400, body: { error: 'barcode' } };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const url = `https://world.openfoodfacts.org/api/v3/product/${barcode}?fields=product_name_ar,product_name,product_name_en,nutriments`;
    const response = await fetch(url, {
      headers: { 'User-Agent': 'ShafyNutrition/1.0 (https://reception.physio.shafy.dev)' },
      signal: controller.signal,
    });
    if (response.status === 404) return { status: 404, body: { error: 'missing' } };
    if (!response.ok) return { status: 503, body: { error: 'unavailable' } };

    const { product } = await response.json();
    const name = [product?.product_name_ar, product?.product_name, product?.product_name_en]
      .find(value => typeof value === 'string' && value.trim());
    if (!name) return { status: 404, body: { error: 'missing' } };

    const values = Object.fromEntries(Object.entries(nutrientKeys).map(([id, key]) => {
      const value = product.nutriments?.[key];
      return [id, typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null];
    }));
    return {
      status: 200,
      body: {
        id: `off-${barcode}`, name: name.trim().slice(0, 200), values, packaged: true,
        source: 'Open Food Facts', sourceUrl: `https://world.openfoodfacts.org/product/${barcode}`,
      },
    };
  } catch {
    return { status: 503, body: { error: 'unavailable' } };
  } finally {
    clearTimeout(timeout);
  }
}
