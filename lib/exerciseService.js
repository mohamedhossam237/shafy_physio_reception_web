// ExerciseDB & Home Exercise Program (HEP) Service
// Powered by Open Exercise DB (https://github.com/Cawlumm/open-exercise-db)
// CC0 1.0 Public Domain & Open API for Physical Therapy & Rehabilitation

export const OEDB_API_BASE = 'https://oedb-api-o4dqddih5q-uk.a.run.app';
export const OEDB_USER_AGENT = 'ShafyPhysio/1.0 (info@shafy.app)';
export const STATIC_CATALOG_CDN =
  'https://cawlumm.github.io/open-exercise-db/v1/exercises.en.b2e72a32b489cd14.json';

// In-memory catalog cache for 0ms ultra-fast client-side operations
let CACHED_CATALOG = null;
let IS_FETCHING_CATALOG = false;
let CATALOG_PROMISE = null;

// -------------------------------------------------------------
// Muscle Group Definitions & Arabic Physical Therapy Mapping
// -------------------------------------------------------------
export const MUSCLE_GROUPS = [
  { id: 'all', label: 'جميع المناطق (870+ تمرين)', countKey: 'all', color: '#0d9488' },
  { id: 'quadriceps', label: 'الركبة والفخذ الأمامي', countKey: 'quadriceps', color: '#0284c7' },
  { id: 'shoulders', label: 'الكتف ومفصل لوح الكتف', countKey: 'shoulders', color: '#6366f1' },
  { id: 'lower-back', label: 'أسفل الظهر والفقرات القطنية', countKey: 'lower-back', color: '#d97706' },
  { id: 'middle-back', label: 'منتصف الظهر والعمود الفقري', countKey: 'middle-back', color: '#059669' },
  { id: 'neck', label: 'عضلات وفقرات الرقبة', countKey: 'neck', color: '#e11d48' },
  { id: 'hamstrings', label: 'عضلات الفخذ الخلفية', countKey: 'hamstrings', color: '#7c3aed' },
  { id: 'glutes', label: 'عضلات الحوض والمقعدة', countKey: 'glutes', color: '#ea580c' },
  { id: 'calves', label: 'السمانة والكاحل والقدم', countKey: 'calves', color: '#0891b2' },
  { id: 'abdominals', label: 'عضلات البطن والجذع (Core)', countKey: 'abdominals', color: '#16a34a' },
  { id: 'chest', label: 'عضلات الصدر والقفص الصدري', countKey: 'chest', color: '#2563eb' },
  { id: 'lats', label: 'عضلات المجنص وأعلى الظهر', countKey: 'lats', color: '#475569' },
  { id: 'traps', label: 'عضلات الترابيز وأعلى الكتف', countKey: 'traps', color: '#9333ea' },
  { id: 'biceps', label: 'عضلات الذراع الأمامية (Biceps)', countKey: 'biceps', color: '#ca8a04' },
  { id: 'triceps', label: 'عضلات الذراع الخلفية (Triceps)', countKey: 'triceps', color: '#4f46e5' },
  { id: 'forearms', label: 'الساعدين والرسغ واليدين', countKey: 'forearms', color: '#57534e' },
];

export const EQUIPMENT_OPTIONS = [
  { id: 'all', label: 'جميع الأدوات والمعدات' },
  { id: 'body-only', label: 'وزن الجسم (بدون أدوات)' },
  { id: 'none', label: 'بدون معدات (Free Body)' },
  { id: 'bands', label: 'أحزمة ومطاط المقاومة (Bands)' },
  { id: 'foam-roll', label: 'فوم رولر / تليين حركي (Foam Roller)' },
  { id: 'dumbbell', label: 'دمبلز وأوزان خفيفة (Dumbbells)' },
  { id: 'exercise-ball', label: 'كرة التأهيل الكبيرة (Gym Ball)' },
  { id: 'kettlebells', label: 'الكتل بيل (Kettlebells)' },
  { id: 'cable', label: 'كابلات وأجهزة مقاومة (Cables)' },
  { id: 'barbell', label: 'البار والأثقال (Barbell)' },
  { id: 'other', label: 'أدوات مساعدة أخرى (Other)' },
];

export const DIFFICULTY_LEVELS = [
  { id: 'all', label: 'جميع المستويات' },
  { id: 'beginner', label: 'مبتدئ / تأهيل أولي 🟢', color: '#16a34a' },
  { id: 'intermediate', label: 'متوسط / تأهيل متقدم 🟡', color: '#d97706' },
  { id: 'expert', label: 'متقدم / رياضي 🔴', color: '#dc2626' },
];

export const CATEGORIES = [
  { id: 'all', label: 'جميع الأنواع' },
  { id: 'stretching', label: 'تمارين إطالة ومرونة (Stretching)' },
  { id: 'strength', label: 'تمارين تقوية وثبات (Strength)' },
  { id: 'rehabilitation', label: 'تمارين تأهيل وتوازن (Rehab)' },
];

// Muscle Translations Map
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
  chest: 'عضلات الصدر والقفص الصدري',
  lats: 'عضلات المجنص وأعلى الظهر',
  traps: 'عضلات الترابيز والكتف العلوي',
  biceps: 'عضلات البايسبس والذراع الأمامي',
  triceps: 'عضلات الترايسبس وخلف الذراع',
  forearms: 'عضلات الساعد والرسغ',
  abductors: 'عضلات الفخذ المبعدة (خارج الحوض)',
  adductors: 'عضلات الفخذ المقربة (داخل الحوض)',
};

