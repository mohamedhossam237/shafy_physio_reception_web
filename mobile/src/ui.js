import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Modal, Platform, Pressable, ScrollView,
  StyleSheet, Switch, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { format12h, getTodayString } from '../../lib/utils';
import { getQrMatrix } from '../../lib/patientPortal';

export const palette = {
  background: '#f4f2f9', surface: '#ffffff', ink: '#1e1932', muted: '#645e76',
  accent: '#643bb6', accentDark: '#3b2273', soft: '#efe8fb', border: '#e7e2f0',
  danger: '#a62047', green: '#087861', greenSoft: '#e6f5ef', amber: '#9a5b00', amberSoft: '#fff4de',
  whatsapp: '#128c4a', whatsappSoft: '#e5f6ec',
};
export const gradient = ['#4a2a8f', '#643bb6', '#8152d6'];
const shadow = Platform.select({
  ios: { shadowColor: '#2a1a52', shadowOpacity: 0.07, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } },
  default: { elevation: 2 },
});
const arabicDigits = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹';

export function Icon({ name, size = 20, color = palette.accent }) {
  return <Ionicons name={name} size={size} color={color} />;
}

export function Copy({ children, kind = 'body', style, numberOfLines }) {
  return <Text numberOfLines={numberOfLines} style={[styles.copy, styles[kind], style]}>{children}</Text>;
}

export function Row({ children, style }) {
  return <View style={[styles.row, style]}>{children}</View>;
}

export function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const toneColor = { primary: '#fff', danger: palette.danger, whatsapp: palette.whatsapp, success: palette.green, ghost: palette.accent, soft: palette.accent, light: '#fff' };

export function Action({ children, onPress, icon, tone = 'soft', disabled, busy, compact, style }) {
  const color = toneColor[tone] || palette.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.action, styles[tone], compact && styles.compact, style, (pressed || disabled) && styles.pressed,
      ]}
    >
      {busy ? <ActivityIndicator color={color} /> : icon && <Icon name={icon} size={18} color={color} />}
      <Copy kind="label" style={{ color, textAlign: 'center' }}>{children}</Copy>
    </Pressable>
  );
}

export function Badge({ children, color = palette.accent, background = palette.soft }) {
  return <Copy kind="label" style={[styles.badge, { color, backgroundColor: background }]}>{children}</Copy>;
}

// ---------------------------------------------------------------------------
// Speech-to-text (Arabic dictation). One recognizer runs at a time; the mic that
// started it owns the results and appends final phrases to its field.
// ---------------------------------------------------------------------------
let activeMic = null;

export const appendText = (prev, chunk) => {
  const base = String(prev || '').trimEnd();
  return base ? `${base} ${chunk}` : chunk;
};

export function VoiceMic({ value, onChange, lang = 'ar-EG' }) {
  const [listening, setListening] = useState(false);
  const owner = useRef({ reset: () => setListening(false) }).current;
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    valueRef.current = value;
    onChangeRef.current = onChange;
  }, [value, onChange]);

  useSpeechRecognitionEvent('result', event => {
    if (activeMic !== owner || !event.isFinal) return;
    const text = String(event.results?.[0]?.transcript || '').trim();
    if (!text) return;
    const next = appendText(valueRef.current, text);
    valueRef.current = next;
    onChangeRef.current?.(next);
  });
  useSpeechRecognitionEvent('end', () => {
    if (activeMic !== owner) return;
    activeMic = null;
    setListening(false);
  });
  useSpeechRecognitionEvent('error', event => {
    if (activeMic !== owner) return;
    if (event.error === 'no-speech' || event.error === 'aborted' || event.error === 'speech-timeout') return;
    Alert.alert(
      'الإملاء الصوتي',
      event.error === 'not-allowed'
        ? 'لم يتم السماح بالمايكروفون — فعّل الصلاحية من إعدادات الهاتف.'
        : event.error === 'network'
          ? 'الإملاء الصوتي يحتاج اتصال بالإنترنت، حاول مرة أخرى.'
          : 'تعذر تشغيل الإملاء الصوتي، حاول مرة أخرى.'
    );
  });

  useEffect(() => () => {
    if (activeMic === owner) {
      activeMic = null;
      try { ExpoSpeechRecognitionModule.abort(); } catch { /* noop */ }
    }
  }, [owner]);

  async function toggle() {
    if (listening && activeMic === owner) {
      try { ExpoSpeechRecognitionModule.stop(); } catch { /* noop */ }
      return;
    }
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('الإملاء الصوتي', 'يحتاج التطبيق صلاحية المايكروفون لاستخدام الإملاء الصوتي.');
        return;
      }
      if (activeMic && activeMic !== owner) {
        activeMic.reset();
        try { ExpoSpeechRecognitionModule.abort(); } catch { /* noop */ }
      }
      activeMic = owner;
      setListening(true);
      ExpoSpeechRecognitionModule.start({ lang, interimResults: false, continuous: true });
    } catch {
      activeMic = null;
      setListening(false);
      Alert.alert('الإملاء الصوتي', 'الإملاء الصوتي غير متاح على هذا الجهاز.');
    }
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={listening ? 'إيقاف الإملاء الصوتي' : 'إملاء صوتي'}
      accessibilityState={{ selected: listening }}
      onPress={toggle}
      hitSlop={8}
      style={({ pressed }) => [styles.mic, listening && styles.micActive, pressed && styles.pressed]}
    >
      <Icon name={listening ? 'stop' : 'mic-outline'} size={19} color={listening ? palette.danger : palette.accent} />
    </Pressable>
  );
}

