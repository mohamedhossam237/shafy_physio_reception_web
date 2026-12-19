// The Shafy Doctor AI helper of the reception desk. Everyday requests are understood on the
// phone and answered with the center's own data; anything else goes to the reception site's
// AI route. Nothing is saved or sent without the receptionist tapping a button.
import { useRef, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Linking, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useDashboard } from '../../lib/reception/useDashboard';
import { usePatients } from '../../lib/reception/usePatients';
import { PATIENT_PORTAL_BASE_URL } from '../../lib/patientPortal';
import { format12h, formatCurrency, normalizePhoneForWhatsApp } from '../../lib/utils';
import { openWhatsApp } from '../../lib/receptionPlatform';
import { HIGH_PAIN } from '../../lib/patientFeedback';
import { usePatientFeedback } from './feedback';
import { understand } from './assistantIntents';
import { Action, Chips, Copy, Icon, IconButton, Row, VoiceMic, palette } from './ui';

const avatar = require('../assets/shafy-doctor-ai.png');

const quick = [
  { id: 'طابور النهارده', label: 'طابور النهارده' },
  { id: 'الحجوزات المعلقة', label: 'المعلقة' },
  { id: 'تذكير المنتظرين', label: 'تذكير المنتظرين' },
  { id: 'آراء المرضى', label: 'آراء المرضى' },
  { id: 'دخل النهارده', label: 'دخل النهارده' },
];

export function AssistantButton({ router }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel="مساعد شافي الذكي" onPress={() => setOpen(true)} style={styles.fab}>
        <Image source={avatar} style={styles.fabImage} resizeMode="contain" />
      </Pressable>
      {open && <Assistant router={router} close={() => setOpen(false)} />}
    </>
  );
}