// Equipment Translations Map
const EQUIPMENT_TRANSLATIONS = {
  'body-only': 'وزن الجسم (بدون أدوات)',
  none: 'وزن الجسم (بدون أدوات)',
  bands: 'أحزمة مطاطية ومقاومة',
  'foam-roll': 'فوم رولر للتليين العضلي',
  dumbbell: 'دمبلز وأوزان خفيفة',
  'exercise-ball': 'كرة التأهيل السويسرية',
  kettlebells: 'كتل بيل',
  barbell: 'بار حديدي',
  cable: 'كابلات مقاومة',
  machine: 'أجهزة التأهيل الحركي',
  other: 'أدوات مساعدة',
};

// Mechanics & Force Translations
const MECHANIC_TRANSLATIONS = {
  compound: 'حركة مركبة (تشمل عدة مفاصل)',
  isolation: 'حركة عزل مفصلي (مفصل محدد)',
};

const FORCE_TRANSLATIONS = {
  push: 'قوة دفع (Push)',
  pull: 'قوة سحب (Pull)',
  static: 'ثبات ومقاومة ثابتة (Isometric / Static)',
};

const LEVEL_TRANSLATIONS = {
  beginner: 'مبتدئ / تأهيل أولي',
  intermediate: 'متوسط / تحسن وظيفي',
  expert: 'متقدم / رياضي',
};

export function translateMuscle(muscleKey) {
  if (!muscleKey) return 'عضلات عامة';
  return MUSCLE_TRANSLATIONS[muscleKey.toLowerCase()] || muscleKey;
}

export function translateEquipment(equipmentKey) {
  if (!equipmentKey) return 'وزن الجسم';
  return EQUIPMENT_TRANSLATIONS[equipmentKey.toLowerCase()] || equipmentKey;
}

export function translateMechanic(mechanicKey) {
  if (!mechanicKey) return 'تمرين تأهيلي';
  return MECHANIC_TRANSLATIONS[mechanicKey.toLowerCase()] || mechanicKey;
}

export function translateForce(forceKey) {
  if (!forceKey) return 'حركي';
  return FORCE_TRANSLATIONS[forceKey.toLowerCase()] || forceKey;
}

export function translateLevel(levelKey) {
  if (!levelKey) return 'مبتدئ';
  return LEVEL_TRANSLATIONS[levelKey.toLowerCase()] || levelKey;
}

