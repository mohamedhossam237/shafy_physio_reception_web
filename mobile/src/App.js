import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Image, Linking, Pressable, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../../context/AuthContext';
import { useLogin } from '../../lib/reception/useLogin';
import { notify } from '../../lib/receptionPlatform';
import { useCenterNutrition } from '../../lib/useCenterNutrition';
import { Dashboard, Schedule, Notifications } from './appointments';
import { Booking, Patients, PatientRegistration } from './patients';
import { DailyReport, Treasury, Team } from './operations';
import { Exercises } from './exercises';
import { Nutrition } from './nutrition';
import { sendTestNotification, useBookingAlerts } from './notifications';
import { AssistantButton } from './assistant';
import { Splash } from './splash';
import { APP_VERSION, checkForAppUpdate } from './updates';
import {
  Action, Avatar, Card, Copy, Empty, Feedback, Field, Hero, Icon, IconButton, Page, Row, SectionTitle, Sheet, Tile, palette,
} from './ui';

const homeRoute = { path: '/', query: {} };
const sections = [
  { path: '/', label: 'الرئيسية', icon: 'home-outline', activeIcon: 'home', Screen: Dashboard },
  { path: '/appointments', label: 'المواعيد', icon: 'calendar-outline', activeIcon: 'calendar', Screen: Schedule },
  { path: '/appointments/new', label: 'حجز جديد', icon: 'add-circle-outline', Screen: Booking, hint: 'جلسة أو باقة أو خدمة' },
  { path: '/patients', label: 'المرضى', icon: 'people-outline', activeIcon: 'people', Screen: Patients },
  { path: '/patients/new', label: 'تسجيل مريض', icon: 'person-add-outline', Screen: PatientRegistration, hint: 'ملف علاجي جديد' },
  { path: '/notifications', label: 'الحجوزات المعلقة', icon: 'notifications-outline', Screen: Notifications, hint: 'تأكيد وإشعار واتساب' },
  { path: '/exercises', label: 'مكتبة التمارين', icon: 'fitness-outline', Screen: Exercises, hint: 'برنامج منزلي' },
  { path: '/nutrition', label: 'التغذية وإدارة الوزن', icon: 'nutrition-outline', Screen: Nutrition, hint: 'مكتبة الأغذية وحساب الحصص' },
  { path: '/daily-setup', label: 'التقرير اليومي', icon: 'clipboard-outline', Screen: DailyReport, hint: 'ملخص وطباعة' },
  { path: '/doctors', label: 'الفريق والموارد', icon: 'medkit-outline', Screen: Team, hint: 'الحضور والغرف' },
  { path: '/treasury', label: 'الخزينة', icon: 'wallet-outline', Screen: Treasury, hint: 'الحركات المالية' },
];
const byPath = Object.fromEntries(sections.map(section => [section.path, section]));
const tabs = [byPath['/'], byPath['/appointments'], { path: '/appointments/new', fab: true }, byPath['/patients'], { label: 'المزيد', icon: 'grid-outline', activeIcon: 'grid', more: true }];
const managementPaths = ['/exercises', '/nutrition', '/daily-setup', '/doctors', '/treasury'];
const nutritionMessages = {
  loading: 'جاري التحقق من خدمات المركز…',
  unavailable: 'تعذّر التحقق من تفعيل الخدمة. تحقق من اتصالك بالإنترنت.',
  disabled: 'خدمة التغذية وإدارة الوزن غير مفعّلة لهذا المركز.',
};
const logo = require('../assets/icon.png');

const loginFeatures = [
  { icon: 'calendar-outline', label: 'الحجوزات' },
  { icon: 'logo-whatsapp', label: 'واتساب' },
  { icon: 'notifications-outline', label: 'التنبيهات' },
];