function Assistant({ router, close }) {
  const { user, profile } = useAuth();
  const d = useDashboard({ allowWhatsAppFallback: true });
  const p = usePatients();
  const feedback = usePatientFeedback();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([]);
  const counter = useRef(0);
  const scroller = useRef(null);
  const name = profile?.name_ar || profile?.name || '';

  const go = (path, query) => () => { close(); router.push(path, query); };
  const add = (message) => setMessages(current => [...current, { id: ++counter.current, ...message }].slice(-40));

  const call = phone => () => Linking.openURL(`tel:${phone}`).catch(() => {});
  const whatsapp = (phone, message) => () => openWhatsApp(normalizePhoneForWhatsApp(phone), message).catch(() => {});

  function answer(question) {
    const { intent, term } = understand(question);
    if (d.loading && ['pending', 'queue', 'remind', 'income'].includes(intent)) return { reply: 'لسه بحمّل بيانات النهارده، جرّب تاني بعد لحظة.' };
    const today = d.filteredAppointments || [];
    const open = today.filter(a => !['completed', 'cancelled', 'in_progress', 'no_show'].includes(a.status));
    if (intent === 'pending') return { reply: d.stats.pending ? `عندك ${d.stats.pending} حجز محتاج تأكيد.` : 'مفيش حجوزات معلقة دلوقتي.', actions: [{ label: 'افتح المعلقة', run: go('/notifications') }] };
    if (intent === 'queue') {
      return {
        reply: today.length ? `النهارده ${d.stats.total} موعد، منهم ${d.stats.waiting} في الانتظار أو داخل الجلسة و${d.stats.completed} خلصوا.` : 'مفيش مواعيد مسجلة النهارده.',
        lines: open.slice(0, 6).map(a => `${format12h(a.time)} · ${a.patientName || 'مريض'}${a.doctorName ? ` · ${a.doctorName}` : ''}`),
        actions: [{ label: 'افتح المواعيد', run: go('/appointments') }],
      };
    }
    if (intent === 'remind') {
      return {
        reply: open.length ? 'اضغط على اسم المريض علشان تبعت له التذكير.' : 'مفيش مرضى مستنيين تذكير النهارده.',
        actions: open.slice(0, 8).map(a => ({ label: `${a.patientName || 'مريض'} · ${format12h(a.time)}`, icon: 'logo-whatsapp', run: () => d.handleSendWhatsAppManual(a) })),
      };
    }
    if (intent === 'feedback') {
      return {
        reply: feedback.length ? 'آخر اللي المرضى بعتوه من كود الـ QR:' : 'لسه مفيش آراء من المرضى.',
        lines: feedback.slice(0, 5).map(f => `${f.name}${f.pain !== null ? ` · ألم ${f.pain}/10` : ''}${f.note ? ` · ${f.note}` : ''}`),
        actions: feedback.filter(f => f.pain >= HIGH_PAIN && f.phone).slice(0, 3).map(f => ({ label: `اتصل بـ ${f.name}`, icon: 'call-outline', run: call(f.phone) })),
      };
    }
    if (intent === 'income') return { reply: `قيمة حجوزات النهارده ${formatCurrency(d.stats.income)}.`, actions: [{ label: 'افتح الخزينة', run: go('/treasury') }] };
    if (intent === 'register') return { reply: 'هفتح لك نموذج تسجيل مريض جديد.', actions: [{ label: 'تسجيل مريض', run: go('/patients/new') }] };
    if (intent === 'report') return { reply: 'التقرير اليومي جاهز للمراجعة والطباعة.', actions: [{ label: 'افتح التقرير', run: go('/daily-setup') }] };
    if (intent === 'exercises') return { reply: 'دي مكتبة التمارين المنزلية.', actions: [{ label: 'افتح التمارين', run: go('/exercises') }] };
    if ((intent === 'find' || intent === 'book') && term) {
      if (p.loading) return { reply: 'لسه بحمّل ملفات المرضى، جرّب تاني بعد لحظة.' };
      const digits = term.replace(/\D/g, '');
      const matches = p.patients.filter(item => {
        const label = understand.normalize(item.name || item.patientName || '');
        return label.includes(term) || (digits.length >= 4 && String(item.phone || '').includes(digits));
      }).slice(0, 4);
      if (matches.length) {
        return {
          reply: intent === 'book' ? 'اختار المريض علشان أفتح الحجز باسمه:' : `لقيت ${matches.length}:`,
          actions: matches.flatMap(item => {
            const label = item.name || item.patientName || 'مريض';
            const book = { label: `حجز لـ ${label}`, icon: 'calendar-outline', run: go('/appointments/new', { patientId: item.id }) };
            if (intent === 'book' || !item.phone) return [book];
            return [book,
              { label: `اتصال بـ ${label}`, icon: 'call-outline', run: call(item.phone) },
              { label: `واتساب ${label}`, icon: 'logo-whatsapp', run: whatsapp(item.phone, `مرحباً ${label} 👋`) }];
          }),
        };
      }
      // an unrecognised sentence is not a name, let the AI route try it
      if (!understand.explicit(question)) return null;
      return { reply: `مفيش ملف باسم «${term}».`, actions: [{ label: 'تسجيل مريض جديد', run: go('/patients/new') }, { label: 'حجز جديد', run: go('/appointments/new') }] };
    }
    if (intent === 'book') return { reply: 'هفتح لك حجز جديد.', actions: [{ label: 'حجز جديد', run: go('/appointments/new') }] };
    return null;
  }

  async function askAi(question) {
    const token = await user.getIdToken();
    const response = await fetch(`${PATIENT_PORTAL_BASE_URL}/api/reception/assistant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ question }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.reply) throw new Error(data.error || 'unavailable');
    return data.reply;
  }

  async function send(value) {
    const question = String(value || '').trim();
    if (!question || busy) return;
    setText('');
    const local = answer(question);
    add({ mine: true, reply: question });
    if (local) return add(local);
    setBusy(true);
    try {
      add({ reply: await askAi(question) });
    } catch {
      add({ reply: 'ما قدرتش أفهم الطلب ده. جرّب مثلاً: «احجز لأحمد»، «دور على 0101…»، «طابور النهارده»، «آراء المرضى».' });
    } finally {
      setBusy(false);
    }
  }

  const welcome = {
    id: 'welcome',
    reply: `أهلاً${name ? ` ${name}` : ''} 👋 أنا Shafy Doctor AI. قولّي محتاج إيه: أحجز لمريض، أدور على ملف، أو أوريك طابور النهارده.`,
  };

  return (
    <Modal visible animationType="slide" onRequestClose={close}>
      <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
        <Row style={styles.header}>
          <Image source={avatar} style={styles.headerAvatar} resizeMode="cover" />
          <View style={styles.fill}>
            <Copy kind="heading">Shafy Doctor AI</Copy>
            <Copy kind="muted">{busy ? 'بيكتب…' : 'مساعد الاستقبال'}</Copy>
          </View>
          <IconButton icon="close" label="إغلاق المساعد" onPress={close} />
        </Row>
        <KeyboardAvoidingView style={styles.fill} behavior="padding">
          <ScrollView
            ref={scroller}
            style={styles.fill}
            contentContainerStyle={styles.thread}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scroller.current?.scrollToEnd({ animated: true })}
          >
            {[welcome, ...messages].map(message => (message.mine ? (
              <View key={message.id} style={[styles.bubble, styles.mine]}>
                <Copy style={styles.mineText}>{message.reply}</Copy>
              </View>
            ) : (
              <View key={message.id} style={styles.botRow}>
                <Image source={avatar} style={styles.botAvatar} resizeMode="cover" />
                <View style={[styles.bubble, styles.bot]}>
                  <Copy>{message.reply}</Copy>
                  {message.lines?.map((line, index) => <Copy key={index} style={styles.line}>{line}</Copy>)}
                  {message.actions?.map((action, index) => <Action key={index} compact icon={action.icon} onPress={action.run}>{action.label}</Action>)}
                </View>
              </View>
            )))}
            {busy && (
              <View style={styles.botRow}>
                <Image source={avatar} style={styles.botAvatar} resizeMode="cover" />
                <View style={[styles.bubble, styles.bot]}><ActivityIndicator color={palette.accent} /></View>
              </View>
            )}
          </ScrollView>
          {d.toastMsg ? <Copy kind="muted" style={styles.toast}>{d.toastMsg}</Copy> : null}
          <View style={styles.quick}>
            <Chips options={quick} value="" onChange={send} />
          </View>
          <View style={styles.composer}>
            <Pressable
              accessibilityRole="button" accessibilityLabel="إرسال" accessibilityState={{ disabled: !text.trim() || busy }}
              disabled={!text.trim() || busy} onPress={() => send(text)}
              style={[styles.send, (!text.trim() || busy) && styles.sendOff]}
            >
              <View style={styles.sendIcon}><Icon name="send" size={20} color="#fff" /></View>
            </Pressable>
            <View style={styles.inputBox}>
              <TextInput
                accessibilityLabel="اكتب طلبك" placeholder="اكتب طلبك…" placeholderTextColor={palette.muted}
                value={text} onChangeText={setText} onSubmitEditing={() => send(text)}
                returnKeyType="send" style={styles.input}
              />
              <VoiceMic value={text} onChange={setText} />
            </View>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute', left: 14, bottom: 96, width: 62, height: 62, borderRadius: 31,
    backgroundColor: '#ebf6fd', overflow: 'hidden', borderWidth: 2, borderColor: palette.accent, alignItems: 'center',
    justifyContent: 'center', elevation: 6, zIndex: 10,
  },
  fabImage: { width: 58, height: 58 },
  fill: { flex: 1 },
  screen: { flex: 1, backgroundColor: palette.background },
  header: { flexWrap: 'nowrap', gap: 10, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: palette.surface, borderBottomWidth: 1, borderColor: palette.border },
  headerAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#ebf6fd' },
  // direction is fixed so the assistant stays on the right and the receptionist on the left
  thread: { direction: 'ltr', padding: 14, gap: 10, flexGrow: 1, justifyContent: 'flex-end' },
  botRow: { flexDirection: 'row-reverse', alignItems: 'flex-end', gap: 6 },
  botAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: '#ebf6fd' },
  bubble: { borderRadius: 18, paddingHorizontal: 13, paddingVertical: 9, gap: 6 },
  bot: { flexShrink: 1, maxWidth: '84%', backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderBottomRightRadius: 4 },
  mine: { alignSelf: 'flex-start', maxWidth: '82%', backgroundColor: palette.accent, borderBottomLeftRadius: 4 },
  mineText: { color: '#fff' },
  line: { fontSize: 14, color: palette.muted },
  toast: { paddingHorizontal: 16, paddingBottom: 4 },
  quick: { paddingBottom: 6 },
  composer: { direction: 'ltr', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: palette.surface, borderTopWidth: 1, borderColor: palette.border },
  inputBox: { flex: 1, flexDirection: 'row-reverse', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: palette.border, borderRadius: 24, paddingHorizontal: 12, backgroundColor: '#fbf9fe' },
  input: { flex: 1, minHeight: 46, color: palette.ink, fontSize: 16, textAlign: 'right', writingDirection: 'rtl' },
  send: { width: 46, height: 46, borderRadius: 23, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center' },
  sendOff: { opacity: 0.4 },
  sendIcon: { transform: [{ scaleX: -1 }] },
});