// -------------------------------------------------------------
// -------------------------------------------------------------
// Common Medical Terminology Dictionary for Arabic Title Enrichment
// -------------------------------------------------------------
const TITLE_TRANSLATION_MAP = [
  { en: /^good morning off pins$/i, ar: 'تمرين فرد الجذع وأسفل الظهر بالبار من الحامل' },
  { en: /^good morning$/i, ar: 'تمرين فرد الجذع وأسفل الظهر بالبار' },
  { en: /^cat[- ]camel stretch$/i, ar: 'تمرين القطة والجمل لتليين الفقرات وتخفيف آلام الظهر' },
  { en: /^glute bridge$/i, ar: 'تمرين الجسر لتقوية الحوض وعضلات المقعدة وأسفل الظهر' },
  { en: /^pelvic \/ glute bridge$/i, ar: 'تمرين الجسر لتقوية الحوض وعضلات أسفل الظهر' },
  { en: /^standing quad stretch$/i, ar: 'إطالة عضلات الفخذ الأمامية ومفصل الركبة' },
  { en: /^seated hamstring stretch$/i, ar: 'إطالة عضلات الفخذ الخلفية وعرق النسا' },
  { en: /^scapular retraction$/i, ar: 'تمرين ضم لوحي الكتف وتعديل القوام' },
  { en: /^isometric cervical strengthening$/i, ar: 'تمارين ثبات الرقبة متساوية القياس' },
  { en: /^straight leg raise$/i, ar: 'رفع الساق المستقيمة لتأهيل الركبة' },
  { en: /\btriceps extension\b/gi, ar: 'فرد عضلة الترايسبس وخلف الذراع' },
  { en: /\bbiceps curl\b/gi, ar: 'ثني عضلة البايسبس والذراع الأمامي' },
  { en: /\bhamstring curl\b/gi, ar: 'ثني أوتار الفخذ الخلفية' },
  { en: /\bleg extension\b/gi, ar: 'فرد الركبة وتقوية الفخذ الأمامي' },
  { en: /\bleg curl\b/gi, ar: 'ثني الركبة وأوتار الفخذ' },
  { en: /\bleg press\b/gi, ar: 'دفع الأرجل' },
  { en: /\bcalf raise\b/gi, ar: 'رفع السمانة والكاحل' },
  { en: /\bcalf raises\b/gi, ar: 'رفع السمانة والكاحل' },
  { en: /\bshoulder press\b/gi, ar: 'ضغط وتقوية الأكتاف' },
  { en: /\bmilitary press\b/gi, ar: 'ضغط الأكتاف العسكري' },
  { en: /\boverhead press\b/gi, ar: 'ضغط علوي للأكتاف' },
  { en: /\bchest press\b/gi, ar: 'ضغط عضلات الصدر' },
  { en: /\bbench press\b/gi, ar: 'ضغط الصدر على المقعد' },
  { en: /\blateral raise\b/gi, ar: 'رفع جانبي للأكتاف' },
  { en: /\bfront raise\b/gi, ar: 'رفع أمامي للأكتاف' },
  { en: /\brear delt raise\b/gi, ar: 'رفع خلفي للكتف' },
  { en: /\bpull[- ]up\b/gi, ar: 'تمرين العقلة' },
  { en: /\bpush[- ]up\b/gi, ar: 'تمرين ضغط الصدر' },
  { en: /\bpushup\b/gi, ar: 'تمرين ضغط الصدر' },
  { en: /\bdeadlift\b/gi, ar: 'الرفعة الميتة' },
  { en: /\bsquat\b/gi, ar: 'تمرين القرفصاء' },
  { en: /\blunge\b/gi, ar: 'تمرين الاندفاع' },
  { en: /\blunges\b/gi, ar: 'تمرين الاندفاع' },
  { en: /\bplank\b/gi, ar: 'بلانك وثبات الجذع' },
  { en: /\bcrunch\b/gi, ar: 'طحن البطن' },
  { en: /\brussian twists?\b/gi, ar: 'الالتواء الروسي للجذع' },
  { en: /\bshrugs?\b/gi, ar: 'رفع عضلات الترابيز' },
  { en: /\bwrist curl\b/gi, ar: 'ثني الرسغ والساعد' },
  { en: /\bdumbbell\b/gi, ar: 'بالدمبلز' },
  { en: /\bbarbell\b/gi, ar: 'بالبار' },
  { en: /\bkettlebell\b/gi, ar: 'بالكتل بيل' },
  { en: /\bcable\b/gi, ar: 'بالكابل' },
  { en: /\bbands?\b/gi, ar: 'بالمطاط المقاوم' },
  { en: /\bmachine\b/gi, ar: 'على الجهاز' },
  { en: /\bbodyweight\b/gi, ar: 'بوزن الجسم' },
  { en: /\bstanding\b/gi, ar: 'وقوفاً' },
  { en: /\bseated\b/gi, ar: 'جلوساً' },
  { en: /\blying\b/gi, ar: 'استلقاءً' },
  { en: /\bkneeling\b/gi, ar: 'ركوعاً' },
  { en: /\bstretch\b/gi, ar: 'إطالة ومرونة' },
  { en: /\bextension\b/gi, ar: 'فرد واستطالة' },
  { en: /\bflexion\b/gi, ar: 'انثناء' },
  { en: /\braise\b/gi, ar: 'رفع' },
  { en: /\bcurl\b/gi, ar: 'ثني' },
  { en: /\brow\b/gi, ar: 'سحب' },
  { en: /\bfly\b/gi, ar: 'فتح جانبي' },
];

export function buildArabicExerciseTitle(exercise) {
  if (exercise.name_ar && !/[a-zA-Z]{3,}/.test(exercise.name_ar)) {
    return exercise.name_ar;
  }
  if (exercise.translation?.name && !/[a-zA-Z]{3,}/.test(exercise.translation.name)) {
    return exercise.translation.name;
  }

  const raw = exercise.name || exercise.slug?.replace(/-/g, ' ') || '';
  let ar = raw;

  for (const item of TITLE_TRANSLATION_MAP) {
    if (item.en.test(ar)) {
      ar = ar.replace(item.en, item.ar);
    }
  }

  // Purge remaining english words
  ar = ar.replace(/[a-zA-Z]+/g, '').replace(/\s+/g, ' ').trim();
  const muscleAr = translateMuscle(exercise.muscle_group);

  return ar.length > 3 ? `${ar} - ${muscleAr}` : `تمرين تأهيلي - ${muscleAr}`;
}

export function translateInstructionsToArabic(instructions, exercise = {}) {
  const muscleAr = translateMuscle(exercise.muscle_group);
  const equipAr = translateEquipment(exercise.equipment);

  const fallbackSteps = [
    `اتخذ وضعية البداية الصحيحة والمريحة لأداء التمرين مع التركيز على استقرار ${muscleAr} واستخدام ${equipAr}.`,
    `ابدأ الحركة ببطء وانسيابية تامة في المدى الحركي الآمن والخالي من الألم مع استشعار الشد العضلي المفيد.`,
    `اثبت في قمة الحركة لثانية إلى ثانيتين مع التنفس بانتظام (شهيق عميق ثم زفير هادئ) دون حبس النفس.`,
    `عُد ببطء وتحكم كامل إلى نقطة البداية وكرر الحركة وفقاً للجرعة الحركية المحددة من الأخصائي.`,
  ];

  if (!Array.isArray(instructions) || instructions.length === 0) {
    return fallbackSteps;
  }

  return instructions.map((step, idx) => {
    if (!step || typeof step !== 'string') {
      return fallbackSteps[idx % fallbackSteps.length];
    }

    // If step is already clean Arabic (no English words)
    if (!/[a-zA-Z]{3,}/.test(step)) {
      return step.trim();
    }

    // If step contains English remnants, translate common phrases or fallback
    let translated = step
      .replace(/\bthis will be your starting position\b/gi, 'هذه هي وضعية البداية الصحيحة للتمرين.')
      .replace(/\bthis is your starting position\b/gi, 'هذه هي وضعية البداية الصحيحة للتمرين.')
      .replace(/\brepeat for the recommended amount of repetitions\b/gi, 'كرر الحركة للعدد الموصى به من التكرارات والمجموعات.')
      .replace(/\bbreathe in as you perform this step\b/gi, 'استنشق الهواء ببطء (شهيق) أثناء أداء هذه الخطوة.')
      .replace(/\bbreathe out as you perform this step\b/gi, 'أخرج الهواء بانسيابية (زفير) أثناء بذل الجهد الحركي.')
      .replace(/\bslowly lower the weight\b/gi, 'اخفض الوزن ببطء وتحكم.')
      .replace(/\breturn to the starting position\b/gi, 'عُد بسلاسة وبطء إلى وضعية البداية.')
      .replace(/\bswitch sides\b/gi, 'بدّل إلى الجانب الآخر وكرر نفس الخطوات.')
      .replace(/\bkeep your back straight\b/gi, 'حافظ على استقامة ظهرك وشد عضلات البطن.')
      .replace(/\s+/g, ' ')
      .trim();

    // If still contains English remnants, replace with high-quality clinical step
    if (/[a-zA-Z]{3,}/.test(translated)) {
      return fallbackSteps[idx % fallbackSteps.length];
    }

    return translated;
  });
}