function Login({ router }) {
  const login = useLogin(router);
  const [passwordRef, setPasswordRef] = useState(null);
  return (
    <ScrollView
      style={styles.loginScreen}
      contentContainerStyle={styles.loginContent}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
    >
      <Hero style={styles.loginHero}>
        <View style={styles.loginGlowLarge} />
        <View style={styles.loginGlowSmall} />
        <View style={styles.loginLogoFrame}>
          <Image source={logo} style={styles.loginLogo} accessibilityLabel="شافي" />
        </View>
        <Copy kind="heading" style={styles.heroHeadline}>شافي للاستقبال</Copy>
        <Copy style={styles.heroSubhead}>بوابة فريق الاستقبال لمراكز العلاج الطبيعي والتأهيل</Copy>
        <Row style={styles.featureRow}>
          {loginFeatures.map(feature => (
            <View key={feature.label} style={styles.featurePill}>
              <Icon name={feature.icon} size={15} color="#fff" />
              <Copy kind="label" style={styles.featureText}>{feature.label}</Copy>
            </View>
          ))}
        </Row>
      </Hero>
      <Card style={styles.loginCard}>
        <View style={styles.loginIntro}>
          <Copy kind="heading" style={styles.loginTitle}>مرحباً بعودتك 👋</Copy>
          <Copy kind="muted">سجّل الدخول بحساب الاستقبال نفسه المستخدم في بوابة شافي.</Copy>
        </View>
        <Feedback message={login.localError || login.authError} error />
        <Field
          label="البريد الإلكتروني" placeholder="name@center.com" icon="mail-outline"
          value={login.email} onChange={login.setEmail}
          autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress"
          returnKeyType="next" onSubmitEditing={() => passwordRef?.focus()} ltr
        />
        <Field
          ref={setPasswordRef}
          label="كلمة المرور" placeholder="••••••••" icon="lock-closed-outline"
          value={login.password} onChange={login.setPassword}
          autoCapitalize="none" autoComplete="current-password" textContentType="password"
          secureTextEntry={!login.showPw} returnKeyType="go" onSubmitEditing={() => login.handleSubmit()} ltr
          trailing={(
            <Pressable
              accessibilityRole="button" accessibilityLabel={login.showPw ? 'إخفاء كلمة المرور' : 'عرض كلمة المرور'}
              onPress={() => login.setShowPw(!login.showPw)} hitSlop={10} style={styles.eye}
            >
              <Icon name={login.showPw ? 'eye-off-outline' : 'eye-outline'} size={21} color={palette.muted} />
            </Pressable>
          )}
        />
        <Action tone="primary" icon="log-in-outline" busy={login.loading} onPress={() => login.handleSubmit()} style={styles.loginButton}>
          تسجيل الدخول
        </Action>
        <Row style={styles.secureNote}>
          <Icon name="shield-checkmark-outline" size={16} color={palette.green} />
          <Copy kind="muted" style={styles.secureText}>اتصال آمن بحساب مركزك على شافي</Copy>
        </Row>
      </Card>
      <Copy kind="muted" style={styles.loginFooter}>شافي · بوابة الاستقبال · الإصدار {APP_VERSION}</Copy>
    </ScrollView>
  );
}

function timeAgo(at) {
  const minutes = Math.max(0, Math.round((Date.now() - at) / 60000));
  if (minutes < 1) return 'الآن';
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  return `منذ ${Math.round(minutes / 60)} ساعة`;
}

