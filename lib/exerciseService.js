// ExerciseDB & Home Exercise Program (HEP) Service
// Powered by Open Exercise DB (https://github.com/Cawlumm/open-exercise-db)
// CC0 1.0 Public Domain & Open API for Physical Therapy & Rehabilitation

export const OEDB_API_BASE = 'https://oedb-api-o4dqddih5q-uk.a.run.app';
export const OEDB_USER_AGENT = 'ShafyPhysio/1.0 (info@shafy.app)';

// -------------------------------------------------------------
// Muscle Group Definitions & Arabic Physical Therapy Mapping
// -------------------------------------------------------------
export const MUSCLE_GROUPS = [
  { id: 'all', label: 'جميع التمارين والمناطق', labelEn: 'All Muscles', icon: 'Sparkles' },
  { id: 'neck', label: 'عضلات وفقرات الرقبة', labelEn: 'Neck / Cervical', icon: 'Activity' },
  { id: 'lower-back', label: 'أسفل الظهر والفقرات القطنية', labelEn: 'Lower Back / Lumbar', icon: 'Activity' },
  { id: 'middle-back', label: 'منتصف الظهر والعمود الفقري', labelEn: 'Middle Back / Thoracic', icon: 'Activity' },
  { id: 'shoulders', label: 'الكتف ومفصل لوح الكتف', labelEn: 'Shoulders / Rotator Cuff', icon: 'Activity' },
  { id: 'quadriceps', label: 'الركبة وعضلات الفخذ الأمامية', labelEn: 'Quadriceps / Knee', icon: 'Activity' },
  { id: 'hamstrings', label: 'عضلات الفخذ الخلفية', labelEn: 'Hamstrings', icon: 'Activity' },
  { id: 'glutes', label: 'عضلات الحوض والمقعدة', labelEn: 'Glutes & Pelvis', icon: 'Activity' },
  { id: 'calves', label: 'السمانة والكاحل والقدم', labelEn: 'Calves & Ankle', icon: 'Activity' },
  { id: 'abdominals', label: 'عضلات البطن والجذع (Core)', labelEn: 'Core & Abdominals', icon: 'Activity' },
  { id: 'chest', label: 'عضلات الصدر والقفص الصدري', labelEn: 'Chest / Pectorals', icon: 'Activity' },
  { id: 'lats', label: 'عضلات المجنص وأعلى الظهر', labelEn: 'Lats / Upper Back', icon: 'Activity' },
  { id: 'traps', label: 'عضلات الترابيز وأعلى الكتف', labelEn: 'Trapezius', icon: 'Activity' },
];

export const EQUIPMENT_OPTIONS = [
  { id: 'all', label: 'جميع الأدوات والمعدات' },
  { id: 'body-only', label: 'وزن الجسم (بدون أدوات)' },
  { id: 'none', label: 'بدون أدوات (Free Body)' },
  { id: 'bands', label: 'أحزمة مطاطية ومقاومة (Resistance Bands)' },
  { id: 'foam-roll', label: 'فوم رولر / تليين حركي (Foam Roller)' },
  { id: 'dumbbell', label: 'دمبلز وأوزان خفيفة (Light Dumbbells)' },
  { id: 'exercise-ball', label: 'كرة التأهيل الكبيرة (Swiss / Gym Ball)' },
  { id: 'cable', label: 'كابلات وأجهزة مقاومة (Cables)' },
  { id: 'other', label: 'أدوات تأهيل أخرى (Other Equipment)' },
];

export const CATEGORIES = [
  { id: 'all', label: 'جميع الأنواع' },
  { id: 'stretching', label: 'تمارين إطالة ومرونة (Stretching)' },
  { id: 'strength', label: 'تمارين تقوية وثبات (Strength)' },
  { id: 'rehabilitation', label: 'تمارين تأهيل وتوازن (Rehab & Balance)' },
];

// Helper maps
const MUSCLE_TRANSLATIONS = {
  neck: 'عضلات وفقرات الرقبة',
  'lower-back': 'أسفل الظهر والفقرات القطنية',
  'middle-back': 'منتصف الظهر والعمود الفقري',
  shoulders: 'الكتف ومفصل لوح الكتف',
  quadriceps: 'الركبة وعضلات الفخذ الأمامية',
  hamstrings: 'عضلات الفخذ الخلفية',
  glutes: 'عضلات الحوض والمقعدة',
  calves: 'عضلة السمانة والكاحل',
  abdominals: 'عضلات البطن والجذع (Core)',
  chest: 'عضلات الصدر',
  lats: 'عضلات المجنص والظهر',
  traps: 'عضلات الترابيز والكتف العلوي',
  biceps: 'عضلات البايسبس والذراع الأمامي',
  triceps: 'عضلات الترايسبس وخلف الذراع',
  forearms: 'عضلات الساعد والرسغ',
};

