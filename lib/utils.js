export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return `${num.toLocaleString('ar-EG')} ج.م`;
}

export function getTodayString() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function format12h(time24) {
  if (!time24) return '—';
  const raw = String(time24).trim();
  if (raw.includes('ص') || raw.includes('م') || raw.includes('AM') || raw.includes('PM')) return raw;
  const parts = raw.split(':');
  if (parts.length < 2) return raw;
  let h = parseInt(parts[0], 10);
  const m = parts[1];
  if (isNaN(h)) return raw;
  const period = h >= 12 ? 'م' : 'ص';
  h = h % 12 || 12;
  return `${h}:${m} ${period}`;
}

export const STATUS_INFO = {
  pending: { label: 'قيد الانتظار', bg: '#fef3c7', text: '#b45309', border: '#fde68a', badgeClass: 'badge-amber' },
  confirmed: { label: 'حجز مؤكد', bg: '#dbeafe', text: '#1d4ed8', border: '#bfdbfe', badgeClass: 'badge-blue' },
  arrived: { label: 'حضر بالاستقبال', bg: '#e0e7ff', text: '#4338ca', border: '#c7d2fe', badgeClass: 'badge-indigo' },
  in_progress: { label: 'في الجلسة الآن', bg: '#ccfbf1', text: '#0f766e', border: '#99f6e4', badgeClass: 'badge-teal' },
  completed: { label: 'جلسة مكتملة', bg: '#dcfce7', text: '#15803d', border: '#86efac', badgeClass: 'badge-emerald' },
  cancelled: { label: 'ملغي', bg: '#ffe4e6', text: '#be123c', border: '#fecdd3', badgeClass: 'badge-rose' },
};

export function getStatusInfo(status) {
  const key = String(status || 'pending').toLowerCase();
  return STATUS_INFO[key] || STATUS_INFO.pending;
}

export const BOOKING_TYPES = [
  { id: 'session', label: 'جلسة علاج طبيعي وتأهيل', defaultPrice: 350, color: '#0d9488', bg: '#f0fdfa' },
  { id: 'assessment', label: 'كشف وتقييم حركي أولي', defaultPrice: 400, color: '#2563eb', bg: '#eff6ff' },
  { id: 'package_session', label: 'جلسة ضمن باقة تأهيل', defaultPrice: 0, color: '#4f46e5', bg: '#eef2ff' },
  { id: 'followup', label: 'إعادة تقييم ومتابعة', defaultPrice: 200, color: '#d97706', bg: '#fffbeb' },
  { id: 'medical_rep', label: 'زيارة مندوب طبي', defaultPrice: 0, color: '#7c3aed', bg: '#f5f3ff' },
];

export const FAMILY_RELATIONS = [
  { id: 'himself', label: 'المريض نفسه (صاحب الرقم)' },
  { id: 'son', label: 'ابن / ابنة' },
  { id: 'parent', label: 'الأب / الأم' },
  { id: 'spouse', label: 'الزوج / الزوجة' },
  { id: 'sibling', label: 'أخ / أخت' },
  { id: 'relative', label: 'قريب / مرافق' },
];

export const CENTER_ROOMS = [
  { id: 'room_1', name: 'عيادة التقييم والكشف (1)', type: 'كشف وتقييم', capacity: 1, status: 'available' },
  { id: 'room_2', name: 'وحدة العلاج الكهربائي والليزر (2)', type: 'علاج كهربائي', capacity: 2, status: 'available' },
  { id: 'room_3', name: 'وحدة التأهيل الحركي والرياضي (3)', type: 'تأهيل رياضي', capacity: 3, status: 'available' },
  { id: 'room_4', name: 'عيادة تأهيل العمود الفقري (4)', type: 'شد فقرات وعلاج يدوي', capacity: 1, status: 'available' },
];

export const DEFAULT_PACKAGES = [
  {
    id: 'pkg_spine_12',
    name: 'باقة تأهيل العمود الفقري والغضروف (12 جلسة)',
    sessionsCount: 12,
    price: 3600,
    singleSessionPrice: 350,
    category: 'تأهيل العمود الفقري',
    description: 'شاملة جلسات الشد الفقري، العلاج اليدوي، والموجات فوق الصوتية',
    status: 'active',
  },
  {
    id: 'pkg_knee_8',
    name: 'باقة تأهيل الركبة والرباط الصليبي (8 جلسات)',
    sessionsCount: 8,
    price: 2600,
    singleSessionPrice: 350,
    category: 'تأهيل المفاصل وإصابات الملاعب',
    description: 'تقوية عضلات الفخذ، استعادة المدى الحركي، وجلسات الليزر البارد',
    status: 'active',
  },
  {
    id: 'pkg_shoulder_6',
    name: 'باقة تأهيل الكتف المتجمد والأوتار (6 جلسات)',
    sessionsCount: 6,
    price: 1950,
    singleSessionPrice: 350,
    category: 'تأهيل الكتف والأطراف العلوية',
    description: 'جلسات تحريك مفصلي، موجات تصادمية، وتمارين الإطالة العلاجية',
    status: 'active',
  },
];

export const DEFAULT_DEVICES = [
  {
    id: 'dev_us_1',
    name: 'جهاز الموجات فوق الصوتية العلاجية (Ultrasound)',
    code: 'US-101',
    category: 'علاج بالموجات فوق الصوتية (Ultrasound)',
    brand: 'Chattanooga Intelect',
    assignedRoom: 'وحدة العلاج الكهربائي والليزر (2)',
    status: 'available',
    defaultParameters: '1 MHz • 1.5 W/cm² • 7 mins',
    sessionFeeAddon: 0,
    usageCount: 42,
    totalMinutesUsed: 630,
  },
  {
    id: 'dev_tens_1',
    name: 'وحدة التنبيه الكهربائي المزدوجة (TENS / EMS)',
    code: 'EL-204',
    category: 'علاج كهربائي (Electrotherapy)',
    brand: 'BTL-4000 Smart',
    assignedRoom: 'وحدة العلاج الكهربائي والليزر (2)',
    status: 'available',
    defaultParameters: '100 Hz • 15 mins • Biphasic',
    sessionFeeAddon: 0,
    usageCount: 68,
    totalMinutesUsed: 1020,
  },
  {
    id: 'dev_shockwave_1',
    name: 'جهاز الموجات التصادمية (Radial Shockwave)',
    code: 'SW-301',
    category: 'موجات تصادمية (Shockwave)',
    brand: 'Storz Medical Masterpuls',
    assignedRoom: 'وحدة التأهيل الحركي والرياضي (3)',
    status: 'available',
    defaultParameters: '2000 Shocks • 2.5 Bar • 10 Hz',
    sessionFeeAddon: 150,
    usageCount: 19,
    totalMinutesUsed: 285,
  },
];

export const DEFAULT_TIME_SLOTS = [
  '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
  '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
  '18:00', '18:30', '19:00', '19:30', '20:00', '20:30',
  '21:00', '21:30',
];
