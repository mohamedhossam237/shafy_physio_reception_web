// Understands the reception desk's everyday requests in Arabic, without any network.

export function normalize(value) {
  return String(value || '')
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[؟?!.,،]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const rules = [
  ['remind', /تذكير|فكر(هم|ه)? |^فكر/],
  ['feedback', /اراء|راي المرضي|تقييم|فيدباك|feedback|شكوي|الم شديد/],
  ['pending', /معلق|محتاج تاكيد|تاكيد الحجز/],
  ['income', /دخل|ايراد|خزين|فلوس|تحصيل/],
  ['report', /تقرير|تقفيل/],
  ['exercises', /تمارين|تمرين/],
  ['register', /سجل مريض|تسجيل مريض|مريض جديد|ملف جديد/],
  ['book', /^(عايز |عاوز |محتاج )?(احجز|حجز|ميعاد|موعد)( |$)/],
  ['queue', /طابور|مواعيد|منتظر|مستني|النهارده|انهارده|اليوم/],
  ['find', /^(دور|ابحث|بحث|فين|هات|رقم|ملف|بيانات)( |$)/],
];

const filler = /^(عايز|عاوز|محتاج|احجز|حجز|ميعاد|موعد|دور|ابحث|بحث|فين|هات|رقم|ملف|بيانات|عن|ل|للمريض|المريض|مريض|جديد|باسم|اسمه|اسمها|تليفون|موبايل)$/;

export function understand(question) {
  // «دور على» is a preposition, but «علي» elsewhere is the name Ali
  const clean = normalize(question).replace(/^(دور|ابحث|بحث) علي /, '$1 ');
  const found = rules.find(([, pattern]) => pattern.test(clean));
  const intent = found ? found[0] : 'find';
  const words = clean.split(' ').filter(word => !filler.test(word));
  // "لاحمد" means "for Ahmed"
  if (intent === 'book' && words[0]?.length > 3 && words[0].startsWith('ل')) words[0] = words[0].slice(1);
  const term = words.join(' ');
  return { intent: !found && (term.length < 2 || words.length > 4) ? 'other' : intent, term };
}

// True when the words say a search or booking, not when a bare phrase was guessed to be a name.
understand.explicit = question => rules.some(([, pattern]) => pattern.test(normalize(question)));
understand.normalize = normalize;