const EQUIPMENT_TRANSLATIONS = {
  'body-only': 'وزن الجسم (بدون أدوات)',
  none: 'وزن الجسم (بدون أدوات)',
  bands: 'أحزمة مقاومة مطاطية',
  'foam-roll': 'فوم رولر للتليين العضلي',
  dumbbell: 'دمبلز / أوزان خفيفة',
  'exercise-ball': 'كرة التأهيل السويسرية',
  cable: 'كابلات مقاومة',
  other: 'أدوات مساعدة',
};

export function translateMuscle(muscleKey) {
  if (!muscleKey) return 'عضلات عامة';
  return MUSCLE_TRANSLATIONS[muscleKey.toLowerCase()] || muscleKey;
}

export function translateEquipment(equipmentKey) {
  if (!equipmentKey) return 'وزن الجسم';
  return EQUIPMENT_TRANSLATIONS[equipmentKey.toLowerCase()] || equipmentKey;
}

// -------------------------------------------------------------
// Curated Physiotherapy Seed Dataset (Instant Load & Offline)
// Covers the most critical rehabilitation conditions:
// Lumbar spine, Cervical spine, Knee osteoarthritis, ACL, Shoulder impingement, etc.
// -------------------------------------------------------------
export const CURATED_PHYSIO_EXERCISES = [
  {
    id: 'curated_cat_camel',
    slug: 'cat-camel-stretch',
    name: 'Cat-Camel Stretch',
    name_ar: 'تمرين القطة والجمل لتليين الفقرات',
    muscle_group: 'lower-back',
    secondary_muscles: ['middle-back', 'abdominals'],
    equipment: 'body-only',
    category: 'stretching',
    level: 'beginner',
    defaultReps: '10 تكرارات',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات 5 ثوانٍ لكل وضعية',
    defaultFrequency: 'مرتين يومياً (صباحاً ومساءً)',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/fc3ef203-11f7-49c5-abbf-8604058504b6',
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/5cb9bb3e-4716-4ef6-b0ea-7b9f32531e96',
    ],
    instructions: [
      'ابدأ بوضعية الارتكاز على اليدين والركبتين بحيث تكون اليدين أسفل الكتفين والركبتين أسفل الحوض.',
      'قم بتقويس الظهر بلطف للأعلى مع إنزال الرأس لأسفل والتنفس ببطء (وضعية القطة).',
      'ثم اخفض البطن بلطف نحو الأرض مع رفع الصدر والرأس للأعلى (وضعية الجمل).',
      'كرر الحركة بسلاسة دون اندفاع أو شعور بألم حاد.',
    ],
    notes: 'ممتاز لتقليل تيبس الفقرات القطنية والصدرية وتحسين مرونة العمود الفقري.',
  },
  {
    id: 'curated_bridge',
    slug: 'pelvic-glute-bridge',
    name: 'Glute Bridge',
    name_ar: 'تمرين الجسر لتقوية الحوض وأسفل الظهر',
    muscle_group: 'glutes',
    secondary_muscles: ['lower-back', 'hamstrings'],
    equipment: 'body-only',
    category: 'strength',
    level: 'beginner',
    defaultReps: '12 تكراراً',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات ثانيتين في القمة',
    defaultFrequency: 'مرة إلى مرتين يومياً',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/347372d9-e7eb-49b0-a6ba-5fc5da7a3610',
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/f94c28c4-6040-4650-ad06-89b4b15cb08e',
    ],
    instructions: [
      'استلقِ على ظهرك مع ثني الركبتين وتثبيت باطن القدمين مستويين على الأرض بعرض الحوض.',
      'شد عضلات البطن والمقعدة، ثم ارفع الحوض للأعلى حتى يشكل جسمك خطاً مستقيماً من الركبتين حتى الكتفين.',
      'اثبت في الأعلى لمدة ثانيتين مع الضغط الخفيف على عضلات المقعدة.',
      'انزل ببطء وتحكم إلى نقطة البداية دون لمس الأرض بقوة.',
    ],
    notes: 'أساسي لمرضى الانزلاق الغضروفي القطني وضعف عضلات الحوض ومفصل الفخذ.',
  },
  {
    id: 'curated_neck_side_stretch',
    slug: 'side-neck-stretch',
    name: 'Side Neck Stretch',
    name_ar: 'إطالة عضلات الرقبة والترابيز الجانبية',
    muscle_group: 'neck',
    secondary_muscles: ['traps'],
    equipment: 'body-only',
    category: 'stretching',
    level: 'beginner',
    defaultReps: '3 تكرارات لكل جانب',
    defaultSets: 'مجموعتان',
    defaultHoldTime: 'ثبات 20 ثانية لكل جهة',
    defaultFrequency: 'مرتين إلى 3 مرات يومياً',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/e7c67589-8b0f-4d35-90db-50081d7f4b5b',
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/56b2b953-5da2-4a97-8693-507376ed6fc2',
    ],
    instructions: [
      'اجلس بظهر مستقيم واسترخاء بالكتفين نحو الأسفل.',
      'قم بإمالة الرأس بلطف نحو الكتف الأيمن حتى تشعر بإطالة مريحة على الجانب الأيسر من الرقبة.',
      'يمكنك وضع اليد بلطف فوق الرأس للمساعدة في الاسترخاء بدون شد عنيف.',
      'اثبت 20 ثانية مع التنفس بهدوء، ثم كرر على الجانب المقابل.',
    ],
    notes: 'فعال جداً لتخفيف الصداع التوتري وتقلصات عضلات الرقبة والأكتاف الناتجة عن الجلوس المكتبي.',
  },
  {
    id: 'curated_quad_stretch',
    slug: 'quad-stretch',
    name: 'Standing / Side Quad Stretch',
    name_ar: 'إطالة عضلات الفخذ الأمامية ومفصل الركبة',
    muscle_group: 'quadriceps',
    secondary_muscles: ['calves'],
    equipment: 'body-only',
    category: 'stretching',
    level: 'beginner',
    defaultReps: '3 تكرارات لكل قدم',
    defaultSets: 'مجموعتان',
    defaultHoldTime: 'ثبات 20-30 ثانية لكل رجل',
    defaultFrequency: 'مرتين يومياً',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/66d9437a-8e97-4a42-9bcd-93e5361935fb',
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/98a78e3e-0801-4f0d-b9f4-280c82e39018',
    ],
    instructions: [
      'قف مستنداً بيدك على حائط أو كرسي ثابت للحفاظ على التوازن.',
      'اثنِ الركبة إلى الخلف وامسك كاحل القدم باليد من نفس الجهة.',
      'اسحب الكاحل بلطف نحو المقعدة مع الحفاظ على الركبتين متقاربتين والظهر مستقيماً.',
      'اثبت في موضع الشد المريح لمدة 20 ثانية ثم بدّل للساق الأخرى.',
    ],
    notes: 'يقلل الحمل على صابونة الركبة (Patella) ومهم لتأهيل خشونة الركبة وإصابات الملاعب.',
  },
  {
    id: 'curated_hamstring_stretch',
    slug: 'seated-hamstring-stretch',
    name: 'Seated Hamstring Stretch',
    name_ar: 'إطالة عضلات الفخذ الخلفية وعرق النسا',
    muscle_group: 'hamstrings',
    secondary_muscles: ['calves', 'lower-back'],
    equipment: 'body-only',
    category: 'stretching',
    level: 'beginner',
    defaultReps: '3 تكرارات لكل رجل',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات 20-25 ثانية',
    defaultFrequency: 'مرتين يومياً',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/347372d9-e7eb-49b0-a6ba-5fc5da7a3610',
    ],
    instructions: [
      'اجلس على حافة كرسي مع مد ساق واحدة للأمام وكعب القدم ملامس للأرض وأصابع القدم موجهة للأعلى.',
      'حافظ على استقامة ظهرك ثم انحنِ بلطف للأمام من مفصل الفخذ (وليس بتحديب الظهر).',
      'عند الشعور بالشد اللطيف خلف الفخذ، اثبت وتنفس بانتظام.',
      'كرر مع الساق الأخرى.',
    ],
    notes: 'يخفف الضغط على العصب الوركي (عرق النسا) ويحمي أسفل الظهر من الشد العضلي.',
  },
  {
    id: 'curated_scapular_retraction',
    slug: 'scapular-retraction',
    name: 'Scapular Retraction & Squeeze',
    name_ar: 'تمرين ضم لوحي الكتف وتعديل القوام',
    muscle_group: 'middle-back',
    secondary_muscles: ['shoulders', 'traps'],
    equipment: 'body-only',
    category: 'strength',
    level: 'beginner',
    defaultReps: '12-15 تكراراً',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات 5 ثوانٍ مع كل ضمة',
    defaultFrequency: 'مرتين يومياً',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/e7c67589-8b0f-4d35-90db-50081d7f4b5b',
    ],
    instructions: [
      'اجلس أو قف بظهر مستقيم والذراعين مسترخيتين بجانب الجسم أو مثنيتين بزاوية 90 درجة.',
      'اسحب لوحي الكتف نحو بعضهما بلطف إلى الخلف والأسفل كأنك تمسك قلماً بينهما.',
      'حافظ على الرقبة في وضع طبيعي وتجنب رفع الكتفين نحو الأذنين.',
      'اثبت لمدة 5 ثوانٍ ثم استرخِ ببطء.',
    ],
    notes: 'ممتاز لمعالجة تقوس الظهر (الحدب) ومتلازمة انحناء الكتفين للأمام وضعف عضلات أعلى الظهر.',
  },
  {
    id: 'curated_straight_leg_raise',
    slug: 'straight-leg-raise-slr',
    name: 'Straight Leg Raise (SLR)',
    name_ar: 'تمرين رفع الساق المستقيمة لتقوية مفصل الركبة',
    muscle_group: 'quadriceps',
    secondary_muscles: ['abdominals'],
    equipment: 'body-only',
    category: 'strength',
    level: 'beginner',
    defaultReps: '10-12 تكراراً',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات 3 ثوانٍ في الأعلى',
    defaultFrequency: 'مرتين يومياً',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/66d9437a-8e97-4a42-9bcd-93e5361935fb',
    ],
    instructions: [
      'استلقِ على ظهرك على سطح مريح. اثنِ ساقاً واحدة وثبت قدمها على الأرض، واجعل الساق الأخرى مفرودة تماماً.',
      'شد عضلات الفخذ الأمامية بالساق المفرودة مع سحب مشط القدم باتجاهك.',
      'ارفع الساق المستقيمة ببطء حتى تصبح بمحاذاة فخذ الساق المثنية (حوالي 30-45 سم عن الأرض).',
      'اثبت 3 ثوانٍ ثم انزل ببطء شديد دون إسقاط الساق فجأة.',
    ],
    notes: 'تمرين المعيار الذهبي لمرضى الرباط الصليبي (ACL)، الغضروف الهلالي، وخشونة الركبة دون تحميل على المفصل.',
  },
  {
    id: 'curated_isometric_neck',
    slug: 'isometric-cervical-strengthening',
    name: 'Isometric Cervical Strengthening',
    name_ar: 'تمارين ثبات الرقبة متساوية القياس (Isometric)',
    muscle_group: 'neck',
    secondary_muscles: ['traps'],
    equipment: 'body-only',
    category: 'strength',
    level: 'beginner',
    defaultReps: '5 تكرارات لكل اتجاه',
    defaultSets: 'مجموعتان',
    defaultHoldTime: 'ضغط وثبات 6 ثوانٍ',
    defaultFrequency: 'مرتين يومياً',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/e7c67589-8b0f-4d35-90db-50081d7f4b5b',
    ],
    instructions: [
      'اجلس مستقيماً. ضع كف يدك على جبهتك، واضغط برأسك للأمام بلطف بينما تقاوم بيدك دون أن تتحرك الرقبة.',
      'اثبت 6 ثوانٍ ثم استرخِ.',
      'كرر نفس الطريقة بوضع اليد خلف الرأس والضغط للخلف ضد مقاومة اليد.',
      'كرر على الجانبين (يمين ويسار) بالضغط الجانبي ضد اليد دون حركة في الرأس.',
    ],
    notes: 'تقوية آمنة تماماً لفقرات وعضلات الرقبة بدون أي حركة مفصلية، ممتازة للغضروف العنقي والفقرات.',
  },
];