export function Field({ label, value, onChange, multiline, ltr, error, keyboardType, icon, trailing: trailingProp, dictation, ...props }) {
  const trailing = dictation ? <VoiceMic value={value} onChange={onChange} /> : trailingProp;
  const [focused, setFocused] = useState(false);
  function update(text) {
    if (['number-pad', 'decimal-pad', 'phone-pad'].includes(keyboardType)) {
      text = text.replace(/[٠-٩۰-۹]/g, digit => String(arabicDigits.indexOf(digit) % 10)).replace(/٫/g, '.');
    }
    onChange?.(text);
  }
  const input = (
    <TextInput
      {...props}
      accessibilityLabel={label || props.placeholder}
      value={value == null ? '' : String(value)}
      onChangeText={update}
      onFocus={event => { setFocused(true); props.onFocus?.(event); }}
      onBlur={event => { setFocused(false); props.onBlur?.(event); }}
      keyboardType={keyboardType}
      multiline={multiline}
      placeholderTextColor={palette.muted}
      style={icon || trailing
        ? [styles.bareInput, ltr && styles.ltr, multiline && styles.multiline]
        : [styles.input, ltr && styles.ltr, multiline && styles.multiline, focused && styles.focusedInput, error && styles.errorInput]}
    />
  );
  return (
    <View style={styles.field}>
      {label && <Copy kind="label">{label}</Copy>}
      {icon || trailing ? (
        <View style={[styles.input, styles.inputRow, focused && styles.focusedInput, error && styles.errorInput]}>
          {icon && <Icon name={icon} size={20} color={focused ? palette.accent : palette.muted} />}
          {input}
          {trailing}
        </View>
      ) : input}
      {error && <Copy kind="error">{error}</Copy>}
    </View>
  );
}

export function Sheet({ title, children, close }) {
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView style={styles.sheet} edges={['top', 'bottom', 'left', 'right']}>
        <Row style={styles.sheetHeader}>
          <Copy kind="heading" style={styles.fill}>{title}</Copy>
          <Pressable accessibilityRole="button" accessibilityLabel="إغلاق" onPress={close} style={styles.close}>
            <Icon name="close" />
          </Pressable>
        </Row>
        {children}
      </SafeAreaView>
    </Modal>
  );
}

