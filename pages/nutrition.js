import Layout from '@/components/layout/ReceptionLayout';
import NutritionLibrary from '@/components/nutrition/NutritionLibrary';
import { useAuth } from '@/context/AuthContext';
import { useNutritionAccess } from '@/lib/centerNutrition';

const statusMessages = {
  loading: 'جاري التحقق من خدمات المركز…',
  unavailable: 'تعذّر التحقق من تفعيل الخدمة. تأكد من الاتصال وحاول مرة أخرى.',
  disabled: 'خدمة التغذية وإدارة الوزن غير مفعّلة لهذا المركز.',
};

export default function NutritionPage() {
  const { centerId } = useAuth();
  const access = useNutritionAccess();
  return (
    <Layout title="التغذية وإدارة الوزن">
      {access === 'enabled' ? <NutritionLibrary key={centerId} /> : <p role="status" dir="rtl">{statusMessages[access]}</p>}
    </Layout>
  );
}