// -------------------------------------------------------------
// Live API Query & Normalization
// -------------------------------------------------------------
export async function fetchExercisesFromDb({
  q = '',
  muscle_group = '',
  equipment = '',
  category = '',
  page = 1,
  per_page = 40,
} = {}) {
  try {
    const params = new URLSearchParams();
    if (q && q.trim()) params.set('q', q.trim());
    if (muscle_group && muscle_group !== 'all') params.set('muscle_group', muscle_group);
    if (equipment && equipment !== 'all') params.set('equipment', equipment);
    if (category && category !== 'all') params.set('category', category);
    params.set('page', String(page));
    params.set('per_page', String(per_page));

    const url = `${OEDB_API_BASE}/api/v1/exercises?${params.toString()}`;
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': OEDB_USER_AGENT,
        Accept: 'application/json',
      },
    });

    if (!res.ok) {
      throw new Error(`API returned HTTP ${res.status}`);
    }

    const data = await res.json();
    const rawList = Array.isArray(data.exercises) ? data.exercises : [];

    const normalizedApi = rawList.map((item) => normalizeApiExercise(item));

    // Combine with matching curated physio items for a richer medical experience
    const curatedFiltered = CURATED_PHYSIO_EXERCISES.filter((c) => {
      if (muscle_group && muscle_group !== 'all' && c.muscle_group !== muscle_group) return false;
      if (equipment && equipment !== 'all' && c.equipment !== equipment) return false;
      if (category && category !== 'all' && c.category !== category) return false;
      if (q && q.trim()) {
        const queryLower = q.toLowerCase().trim();
        return (
          c.name.toLowerCase().includes(queryLower) ||
          c.name_ar.includes(q.trim()) ||
          c.notes.includes(q.trim())
        );
      }
      return true;
    });

    // Curated items first, then API items (deduped by slug)
    const existingSlugs = new Set(curatedFiltered.map((x) => x.slug));
    const finalItems = [...curatedFiltered];
    normalizedApi.forEach((item) => {
      if (!existingSlugs.has(item.slug)) {
        finalItems.push(item);
      }
    });

    return {
      success: true,
      exercises: finalItems,
      total: (data.total || 0) + curatedFiltered.length,
      page: data.page || page,
      per_page: data.per_page || per_page,
    };
  } catch (err) {
    console.warn('Fallback to curated physio dataset due to network/API error:', err.message);
    // Offline / fallback filter
    const filtered = CURATED_PHYSIO_EXERCISES.filter((c) => {
      if (muscle_group && muscle_group !== 'all' && c.muscle_group !== muscle_group) return false;
      if (equipment && equipment !== 'all' && c.equipment !== equipment) return false;
      if (category && category !== 'all' && c.category !== category) return false;
      if (q && q.trim()) {
        const queryLower = q.toLowerCase().trim();
        return (
          c.name.toLowerCase().includes(queryLower) ||
          c.name_ar.includes(q.trim()) ||
          c.notes.includes(q.trim())
        );
      }
      return true;
    });

    return {
      success: true,
      exercises: filtered,
      total: filtered.length,
      isOfflineFallback: true,
    };
  }
}