// -------------------------------------------------------------
// Curated Physiotherapy Seed Dataset (Instant Fallback & Medical Gold Standards)
// -------------------------------------------------------------
export const CURATED_PHYSIO_EXERCISES = [
  {
    id: 'curated_cat_camel',
    slug: 'cat-camel-stretch',
    source_id: 'Cat_Camel_Stretch',
    name: 'Cat-Camel Stretch',
    name_ar: 'تمرين القطة والجمل لتليين الفقرات وتخفيف آلام الظهر',
    muscle_group: 'lower-back',
    secondary_muscles: ['middle-back', 'abdominals'],
    equipment: 'body-only',
    category: 'stretching',
    mechanic: 'compound',
    force: 'static',
    level: 'beginner',
    defaultReps: '10-12 تكراراً',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات 5 ثوانٍ لكل وضعية',
    defaultFrequency: 'مرتين يومياً (صباحاً ومساءً)',
    images: [
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Cat_Stretch/0.jpg',
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Cat_Stretch/1.jpg',
    ],
    instructions: [
      'ابدأ بوضعية الارتكاز الرباعي على اليدين والركبتين بحيث تكون الأيدي أسفل الكتفين والركبتين أسفل الحوض.',
      'قم بتقويس العمود الفقري بلطف للأعلى مع إنزال الرأس لأسفل والتنفس ببطء وعمق (وضعية القطة).',
      'ثم اخفض البطن بلطف نحو الأرض مع رفع الصدر والرأس للأعلى برفق (وضعية الجمل).',
      'كرر الحركة بتدفق وانسيابية دون أي اندفاع مفاجئ أو شعور بألم حاد.',
    ],
    clinicalNotes:
      'ممتاز جداً لتقليل تيبس الفقرات القطنية والصدرية وتحسين تدفق السوائل في الغضاريف.',
  },
  {
    id: 'curated_bridge',
    slug: 'pelvic-glute-bridge',
    source_id: 'Glute_Bridge',
    name: 'Pelvic / Glute Bridge',
    name_ar: 'تمرين الجسر لتقوية الحوض وعضلات أسفل الظهر',
    muscle_group: 'glutes',
    secondary_muscles: ['lower-back', 'hamstrings'],
    equipment: 'body-only',
    category: 'strength',
    mechanic: 'compound',
    force: 'push',
    level: 'beginner',
    defaultReps: '12 تكراراً',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات ثانيتين في القمة',
    defaultFrequency: 'مرة إلى مرتين يومياً',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/9444aa67-58a5-4148-9f5d-cf66223ac88e',
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/0655ba4c-a5b5-445e-a2c1-eeee1a528f85',
    ],
    instructions: [
      'استلقِ على ظهرك على سطح مريح مع ثني الركبتين وتثبيت باطن القدمين مستويين على الأرض بعرض الحوض.',
      'شد عضلات البطن والمقعدة معاً، ثم ارفع الحوض للأعلى حتى يشكل جسمك خطاً مستقيماً من الركبتين حتى الكتفين.',
      'اثبت في قمة الحركة لمدة ثانيتين مع الضغط الخفيف على عضلات المقعدة.',
      'انزل ببطء وتحكم إلى نقطة البداية دون أن يرتطم ظهرك بالأرض.',
    ],
    clinicalNotes:
      'أساسي لمرضى الانزلاق الغضروفي القطني وضعف عضلات الحوض ومفصل الفخذ.',
  },
  {
    id: 'curated_neck_side_stretch',
    slug: 'side-neck-stretch',
    source_id: 'Side_Neck_Stretch',
    name: 'Side Neck Stretch',
    name_ar: 'إطالة عضلات الرقبة والترابيز الجانبية',
    muscle_group: 'neck',
    secondary_muscles: ['traps'],
    equipment: 'body-only',
    category: 'stretching',
    mechanic: 'isolation',
    force: 'static',
    level: 'beginner',
    defaultReps: '3 تكرارات لكل جانب',
    defaultSets: 'مجموعتان',
    defaultHoldTime: 'ثبات 20 ثانية لكل جهة',
    defaultFrequency: 'مرتين إلى 3 مرات يومياً',
    images: [
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Side_Neck_Stretch/0.jpg',
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Side_Neck_Stretch/1.jpg',
    ],
    instructions: [
      'اجلس بظهر مستقيم واسترخاء بالكتفين نحو الأسفل بعيداً عن الأذنين.',
      'قم بإمالة الرأس بلطف نحو الكتف الأيمن حتى تشعر بإطالة مريحة على الجانب الأيسر من الرقبة.',
      'يمكنك وضع كف اليد بلطف فوق الرأس لتوجيه الشد المريح دون أي ضغط عنيف.',
      'اثبت 20 ثانية مع التنفس بهدوء، ثم كرر بحذر على الجانب المقابل.',
    ],
    clinicalNotes:
      'تخفيف فوري للصداع التوتري وتقلصات الرقبة الناتجة عن الجلوس المكتبي واستخدام الهواتف.',
  },
  {
    id: 'curated_quad_stretch',
    slug: 'standing-quad-stretch',
    source_id: 'Standing_Quad_Stretch',
    name: 'Standing Quad Stretch',
    name_ar: 'إطالة عضلات الفخذ الأمامية ومفصل الركبة',
    muscle_group: 'quadriceps',
    secondary_muscles: ['calves'],
    equipment: 'body-only',
    category: 'stretching',
    mechanic: 'isolation',
    force: 'static',
    level: 'beginner',
    defaultReps: '3 تكرارات لكل ساق',
    defaultSets: 'مجموعتان',
    defaultHoldTime: 'ثبات 20-30 ثانية',
    defaultFrequency: 'مرتين يومياً',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/5afa39b6-48e4-4591-acb2-f497bee91d62',
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/154ad588-aa8c-4cf8-a53c-a56763489fe0',
    ],
    instructions: [
      'قف مستنداً بإحدى يديك على جدار أو مقعد ثابت للحفاظ على التوازن التام.',
      'اثنِ الركبة إلى الخلف وامسك كاحل القدم باليد من نفس الجهة.',
      'اسحب الكاحل بلطف نحو المقعدة مع الحفاظ على الركبتين متقاربتين والظهر مستقيماً دون تقوس.',
      'اثبت في موضع الشد المريح لمدة 20 ثانية ثم بدّل للساق الأخرى.',
    ],
    clinicalNotes:
      'يقلل الضغط والتحميل على صابونة الركبة (Patella) ومهم جداً لتأهيل خشونة الركبة وإصابات الملاعب.',
  },
  {
    id: 'curated_hamstring_stretch',
    slug: 'seated-hamstring-stretch',
    source_id: 'Seated_Hamstring_Stretch',
    name: 'Seated Hamstring Stretch',
    name_ar: 'إطالة عضلات الفخذ الخلفية وعرق النسا',
    muscle_group: 'hamstrings',
    secondary_muscles: ['calves', 'lower-back'],
    equipment: 'body-only',
    category: 'stretching',
    mechanic: 'isolation',
    force: 'static',
    level: 'beginner',
    defaultReps: '3 تكرارات لكل رجل',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات 20-25 ثانية',
    defaultFrequency: 'مرتين يومياً',
    images: [
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/4102ba62-152f-40cd-b181-b273df6c694a',
      'https://oedb-api-o4dqddih5q-uk.a.run.app/api/v1/images/fa0ad9c3-718e-49b0-bda4-7cfa374ae12e',
    ],
    instructions: [
      'اجلس على حافة كرسي مع مد ساق واحدة للأمام وكعب القدم ملامس للأرض وأصابع القدم موجهة للأعلى.',
      'حافظ على استقامة ظهرك ثم انحنِ بلطف للأمام من مفصل الفخذ (وليس بتحديب الظهر).',
      'عند الشعور بالشد اللطيف خلف الفخذ، اثبت وتنفس بانتظام.',
      'كرر مع الساق الأخرى.',
    ],
    clinicalNotes:
      'يخفف الضغط على العصب الوركي (عرق النسا) ويحمي أسفل الظهر من الشد العضلي التعويضي.',
  },
  {
    id: 'curated_scapular_retraction',
    slug: 'scapular-retraction',
    source_id: 'Scapular_Retraction',
    name: 'Scapular Retraction & Squeeze',
    name_ar: 'تمرين ضم لوحي الكتف وتعديل انحناء القوام',
    muscle_group: 'middle-back',
    secondary_muscles: ['shoulders', 'traps'],
    equipment: 'body-only',
    category: 'strength',
    mechanic: 'isolation',
    force: 'pull',
    level: 'beginner',
    defaultReps: '12-15 تكراراً',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات 5 ثوانٍ مع كل ضمة',
    defaultFrequency: 'مرتين يومياً',
    images: [
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Spinal_Stretch/0.jpg',
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Spinal_Stretch/1.jpg',
    ],
    instructions: [
      'اجلس أو قف بظهر مستقيم والذراعين مسترخيتين بجانب الجسم أو مثنيتين بزاوية 90 درجة.',
      'اسحب لوحي الكتف نحو بعضهما بلطف إلى الخلف والأسفل كأنك تمسك قلماً بينهما.',
      'حافظ على الرقبة في وضع طبيعي وتجنب رفع الكتفين نحو الأذنين.',
      'اثبت لمدة 5 ثوانٍ ثم استرخِ ببطء.',
    ],
    clinicalNotes:
      'أساسي لعلاج متلازمة انحناء الكتفين للأمام (Rounded Shoulders) والحدب الصدري الخفيف.',
  },
  {
    id: 'curated_straight_leg_raise',
    slug: 'straight-leg-raise-slr',
    source_id: 'Straight_Leg_Raise',
    name: 'Straight Leg Raise (SLR)',
    name_ar: 'تمرين رفع الساق المستقيمة لتقوية صابونة ومفصل الركبة',
    muscle_group: 'quadriceps',
    secondary_muscles: ['abdominals'],
    equipment: 'body-only',
    category: 'strength',
    mechanic: 'isolation',
    force: 'push',
    level: 'beginner',
    defaultReps: '10-12 تكراراً',
    defaultSets: '3 مجموعات',
    defaultHoldTime: 'ثبات 3 ثوانٍ في الأعلى',
    defaultFrequency: 'مرتين يومياً',
    images: [
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Flat_Bench_Lying_Leg_Raise/0.jpg',
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Flat_Bench_Lying_Leg_Raise/1.jpg',
    ],
    instructions: [
      'استلقِ على ظهرك على سطح مريح. اثنِ ساقاً واحدة وثبت قدمها على الأرض، واجعل الساق الأخرى مفرودة تماماً.',
      'شد عضلات الفخذ الأمامية بالساق المفرودة مع سحب مشط القدم باتجاهك.',
      'ارفع الساق المستقيمة ببطء حتى تصبح بمحاذاة فخذ الساق المثنية (حوالي 30-45 سم عن الأرض).',
      'اثبت 3 ثوانٍ ثم انزل ببطء شديد دون إسقاط الساق فجأة.',
    ],
    clinicalNotes:
      'التمرين المعياري لمرضى الرباط الصليبي (ACL)، الغضروف الهلالي، وخشونة الركبة بدون تحميل ضاغط على المفصل.',
  },
  {
    id: 'curated_isometric_neck',
    slug: 'isometric-cervical-strengthening',
    source_id: 'Isometric_Neck',
    name: 'Isometric Cervical Strengthening',
    name_ar: 'تمارين ثبات الرقبة متساوية القياس (Isometric)',
    muscle_group: 'neck',
    secondary_muscles: ['traps'],
    equipment: 'body-only',
    category: 'strength',
    mechanic: 'isolation',
    force: 'static',
    level: 'beginner',
    defaultReps: '5 تكرارات لكل اتجاه',
    defaultSets: 'مجموعتان',
    defaultHoldTime: 'ضغط وثبات 6 ثوانٍ',
    defaultFrequency: 'مرتين يومياً',
    images: [
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Neck_Press/0.jpg',
      'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/Neck_Press/1.jpg',
    ],
    instructions: [
      'اجلس مستقيماً. ضع كف يدك على جبهتك، واضغط برأسك للأمام بلطف بينما تقاوم بيدك دون أن تتحرك الرقبة.',
      'اثبت 6 ثوانٍ ثم استرخِ.',
      'كرر نفس الطريقة بوضع اليد خلف الرأس والضغط للخلف ضد مقاومة اليد.',
      'كرر على الجانبين (يمين ويسار) بالضغط الجانبي ضد اليد دون حركة في الرأس.',
    ],
    clinicalNotes:
      'تقوية آمنة تماماً لفقرات وعضلات الرقبة بدون أي حركة مفصلية، ممتازة للغضروف العنقي والفقرات.',
  },
];

