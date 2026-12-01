// Full-screen launch screen shown while the signed-in account loads. It continues the
// native Android splash (same purple and logo), so start-up reads as one smooth step.
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StatusBar, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { gradient } from './ui';

const logo = require('../assets/icon.png');

function Dot({ delay }) {
  const value = useRef(new Animated.Value(0.3)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(value, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(value, { toValue: 0.3, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.delay(840 - delay),
    ]));
    loop.start();
    return () => loop.stop();
  }, [delay, value]);
  return <Animated.View style={[styles.dot, { opacity: value, transform: [{ scale: value }] }]} />;
}

export function Splash({ message = 'جاري تجهيز حسابك' }) {
  const insets = useSafeAreaInsets();
  const enter = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 550, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    const timer = setTimeout(() => setSlow(true), 7000);
    return () => { loop.stop(); clearTimeout(timer); };
  }, [enter, pulse]);

  const ringScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const ringOpacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] });
  const rise = enter.interpolate({ inputRange: [0, 1], outputRange: [18, 0] });

  return (
    <LinearGradient colors={gradient} start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }} style={styles.screen}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />
      <View style={[styles.glow, styles.glowTop]} />
      <View style={[styles.glow, styles.glowBottom]} />
      <View style={styles.center}>
        <View style={styles.logoWrap}>
          <Animated.View style={[styles.ring, { opacity: ringOpacity, transform: [{ scale: ringScale }] }]} />
          <Animated.View style={[styles.logoFrame, { opacity: enter, transform: [{ scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] }]}>
            <Image source={logo} style={styles.logo} accessibilityLabel="شافي" />
          </Animated.View>
        </View>
        <Animated.View style={[styles.copy, { opacity: enter, transform: [{ translateY: rise }] }]}>
          <Text style={styles.title}>شافي للاستقبال</Text>
          <Text style={styles.subtitle}>بوابة فريق الاستقبال لمراكز العلاج الطبيعي والتأهيل</Text>
        </Animated.View>
      </View>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 36 }]}>
        <View style={styles.dots}>
          <Dot delay={0} /><Dot delay={140} /><Dot delay={280} />
        </View>
        <Text style={styles.status} accessibilityLiveRegion="polite">
          {slow ? 'الاتصال بطيء… ما زلنا نحاول' : `${message}…`}
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  glow: { position: 'absolute', borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.07)' },
  glowTop: { width: 340, height: 340, top: -120, left: -110 },
  glowBottom: { width: 260, height: 260, bottom: -90, right: -80 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 26 },
  logoWrap: { width: 150, height: 150, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: 150, height: 150, borderRadius: 44, borderWidth: 2, borderColor: '#fff' },
  logoFrame: { padding: 7, borderRadius: 38, backgroundColor: 'rgba(255,255,255,0.18)' },
  logo: { width: 116, height: 116, borderRadius: 31 },
  copy: { alignItems: 'center', gap: 8 },
  title: { color: '#fff', fontSize: 30, lineHeight: 42, fontWeight: '800', textAlign: 'center', writingDirection: 'rtl' },
  subtitle: { color: '#e9defd', fontSize: 15, lineHeight: 23, textAlign: 'center', writingDirection: 'rtl', maxWidth: 290 },
  footer: { alignItems: 'center', gap: 12 },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: '#fff' },
  status: { color: '#e9defd', fontSize: 13, textAlign: 'center', writingDirection: 'rtl' },
});