function normalizeApiExercise(item) {
  const images = (item.images || []).map((img) => {
    if (img.url?.startsWith('http')) return img.url;
    return `${OEDB_API_BASE}${img.url}`;
  });

  const rawInstructions = item.translation?.instructions || [];
  const instructions = Array.isArray(rawInstructions) ? rawInstructions : [];

  const rawName = item.translation?.name || item.slug?.replace(/-/g, ' ') || 'تمرين علاجي';

  return {
    id: item.id || item.slug,
    slug: item.slug,
    name: rawName,
    name_ar: rawName,
    muscle_group: item.muscle_group || 'general',
    secondary_muscles: item.secondary_muscles || [],
    equipment: item.equipment || 'none',
    category: item.category || 'rehabilitation',
    level: item.level || 'beginner',
    defaultReps: '10-12 تكراراً',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات 5 ثوانٍ',
    defaultFrequency: 'مرتين يومياً',
    images,
    instructions,
    notes: 'يُرجى أداء التمرين ببطء وتحكم والتوقف فوراً عند الشعور بألم حاد.',
  };
}

// -------------------------------------------------------------
// WhatsApp Formatting & Dispatch Functions
// -------------------------------------------------------------
export function normalizeEgyptianPhone(phone) {
  if (!phone) return '';
  const str = String(phone);
  if (str.startsWith('ID-')) return str;
  let digits = str.trim().replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('20')) {
    return digits.length >= 12 ? '+' + digits : str;
  }
  if (digits.startsWith('0') && digits.length >= 10) {
    digits = '20' + digits.slice(1);
  } else if (digits.length >= 10) {
    digits = '20' + digits;
  } else {
    return str;
  }
  return digits.length >= 12 ? '+' + digits : str;
}