function Reception() {
  const { user, profile, centerId, centerName, centerDoctors, loading, logout } = useAuth();
  const nutritionAccess = useCenterNutrition(profile && !loading ? user?.uid : null, centerId);
  const [stack, setStack] = useState([homeRoute]);
  const [menu, setMenu] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [update, setUpdate] = useState(null);
  useEffect(() => {
    let active = true;
    checkForAppUpdate().then(found => { if (active) setUpdate(found); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const openUpdate = useCallback(() => {
    if (!update?.url) return;
    Linking.openURL(update.url).catch(() => notify('تعذّر فتح رابط التحديث. حاول مرة أخرى.'));
  }, [update]);
  const route = stack[stack.length - 1];
  const selected = byPath[route.path] || sections[0];
  const hasBack = stack.length > 1;
  const back = useCallback(() => setStack(current => current.length > 1 ? current.slice(0, -1) : current), []);
  const router = useMemo(() => ({
    query: route.query,
    push: (path, query = {}) => setStack(current => {
      const prior = current[current.length - 2];
      if (!Object.keys(query).length && prior?.path === path) return current.slice(0, -1);
      return [...current, { path, query }];
    }),
    replace: (path, query = {}) => setStack(current => (
      current.length === 1 && current[0].path === path && !Object.keys(query).length
        ? current : [{ path, query }]
    )),
    back,
  }), [route.query, back]);

  const openSection = useCallback(path => {
    setMenu(false);
    setAlertsOpen(false);
    setStack(path === '/' ? [homeRoute] : [homeRoute, { path, query: {} }]);
  }, []);

  const alerts = useBookingAlerts({
    user: profile ? user : null,
    selfName: profile?.name_ar || profile?.name || 'موظف الاستقبال',
    centerId,
    centerDoctors,
    onOpen: openSection,
  });

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!profile || !hasBack) return false;
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back, hasBack, profile]);

  if (loading && !profile) return <Page><Empty busy /></Page>;
  if (!user || !profile) return <Login router={router} />;

  const { Screen } = selected;
  function selectTab(path) {
    if (path === route.path && !Object.keys(route.query).length) return;
    openSection(path);
  }
  const staffName = profile.name_ar || profile.name || 'موظف الاستقبال';

  return (
    <>
      <Row style={styles.header}>
        {hasBack ? (
          <IconButton icon="arrow-forward" label="رجوع" onPress={back} />
        ) : (
          <Image source={logo} style={styles.headerLogo} accessibilityIgnoresInvertColors />
        )}
        <View style={styles.heading}>
          <Copy kind="heading" style={styles.headingText}>{selected.label}</Copy>
          <Copy kind="muted" style={styles.headingSub}>{centerName}</Copy>
        </View>
        {update && (
          <IconButton icon="cloud-download-outline" label={"تحديث التطبيق إلى " + update.version} onPress={openUpdate} />
        )}
        <IconButton
          icon={alerts.unread ? 'notifications' : 'notifications-outline'}
          label={alerts.unread ? `التنبيهات، ${alerts.unread} جديد` : 'التنبيهات'}
          badge={alerts.unread}
          onPress={() => { setAlertsOpen(true); alerts.markRead(); }}
        />
      </Row>
      <View style={styles.content}>
        {route.path === '/nutrition' && nutritionAccess !== 'enabled'
          ? <Page><Empty>{nutritionMessages[nutritionAccess]}</Empty></Page>
          : <Screen key={`${route.path}:${stack.length}:${route.path === '/nutrition' ? centerId : ''}`} router={router} />}
      </View>
      {!hasBack && <AssistantButton router={router} />}
      <View style={styles.tabs} accessibilityLabel="أقسام شافي">
        {tabs.map(tab => {
          if (tab.fab) {
            return (
              <View key="fab" style={styles.tab}>
                <Pressable
                  accessibilityRole="button" accessibilityLabel="حجز جديد"
                  onPress={() => selectTab(tab.path)}
                  style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
                >
                  <Icon name="add" size={30} color="#fff" />
                </Pressable>
              </View>
            );
          }
          const active = tab.more ? menu || !tabs.some(item => item.path === route.path) : route.path === tab.path;
          return (
            <Pressable
              key={tab.label}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={tab.more ? () => setMenu(true) : () => selectTab(tab.path)}
              style={styles.tab}
            >
              <View style={[styles.tabPill, active && styles.activePill]}>
                <Icon name={active ? tab.activeIcon : tab.icon} size={21} color={active ? palette.accent : palette.muted} />
              </View>
              <Copy kind="label" style={[styles.tabLabel, active && styles.activeLabel]}>{tab.label}</Copy>
            </Pressable>
          );
        })}
      </View>
      {menu && (
        <Sheet title="أقسام شافي" close={() => setMenu(false)}>
          <Page>
            {update && (
              <Action tone="primary" icon="cloud-download-outline" onPress={openUpdate}>تحديث التطبيق إلى الإصدار {update.version}</Action>
            )}
            <Card>
              <Row style={styles.profileRow}>
                <Avatar name={staffName} size={52} />
                <View style={styles.heading}>
                  <Copy kind="heading">{staffName}</Copy>
                  <Copy kind="muted">{[profile.assignedDesk, centerName].filter(Boolean).join(' · ')}</Copy>
                </View>
              </Row>
            </Card>
            <SectionTitle>العمليات اليومية</SectionTitle>
            <Row style={styles.tiles}>
              {['/appointments/new', '/patients/new', '/notifications'].map(path => (
                <Tile key={path} icon={byPath[path].icon} label={byPath[path].label} hint={byPath[path].hint} onPress={() => openSection(path)} />
              ))}
            </Row>
            <SectionTitle>الإدارة والمتابعة</SectionTitle>
            <Row style={styles.tiles}>
              {managementPaths.filter(path => path !== '/nutrition' || nutritionAccess === 'enabled').map(path => (
                <Tile key={path} icon={byPath[path].icon} label={byPath[path].label} hint={byPath[path].hint} onPress={() => openSection(path)} />
              ))}
            </Row>
            <Action tone="danger" icon="log-out-outline" onPress={async () => {
              setMenu(false);
              try { await logout(); router.replace('/'); } catch { notify('تعذّر تسجيل الخروج. حاول مرة أخرى.'); }
            }}>تسجيل الخروج</Action>
          </Page>
        </Sheet>
      )}
      {alertsOpen && (
        <Sheet title="التنبيهات" close={() => setAlertsOpen(false)}>
          <Page
            items={alerts.alerts}
            keyExtractor={item => item.key}
            empty={<Empty>لا توجد تنبيهات جديدة. تصلك هنا وعلى الهاتف الحجوزات والإلغاءات وآراء المرضى طالما التطبيق مفتوح أو في الخلفية.</Empty>}
            renderItem={({ item }) => (
              <Pressable accessibilityRole="button" onPress={() => openSection(item.path)}>
                <Card>
                  <Row style={styles.alertRow}>
                    <View style={[styles.alertIcon, item.kind === 'cancelled' && styles.alertIconDanger]}>
                      <Icon name={item.kind === 'cancelled' ? 'close-circle-outline' : item.kind === 'feedback' ? 'chatbubble-ellipses-outline' : 'calendar-outline'} color={item.kind === 'cancelled' ? palette.danger : palette.accent} />
                    </View>
                    <View style={styles.heading}>
                      <Copy kind="label">{item.title}</Copy>
                      <Copy kind="muted">{item.body}</Copy>
                    </View>
                    <Copy kind="muted" style={styles.alertTime}>{timeAgo(item.at)}</Copy>
                  </Row>
                </Card>
              </Pressable>
            )}
          >
            <Row>
              <Action compact icon="notifications-outline" onPress={() => openSection('/notifications')}>الحجوزات المعلقة</Action>
              {alerts.alerts.length > 0 && <Action compact tone="ghost" icon="trash-outline" onPress={alerts.clear}>مسح التنبيهات</Action>}
              <Action compact tone="ghost" icon="volume-high-outline" onPress={async () => {
                if (!await sendTestNotification()) Linking.openSettings();
              }}>تنبيه تجريبي</Action>
            </Row>
            {!alerts.allowed && (
              <Action tone="danger" icon="settings-outline" onPress={() => Linking.openSettings()}>الإشعارات مقفولة — فعّلها من إعدادات الموبايل</Action>
            )}
          </Page>
        </Sheet>
      )}
    </>
  );
}

function Root() {
  const { user, profile, loading } = useAuth();
  // While the session or account is loading, show the full-screen launch screen
  // (it continues the purple native splash) instead of an empty loading card.
  if (loading && !profile) return <Splash message={user ? 'جاري تحميل بيانات المركز' : 'جاري تجهيز التطبيق'} />;
  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="dark-content" backgroundColor={palette.surface} />
      <Reception />
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider><Root /></AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.surface },
  content: { flex: 1, backgroundColor: palette.background },
  heroHeadline: { color: '#fff', fontSize: 30, lineHeight: 42, textAlign: 'center' },
  heroSubhead: { color: '#ece3ff', textAlign: 'center', maxWidth: 300 },
  loginScreen: { flex: 1, backgroundColor: palette.background },
  loginContent: { flexGrow: 1, paddingBottom: 24 },
  loginHero: { alignItems: 'center', borderRadius: 0, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, paddingTop: 36, paddingBottom: 72, paddingHorizontal: 24, gap: 10 },
  loginGlowLarge: { position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: 'rgba(255,255,255,0.07)', top: -90, left: -80 },
  loginGlowSmall: { position: 'absolute', width: 150, height: 150, borderRadius: 75, backgroundColor: 'rgba(255,255,255,0.06)', bottom: -40, right: -30 },
  loginLogoFrame: { padding: 6, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.18)', marginBottom: 6 },
  loginLogo: { width: 88, height: 88, borderRadius: 24 },
  featureRow: { justifyContent: 'center', marginTop: 6 },
  featurePill: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  featureText: { color: '#fff', fontSize: 12, lineHeight: 17 },
  loginCard: { marginTop: -48, marginHorizontal: 16, width: undefined, maxWidth: 520, alignSelf: 'stretch', padding: 20, gap: 16, borderRadius: 26 },
  loginIntro: { gap: 2 },
  loginTitle: { fontSize: 22, lineHeight: 32 },
  eye: { padding: 4 },
  loginButton: { minHeight: 52, borderRadius: 14, marginTop: 4 },
  secureNote: { justifyContent: 'center', gap: 6 },
  secureText: { fontSize: 12 },
  loginFooter: { textAlign: 'center', fontSize: 12, marginTop: 20 },
  header: { flexWrap: 'nowrap', paddingHorizontal: 16, paddingVertical: 10, backgroundColor: palette.surface, borderBottomWidth: 1, borderColor: palette.border, gap: 12 },
  headerLogo: { width: 44, height: 44, borderRadius: 12 },
  heading: { flex: 1, minWidth: 0 },
  headingText: { fontSize: 18, lineHeight: 26 },
  headingSub: { fontSize: 12, lineHeight: 18 },
  tabs: { direction: 'ltr', flexDirection: 'row-reverse', alignItems: 'flex-end', backgroundColor: palette.surface, borderTopWidth: 1, borderColor: palette.border, paddingHorizontal: 6, paddingTop: 6, paddingBottom: 6 },
  tab: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabPill: { width: 56, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  activePill: { backgroundColor: palette.soft },
  tabLabel: { fontSize: 11, lineHeight: 16, color: palette.muted, textAlign: 'center' },
  activeLabel: { color: palette.accent },
  fab: { width: 58, height: 58, borderRadius: 29, backgroundColor: palette.accent, alignItems: 'center', justifyContent: 'center', marginTop: -26, borderWidth: 4, borderColor: palette.surface, elevation: 6, shadowColor: palette.accent, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  fabPressed: { transform: [{ scale: 0.94 }] },
  profileRow: { flexWrap: 'nowrap', gap: 12 },
  tiles: { gap: 10 },
  alertRow: { flexWrap: 'nowrap', alignItems: 'flex-start', gap: 10 },
  alertIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: palette.soft, alignItems: 'center', justifyContent: 'center' },
  alertIconDanger: { backgroundColor: '#fceaf0' },
  alertTime: { fontSize: 11 },
});