export function Choose({ label, value, options, onChange, searchable = false, disabled }) {
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState('');
  const entries = options.map(item => typeof item === 'string' ? { id: item, label: item } : item);
  const current = entries.find(item => item.id === value);
  const results = entries.filter(item => !search || String(item.label).toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <View style={styles.field}>
      <Copy kind="label">{label}</Copy>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}، ${current?.label || 'اختيار'}`}
        accessibilityState={{ disabled: !!disabled, expanded: visible }}
        disabled={disabled}
        onPress={() => { setSearch(''); setVisible(true); }}
        style={[styles.input, styles.select, disabled && styles.pressed]}
      >
        <Copy style={styles.fill}>{current?.label || 'اختيار'}</Copy>
        <Icon name="chevron-down" size={17} />
      </Pressable>
      {visible && (
        <Sheet title={label} close={() => setVisible(false)}>
          <FlatList
            data={results}
            automaticallyAdjustKeyboardInsets
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.page}
            keyExtractor={item => String(item.id)}
            ListHeaderComponent={searchable && <Field placeholder="بحث" value={search} onChange={setSearch} />}
            ListEmptyComponent={<Empty>لا توجد خيارات مطابقة</Empty>}
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: item.id === value, disabled: !!item.disabled }}
                disabled={item.disabled}
                onPress={() => { setVisible(false); onChange(item.id); }}
                style={[styles.option, item.id === value && styles.optionActive, item.disabled && styles.pressed]}
              >
                <Copy style={styles.fill}>{item.label}</Copy>
                {item.id === value && <Icon name="checkmark" />}
              </Pressable>
            )}
          />
        </Sheet>
      )}
    </View>
  );
}

function dateKey(value) {
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, '0'),
    String(value.getDate()).padStart(2, '0'),
  ].join('-');
}

export function DateField({ label = 'التاريخ', value, onChange, future, iconOnly }) {
  const date = new Date(`${value || getTodayString()}T12:00:00`);
  const minimumDate = future ? new Date(`${getTodayString()}T00:00:00`) : undefined;
  return <CalendarField iconOnly={iconOnly} label={label} mode="date" text={value} selectedDate={date} minimumDate={minimumDate} onChange={dateValue => onChange(dateKey(dateValue))} />;
}

export function TimeField({ label = 'الوقت', value, onChange }) {
  const date = new Date(`${getTodayString()}T${value || '11:00'}:00`);
  return (
    <CalendarField
      label={label} mode="time" text={format12h(value)} selectedDate={date}
      onChange={time => onChange(`${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`)}
    />
  );
}

function CalendarField({ label, mode, text, selectedDate, minimumDate, onChange, iconOnly }) {
  const [visible, setVisible] = useState(false);
  const [draft, setDraft] = useState(null);
  function open() {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: selectedDate, mode, minimumDate, is24Hour: true,
        onValueChange: (_, selected) => onChange(selected),
      });
    } else {
      setDraft(selectedDate);
      setVisible(true);
    }
  }
  return (
    <View style={iconOnly ? undefined : styles.field}>
      {iconOnly ? (
        <IconButton icon={mode === 'date' ? 'calendar-outline' : 'time-outline'} label={label} onPress={open} />
      ) : (
        <>
          <Copy kind="label">{label}</Copy>
          <Action onPress={open} icon={mode === 'date' ? 'calendar-outline' : 'time-outline'}>{text}</Action>
        </>
      )}
      {visible && (
        <Sheet title={label} close={() => setVisible(false)}>
          <Page>
            <DateTimePicker mode={mode} value={draft} display={mode === 'date' ? 'inline' : 'spinner'} minimumDate={minimumDate} onValueChange={(_, selected) => setDraft(selected)} />
            <Action tone="primary" onPress={() => { onChange(draft); setVisible(false); }}>تأكيد</Action>
          </Page>
        </Sheet>
      )}
    </View>
  );
}

export function Toggle({ label, value, onChange }) {
  return (
    <Row style={styles.toggle}>
      <Copy kind="label" style={styles.fill}>{label}</Copy>
      <Switch accessibilityLabel={label} value={!!value} onValueChange={onChange} trackColor={{ true: palette.accent }} />
    </Row>
  );
}

export function Page({ children, footer, items, renderItem, keyExtractor, refreshing = false, onRefresh, empty }) {
  if (items) {
    return (
      <FlatList
        data={items}
        renderItem={renderItem}
        keyExtractor={keyExtractor || (item => String(item.id))}
        ListHeaderComponent={<View style={styles.stack}>{children}</View>}
        ListFooterComponent={footer}
        ListEmptyComponent={empty}
        onRefresh={onRefresh}
        refreshing={refreshing}
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        contentContainerStyle={styles.page}
      />
    );
  }
  return (
    <ScrollView
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={styles.page}
    >
      {children}
    </ScrollView>
  );
}

export function Empty({ busy, children }) {
  return (
    <Card style={styles.empty}>
      {busy ? <ActivityIndicator color={palette.accent} /> : <Icon name="file-tray-outline" size={25} />}
      <Copy kind="muted" style={styles.center}>{busy ? 'جاري التحميل…' : children}</Copy>
    </Card>
  );
}

export function Feedback({ message, error }) {
  if (!message) return null;
  return <Text accessibilityLiveRegion="polite" style={[styles.feedback, error && styles.feedbackError]}>{message}</Text>;
}

export function Stat({ label, value }) {
  return (
    <Card style={styles.stat}>
      <Copy kind="muted">{label}</Copy>
      <Copy kind="heading">{value}</Copy>
    </Card>
  );
}

export function Detail({ label, value }) {
  if (value == null || value === '') return null;
  return (
    <Row style={styles.detail}>
      <Copy kind="muted" style={styles.fill}>{label}</Copy>
      <Copy kind="label" style={styles.detailValue}>{value}</Copy>
    </Row>
  );
}

export function Hero({ children, style }) {
  return (
    <LinearGradient colors={gradient} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={[styles.hero, style]}>
      {children}
    </LinearGradient>
  );
}

export function IconButton({ icon, label, onPress, color = palette.accent, background = palette.soft, badge, size = 44 }) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6}
      style={({ pressed }) => [styles.iconButton, { backgroundColor: background, width: size, height: size }, pressed && styles.pressed]}
    >
      <Icon name={icon} size={21} color={color} />
      {!!badge && <Text style={styles.dot}>{badge > 9 ? '9+' : badge}</Text>}
    </Pressable>
  );
}

export function Chips({ options, value, onChange }) {
  const scroll = useRef(null);
  return (
    <ScrollView
      ref={scroll} horizontal showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips} style={styles.chipsScroll}
      // Chips run right-to-left, so start scrolled to the right edge where the first chip is.
      onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: false })}
    >
      {options.map(option => {
        const active = option.id === value;
        return (
          <Pressable
            key={option.id} accessibilityRole="tab" accessibilityState={{ selected: active }}
            onPress={() => onChange(option.id)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>
              {option.label}{option.count != null ? `  ${option.count}` : ''}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function Avatar({ name, color = palette.accent, background = palette.soft, size = 44 }) {
  const initial = String(name || '؟').trim().charAt(0) || '؟';
  return (
    <View style={[styles.avatar, { backgroundColor: background, width: size, height: size, borderRadius: size / 2 }]}>
      <Text style={[styles.avatarText, { color }]}>{initial}</Text>
    </View>
  );
}

export function Tile({ icon, label, hint, onPress, color = palette.accent, background = palette.soft }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
      <View style={[styles.tileIcon, { backgroundColor: background }]}><Icon name={icon} size={22} color={color} /></View>
      <Copy kind="label" style={styles.center}>{label}</Copy>
      {hint ? <Copy kind="muted" style={[styles.center, styles.tileHint]}>{hint}</Copy> : null}
    </Pressable>
  );
}

export function SectionTitle({ children, action }) {
  return (
    <Row style={styles.sectionTitle}>
      <Copy kind="label" style={[styles.fill, styles.sectionText]}>{children}</Copy>
      {action}
    </Row>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, width: '100%', maxWidth: 760, alignSelf: 'center', padding: 16, gap: 12 },
  stack: { gap: 12 },
  separator: { height: 10 },
  fill: { flex: 1, minWidth: 0 },
  copy: { color: palette.ink, textAlign: 'right', writingDirection: 'rtl' },
  body: { fontSize: 15, lineHeight: 23 },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  heading: { fontSize: 19, lineHeight: 28, fontWeight: '800' },
  muted: { fontSize: 13, lineHeight: 21, color: palette.muted },
  error: { fontSize: 13, lineHeight: 21, color: palette.danger },
  center: { textAlign: 'center' },
  row: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  card: { backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, borderRadius: 20, padding: 16, gap: 10, ...shadow },
  stat: { flexGrow: 1, flexBasis: '46%', paddingVertical: 12 },
  action: { minHeight: 44, direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9 },
  soft: { backgroundColor: palette.soft },
  primary: { backgroundColor: palette.accent },
  whatsapp: { backgroundColor: palette.whatsappSoft },
  success: { backgroundColor: palette.greenSoft },
  ghost: { backgroundColor: 'transparent', borderWidth: 1, borderColor: palette.border },
  light: { backgroundColor: 'rgba(255,255,255,0.16)' },
  compact: { minHeight: 38, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10 },
  hero: { borderRadius: 24, padding: 20, gap: 8, overflow: 'hidden' },
  iconButton: { borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: -4, left: -4, minWidth: 20, height: 20, borderRadius: 10, backgroundColor: palette.danger, color: '#fff', fontSize: 11, fontWeight: '800', textAlign: 'center', lineHeight: 20, paddingHorizontal: 4, overflow: 'hidden' },
  chipsScroll: { flexGrow: 0, marginHorizontal: -16 },
  chips: { direction: 'ltr', flexDirection: 'row-reverse', gap: 8, paddingHorizontal: 16, paddingVertical: 2 },
  chip: { minHeight: 38, paddingHorizontal: 14, borderRadius: 19, backgroundColor: palette.surface, borderWidth: 1, borderColor: palette.border, justifyContent: 'center' },
  chipActive: { backgroundColor: palette.accent, borderColor: palette.accent },
  chipText: { color: palette.ink, fontSize: 13, fontWeight: '700', writingDirection: 'rtl' },
  chipTextActive: { color: '#fff' },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontSize: 18, fontWeight: '800' },
  tile: { flexGrow: 1, flexBasis: '30%', minHeight: 104, backgroundColor: palette.surface, borderRadius: 18, borderWidth: 1, borderColor: palette.border, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 10, ...shadow },
  tileIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  tileHint: { fontSize: 11, lineHeight: 15 },
  sectionTitle: { marginTop: 4, flexWrap: 'nowrap' },
  sectionText: { color: palette.muted, fontSize: 13 },
  danger: { backgroundColor: '#fceaf0' },
  pressed: { opacity: 0.48 },
  badge: { overflow: 'hidden', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-end', fontSize: 12 },
  field: { gap: 5 },
  input: { minHeight: 48, borderWidth: 1, borderColor: palette.border, backgroundColor: '#fbf9fe', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, color: palette.ink, fontSize: 16, textAlign: 'right', writingDirection: 'rtl' },
  ltr: { textAlign: 'left', writingDirection: 'ltr' },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
  errorInput: { borderColor: palette.danger },
  focusedInput: { borderColor: palette.accent, backgroundColor: palette.surface },
  inputRow: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', gap: 10, paddingVertical: 0 },
  mic: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.soft },
  micActive: { backgroundColor: '#fde7ee' },
  bareInput: { flex: 1, minHeight: 50, color: palette.ink, fontSize: 16, textAlign: 'right', writingDirection: 'rtl', paddingVertical: 10 },
  sheet: { flex: 1, backgroundColor: palette.background },
  sheetHeader: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: palette.surface, borderBottomWidth: 1, borderColor: palette.border },
  close: { height: 44, width: 44, backgroundColor: palette.soft, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  select: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', gap: 10 },
  option: { direction: 'ltr', flexDirection: 'row-reverse', minHeight: 48, alignItems: 'center', borderBottomWidth: 1, borderColor: palette.border, paddingHorizontal: 12, paddingVertical: 8 },
  optionActive: { backgroundColor: palette.soft, borderRadius: 10 },
  toggle: { justifyContent: 'space-between', minHeight: 44 },
  empty: { alignItems: 'center', padding: 20 },
  feedback: { backgroundColor: '#e8f6ef', color: palette.green, padding: 12, borderRadius: 12, textAlign: 'right', writingDirection: 'rtl' },
  feedbackError: { backgroundColor: '#fceaf0', color: palette.danger },
  detail: { justifyContent: 'space-between' },
  detailValue: { flexShrink: 1, maxWidth: '65%' },
});

// Crisp QR code drawn with plain views (no native module, no external service).
export function QrCode({ value, size = 200, style }) {
  const matrix = useMemo(() => (value ? getQrMatrix(value) : []), [value]);
  if (!matrix.length) return null;
  const n = matrix.length;
  const cell = Math.max(1, Math.floor(size / (n + 2)));
  const dim = cell * (n + 2); // one-module quiet zone on each side
  return (
    <View style={[{ width: dim, height: dim, padding: cell, backgroundColor: '#fff', borderRadius: 10 }, style]}>
      {matrix.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {row.map((on, c) => (
            <View key={c} style={{ width: cell, height: cell, backgroundColor: on ? '#000' : '#fff' }} />
          ))}
        </View>
      ))}
    </View>
  );
}

// Secondary actions and details stay folded until asked for.
export function More({ title = 'المزيد', children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <View style={{ gap: 10 }}>
      <Action compact tone="ghost" icon={open ? 'chevron-up' : 'chevron-down'} onPress={() => setOpen(value => !value)}>{title}</Action>
      {open ? children : null}
    </View>
  );
}