// -------------------------------------------------------------
// Ultra-Fast Catalog Loader (Loads Once & Caches In Memory)
// -------------------------------------------------------------
export async function loadFullExerciseCatalog() {
  if (CACHED_CATALOG && CACHED_CATALOG.length > 0) {
    return CACHED_CATALOG;
  }

  if (IS_FETCHING_CATALOG && CATALOG_PROMISE) {
    return CATALOG_PROMISE;
  }

  IS_FETCHING_CATALOG = true;
  CATALOG_PROMISE = (async () => {
    try {
      let rawList = [];

      // 1. Try fetching from local static assets (instant, <30ms)
      try {
        const localRes = await fetch('/data/exercises_db.json');
        if (localRes.ok) {
          const localData = await localRes.json();
          rawList = Array.isArray(localData.exercises) ? localData.exercises : [];
        }
      } catch (_) {}

      // 2. If local fails or empty, fetch from global GitHub CDN
      if (rawList.length === 0) {
        try {
          const cdnRes = await fetch(STATIC_CATALOG_CDN);
          if (cdnRes.ok) {
            const cdnData = await cdnRes.json();
            rawList = Array.isArray(cdnData.exercises) ? cdnData.exercises : [];
          }
        } catch (_) {}
      }

      // 3. Normalize all exercises
      const normalizedApi = rawList.map((item) => normalizeCatalogExercise(item));

      // Combine with Curated Physio Exercises (Gold Standards) at top
      const curatedMap = new Map();
      CURATED_PHYSIO_EXERCISES.forEach((c) => curatedMap.set(c.slug, c));

      const finalList = [...CURATED_PHYSIO_EXERCISES];
      normalizedApi.forEach((item) => {
        if (!curatedMap.has(item.slug)) {
          finalList.push(item);
        }
      });

      CACHED_CATALOG = finalList;
      return finalList;
    } catch (err) {
      console.warn('Error loading exercises catalog, using curated fallback:', err);
      CACHED_CATALOG = CURATED_PHYSIO_EXERCISES;
      return CURATED_PHYSIO_EXERCISES;
    } finally {
      IS_FETCHING_CATALOG = false;
    }
  })();

  return CATALOG_PROMISE;
}

