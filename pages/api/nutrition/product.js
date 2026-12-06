import { lookupFoodProduct } from '../../../lib/nutritionProduct';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'method' });
  }

  const { status, body } = await lookupFoodProduct(req.query.barcode);
  if (status === 200) {
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  }
  return res.status(status).json(body);
}