export function normalizePhoneForWhatsApp(raw) {
  return normalizeEgyptianPhone(raw).replace('+', '');
}

export function buildExerciseProgramWhatsAppMessage({
  patientName = 'المريض العزيز',
  doctorName = 'أخصائي العلاج الطبيعي والتأهيل',
  centerName = 'مركز شافي للعلاج الطبيعي والتأهيل',
  diagnosis = '',
  exercises = [],
  generalNotes = '',
}) {
  const dateStr = new Date().toLocaleDateString('ar-EG', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  let message =
    `🌟 *برنامج التمارين المنزلية والتأهيل الحركي* 🌿\n` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
    `👤 المريض: *${patientName || 'المريض'}*\n` +
    `🏥 المركز: *${centerName}*\n` +
    `👨‍⚕️ الأخصائي المعالج: *${doctorName}*\n` +
    `📅 التاريخ: *${dateStr}*\n` +
    (diagnosis ? `🩺 الحالة / التشخيص: *${diagnosis}*\n` : '') +
    `━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
    `📋 *قائمة التمارين الموصى بها للالتزام اليومي:*\n\n`;

  exercises.forEach((ex, idx) => {
    const num = idx + 1;
    const title = ex.name_ar && ex.name_ar !== ex.name ? `${ex.name_ar} (${ex.name})` : ex.name_ar || ex.name;
    const muscleAr = translateMuscle(ex.muscle_group);
    const equipAr = translateEquipment(ex.equipment);

    message += `*${num}️⃣ ${title}*\n`;
    message += `🎯 المنطقة المستهدفة: ${muscleAr}\n`;
    message += `🔧 الأدوات: ${equipAr}\n`;
    message += `⏱️ التكرار والمجموعات: *${ex.prescribedSets || ex.defaultSets || '3 مجموعات'} × ${ex.prescribedReps || ex.defaultReps || '10 تكرارات'}*\n`;
    if (ex.prescribedHoldTime || ex.defaultHoldTime) {
      message += `⏳ التثبيت: *${ex.prescribedHoldTime || ex.defaultHoldTime}*\n`;
    }
    message += `🔄 التكرار اليومي: *${ex.prescribedFrequency || ex.defaultFrequency || 'مرتين يومياً'}*\n`;

    if (Array.isArray(ex.instructions) && ex.instructions.length > 0) {
      message += `📝 طريقة الأداء:\n`;
      ex.instructions.slice(0, 3).forEach((step) => {
        message += `  • ${step}\n`;
      });
    }

    if (ex.prescribedNotes || ex.notes) {
      message += `💡 تنبيه خاص: _${ex.prescribedNotes || ex.notes}_\n`;
    }

    if (Array.isArray(ex.images) && ex.images.length > 0) {
      message += `🖼️ صورة توضيحية للتمرين:\n${ex.images[0]}\n`;
    }

    message += `\n─────────────────────────\n\n`;
  });

  message +=
    `⚠️ *إرشادات عامة لسلامتك أثناء التمرين:*\n` +
    `• تنفس بانتظام طوال التمرين ولا تحبس نفسك أبداً.\n` +
    `• التدرج في الشد والمقاومة وعدم التسرع في زيادة الحمل.\n` +
    `• في حال حدوث أي ألم حاد أو مفاجئ، توقف فوراً وتواصل مع المركز أو طبيبك المعالج.\n` +
    (generalNotes ? `\n📌 *ملاحظات إضافية من الأخصائي:*\n${generalNotes}\n` : '') +
    `\nمع تمنياتنا لك بتمام الشفاء واستعادة الحركة بأفضل صحة وعافية 🌸\n` +
    `*${centerName}*`;

  return message;
}

export async function sendOrOpenExerciseProgramWhatsApp({
  phone,
  message,
  openFallbackWindow = true,
}) {
  const cleanPhone = normalizePhoneForWhatsApp(phone);
  if (!cleanPhone || cleanPhone.startsWith('ID-') || cleanPhone.startsWith('000')) {
    return { success: false, error: 'رقم هاتف المريض غير صالح لإرسال واتساب' };
  }

  const encoded = encodeURIComponent(message);
  const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encoded}`;

  if (openFallbackWindow && typeof window !== 'undefined') {
    window.open(waUrl, '_blank');
  }

  return {
    success: true,
    phone: cleanPhone,
    url: waUrl,
    message,
  };
}