function normalizeCatalogExercise(item) {
  const sourceId = item.source_id || item.slug?.replace(/-/g, '_') || '';

  // Dual demonstration images:
  // 1. First priority: Check item.images from Open Exercise DB (all 873 exercises have valid API endpoints)
  const images = [];
  if (Array.isArray(item.images) && item.images.length > 0) {
    item.images.forEach((img) => {
      const url = img?.url || (typeof img === 'string' ? img : '');
      if (url) {
        if (url.startsWith('http')) images.push(url);
        else images.push(`${OEDB_API_BASE}${url}`);
      }
    });
  }

  // 2. Fallback if no item.images: Try jsDelivr free-exercise-db
  if (images.length === 0 && sourceId) {
    images.push(
      `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/${sourceId}/0.jpg`,
      `https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@main/exercises/${sourceId}/1.jpg`
    );
  }

  const rawInstructions = item.translation?.instructions || item.instructions || [];
  const instructions = translateInstructionsToArabic(rawInstructions, item);

  const rawName = item.translation?.name || item.name_ar || item.slug?.replace(/-/g, ' ') || 'تمرين تأهيلي';
  const nameAr = buildArabicExerciseTitle({
    ...item,
    name: rawName,
    name_ar: item.name_ar || item.translation?.name,
  });

  const isStretching = item.category === 'stretching';

  return {
    id: item.id || item.slug,
    slug: item.slug,
    source_id: sourceId,
    name: rawName,
    name_ar: nameAr,
    muscle_group: item.muscle_group || 'general',
    secondary_muscles: item.secondary_muscles || [],
    equipment: item.equipment || 'none',
    category: item.category || 'rehabilitation',
    mechanic: item.mechanic || 'compound',
    force: item.force || 'push',
    level: item.level || 'beginner',
    defaultReps: isStretching ? '3-4 تكرارات لكل جهة' : '10-12 تكراراً',
    defaultSets: '3 مجموعات',
    defaultHoldTime: isStretching ? 'ثبات 15-20 ثانية' : 'ثبات ثانيتين في القمة',
    defaultFrequency: 'مرتين يومياً (صباحاً ومساءً)',
    images,
    instructions,
    clinicalNotes: isStretching
      ? 'التنفس بانتظام طوال فترة الإطالة بدون اندفاع أو ارتداد حاد.'
      : 'الأداء ببطء وتحكم والتوقف فوراً عند الشعور بألم حاد في المفصل.',
  };
}

// -------------------------------------------------------------
// Ultra-Fast In-Memory Search & Filtering (Instant 1ms Execution)
// -------------------------------------------------------------
export async function fetchExercisesFromDb({
  q = '',
  muscle_group = '',
  equipment = '',
  category = '',
  level = '',
  page = 1,
  per_page = 24,
} = {}) {
  const catalog = await loadFullExerciseCatalog();

  const queryClean = (q || '').trim().toLowerCase();
  const muscleFilter = muscle_group && muscle_group !== 'all' ? muscle_group.toLowerCase() : null;
  const equipFilter = equipment && equipment !== 'all' ? equipment.toLowerCase() : null;
  const catFilter = category && category !== 'all' ? category.toLowerCase() : null;
  const levelFilter = level && level !== 'all' ? level.toLowerCase() : null;

  // Instant in-memory filter
  const filtered = catalog.filter((ex) => {
    // Muscle Filter
    if (muscleFilter) {
      const matchPrimary = ex.muscle_group?.toLowerCase() === muscleFilter;
      const matchSecondary = (ex.secondary_muscles || []).some(
        (sm) => sm.toLowerCase() === muscleFilter
      );
      if (!matchPrimary && !matchSecondary) return false;
    }

    // Equipment Filter
    if (equipFilter) {
      if (equipFilter === 'body-only' || equipFilter === 'none') {
        if (ex.equipment !== 'body-only' && ex.equipment !== 'none') return false;
      } else if (ex.equipment?.toLowerCase() !== equipFilter) {
        return false;
      }
    }

    // Category Filter
    if (catFilter && ex.category?.toLowerCase() !== catFilter) {
      return false;
    }

    // Level Filter
    if (levelFilter && ex.level?.toLowerCase() !== levelFilter) {
      return false;
    }

    // Search Query (Multi-Keyword Arabic & English)
    if (queryClean) {
      const matchName = ex.name?.toLowerCase().includes(queryClean);
      const matchNameAr = ex.name_ar?.includes(queryClean);
      const matchSlug = ex.slug?.includes(queryClean);
      const matchMuscle = translateMuscle(ex.muscle_group).includes(queryClean);
      const matchEquip = translateEquipment(ex.equipment).includes(queryClean);
      const matchInstructions = (ex.instructions || []).some((step) =>
        step.toLowerCase().includes(queryClean)
      );

      if (
        !matchName &&
        !matchNameAr &&
        !matchSlug &&
        !matchMuscle &&
        !matchEquip &&
        !matchInstructions
      ) {
        return false;
      }
    }

    return true;
  });

  const total = filtered.length;
  const startIndex = (page - 1) * per_page;
  const paginatedExercises = filtered.slice(0, page * per_page);
  const hasMore = paginatedExercises.length < total;

  return {
    success: true,
    exercises: paginatedExercises,
    total,
    page,
    per_page,
    hasMore,
    isOfflineFallback: false,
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

export function normalizeVideoUrl(rawUrl) {
  const value = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!value || /[\s\\]/.test(value)) return '';

  const absolute = /^https?:\/\//i.test(value);
  if (!absolute && !/^[^/:?#]+\.[^/:?#]+(?::\d+)?(?:[/?#]|$)/.test(value)) return '';
  const candidate = absolute ? value : `https://${value}`;
  if (!/^https?:\/\/[^/?#]+/i.test(candidate)) return '';

  try {
    const url = new URL(candidate);
    const labels = url.hostname.replace(/\.$/, '').split('.');
    if (labels.length < 2 || labels.some((label) => !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label))) return '';
    if (url.username || url.password) return '';
    return url.href;
  } catch {
    return '';
  }
}

export function getPrescriptionVideoUrl(exercise) {
  return normalizeVideoUrl(exercise.prescribedVideoUrl ?? exercise.videoUrl);
}

export function getMissingPrescriptionVideo(exercises) {
  return exercises.find((exercise) => !getPrescriptionVideoUrl(exercise));
}

export function buildExerciseYouTubeSearchUrl(exercise) {
  const queryText = `${exercise?.name || exercise?.name_ar || ''} physical therapy exercise`.trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(queryText)}`;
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
    `🌟 *برنامج التمارين التأهيلية والمنزلية (HEP)* 🌿\n` +
    `━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
    `👤 المريض: *${patientName || 'المريض'}*\n` +
    `🏥 المركز: *${centerName}*\n` +
    `👨‍⚕️ الأخصائي المعالج: *${doctorName}*\n` +
    `📅 التاريخ: *${dateStr}*\n` +
    (diagnosis ? `🩺 التشخيص / الحالة: *${diagnosis}*\n` : '') +
    `━━━━━━━━━━━━━━━━━━━━━━━━━\n\n` +
    `📋 *قائمة التمارين الموصى بها للالتزام اليومي:*\n\n`;

  exercises.forEach((ex, idx) => {
    const num = idx + 1;
    const title = ex.name_ar || ex.name;
    const muscleAr = translateMuscle(ex.muscle_group);
    const equipAr = translateEquipment(ex.equipment);
    const levelAr = translateLevel(ex.level);

    message += `*${num}️⃣ ${title}*\n`;
    message += `🎯 المنطقة المستهدفة: ${muscleAr}\n`;
    if (Array.isArray(ex.secondary_muscles) && ex.secondary_muscles.length > 0) {
      const secAr = ex.secondary_muscles.map((m) => translateMuscle(m)).join('، ');
      message += `💪 عضلات مساعدة: ${secAr}\n`;
    }
    message += `🔧 الأدوات المطلوبة: ${equipAr}\n`;
    message += `📊 المستوى: ${levelAr}\n`;
    message += `⏱️ الجرعة الحركية: *${ex.prescribedSets || ex.defaultSets || '3 مجموعات'} × ${ex.prescribedReps || ex.defaultReps || '10-12 تكراراً'}*\n`;
    if (ex.prescribedHoldTime || ex.defaultHoldTime) {
      message += `⏳ التثبيت: *${ex.prescribedHoldTime || ex.defaultHoldTime}*\n`;
    }
    message += `🔄 التكرار اليومي: *${ex.prescribedFrequency || ex.defaultFrequency || 'مرتين يومياً'}*\n`;

    if (Array.isArray(ex.instructions) && ex.instructions.length > 0) {
      message += `📝 خطوات الأداء الصحيح:\n`;
      ex.instructions.slice(0, 3).forEach((step, sIdx) => {
        message += `  ${sIdx + 1}. ${step}\n`;
      });
    }

    if (ex.prescribedNotes || ex.clinicalNotes || ex.notes) {
      message += `💡 ملاحظة الأخصائي: _${ex.prescribedNotes || ex.clinicalNotes || ex.notes}_\n`;
    }

    const videoLink = getPrescriptionVideoUrl(ex);
    if (videoLink) {
      message += `🎥 فيديو شرح التمرين:\n${videoLink}\n`;
    }

    if (Array.isArray(ex.images) && ex.images.length > 0) {
      message += `🖼️ توضيح الحركة بالصورة:\n${ex.images[0]}\n`;
    }

    message += `\n─────────────────────────\n\n`;
  });

  message +=
    `⚠️ *إرشادات السلامة العامة:* \n` +
    `• تنفس بانتظام طوال التمرين ولا تحبس نفسك أبداً.\n` +
    `• تحرك في المدى الحركي الخالي من الألم وتجنب الحركات المفاجئة.\n` +
    `• في حال حدوث أي ألم حاد أو شعور بالدوخة، توقف فوراً وتواصل مع المركز أو طبيبك المعالج.\n` +
    (generalNotes ? `\n📌 *ملاحظات خاصة من الأخصائي:*\n${generalNotes}\n` : '') +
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
