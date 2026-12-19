// The "دكتور شافي AI" mascot, drawn as on app.shafy.dev so the app and the site show the same character.
import { useEffect, useRef } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle, Ellipse, G, Image as SvgImage, Path, Rect } from 'react-native-svg';

const logo = require('../assets/shafy-logo.png');
const NAVY = '#0F2454';
const RAYS = ['M116 30 L101 21', 'M110 50 L94 50', 'M204 30 L219 21', 'M210 50 L226 50', 'M136 12 L130 0', 'M184 12 L190 0'];
const AnimatedG = Animated.createAnimatedComponent(G);

export function DoctorMascot({ size = 44, wave = false, float = false, style }) {
  const bob = useRef(new Animated.Value(0)).current;
  const hand = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!float) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(bob, { toValue: 1, duration: 2250, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(bob, { toValue: 0, duration: 2250, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [float, bob]);

  useEffect(() => {
    if (!wave) return undefined;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(hand, { toValue: -14, duration: 360, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
      Animated.timing(hand, { toValue: 8, duration: 360, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
      Animated.timing(hand, { toValue: 0, duration: 1680, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [wave, hand]);

  const height = size * (420 / 320);
  const lift = bob.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.06] });

  return (
    <Animated.View style={[{ width: size, height, transform: [{ translateY: lift }] }, style]}>
      <Svg width={size} height={height} viewBox="0 0 320 420">
        <Ellipse cx="160" cy="404" rx="90" ry="10" fill="rgba(15,36,84,.14)" />
        <G stroke={NAVY} strokeWidth="5" strokeLinecap="round">
          {RAYS.map(d => <Path key={d} d={d} />)}
        </G>
        <Path d="M131 64 V46 a29 29 0 0 1 58 0 V64 z" fill="#A42423" />
        <Path d="M143 58 V47 a17 17 0 0 1 10 -15" stroke="#ffffff" strokeOpacity=".55" strokeWidth="6" strokeLinecap="round" fill="none" />
        <Rect x="122" y="62" width="76" height="13" rx="5" fill={NAVY} />
        <Path d="M84 232 L64 280 L60 300" stroke={NAVY} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Circle cx="59" cy="306" r="13" fill="#fff" stroke={NAVY} strokeWidth="4" />
        <Rect x="132" y="326" width="15" height="58" rx="6" fill={NAVY} />
        <Rect x="174" y="326" width="15" height="58" rx="6" fill={NAVY} />
        <Path d="M112 392 a19 12 0 0 1 36 -10 l0 10z" fill={NAVY} />
        <Path d="M208 392 a19 12 0 0 0 -36 -10 l0 10z" fill={NAVY} />
        <Rect x="86" y="74" width="148" height="240" rx="30" fill={NAVY} />
        <Rect x="96" y="84" width="128" height="160" rx="20" fill="#E4F1FC" />
        <G fill="#7FA6DD">
          <Rect x="108" y="99" width="3" height="5" rx="1" />
          <Rect x="113" y="96" width="3" height="8" rx="1" />
          <Rect x="118" y="93" width="3" height="11" rx="1" />
        </G>
        <Rect x="146" y="95" width="28" height="7" rx="3.5" fill={NAVY} />
        <Rect x="196" y="94" width="16" height="9" rx="2.5" fill="none" stroke="#7FA6DD" strokeWidth="2" />
        <Rect x="198" y="96" width="10" height="5" rx="1" fill="#3FC26B" />
        <Ellipse cx="117" cy="176" rx="10" ry="6" fill="#F7B6C2" opacity=".8" />
        <Ellipse cx="203" cy="176" rx="10" ry="6" fill="#F7B6C2" opacity=".8" />
        <Path d="M122 128 q12 -8 24 -2" stroke={NAVY} strokeWidth="4.5" strokeLinecap="round" fill="none" />
        <Path d="M174 126 q12 -6 24 2" stroke={NAVY} strokeWidth="4.5" strokeLinecap="round" fill="none" />
        <Ellipse cx="135" cy="150" rx="8.5" ry="11" fill={NAVY} />
        <Ellipse cx="185" cy="150" rx="8.5" ry="11" fill={NAVY} />
        <Circle cx="138" cy="145" r="3" fill="#fff" />
        <Circle cx="188" cy="145" r="3" fill="#fff" />
        <Path d="M143 182 q17 22 34 0 z" fill={NAVY} />
        <Path d="M151 192 q9 -7 18 0 q-9 6 -18 0z" fill="#F27C8F" />
        <Path d="M80 236 q0 -18 18 -18 h124 q18 0 18 18 v74 q0 18 -18 18 h-124 q-18 0 -18 -18z" fill="#fff" stroke={NAVY} strokeWidth="4" />
        <Path d="M126 220 L160 270 L194 220z" fill={NAVY} />
        <Path d="M154 226 h12 l4 34 -10 12 -10 -12z" fill="#C0272D" />
        <Path d="M126 220 L160 274 M194 220 L160 274" stroke={NAVY} strokeWidth="4" fill="none" />
        <Path d="M126 220 L142 290" stroke="#dfe8f5" strokeWidth="3" />
        <Path d="M194 220 L178 290" stroke="#dfe8f5" strokeWidth="3" />
        <Path d="M120 222 q6 52 40 56 q34 -4 40 -56" stroke="#116EB1" strokeWidth="6" fill="none" strokeLinecap="round" />
        <Path d="M200 226 q4 30 2 44" stroke="#116EB1" strokeWidth="5" fill="none" strokeLinecap="round" />
        <Circle cx="202" cy="276" r="8" fill="#fff" stroke="#116EB1" strokeWidth="4" />
        <Circle cx="202" cy="276" r="3" fill="#38BDF8" />
        <Rect x="98" y="276" width="34" height="30" rx="6" fill="#fff" stroke={NAVY} strokeWidth="3.5" />
        <Rect x="106" y="262" width="5" height="18" rx="2" fill="#C0272D" />
        <Rect x="115" y="266" width="5" height="14" rx="2" fill="#2563EB" />
        <Rect x="176" y="288" width="54" height="34" rx="6" fill="#fff" stroke={NAVY} strokeWidth="3" />
        <Rect x="196" y="283" width="14" height="6" rx="2" fill="#2563EB" />
        <SvgImage href={logo} x="180" y="291" width="46" height="31" preserveAspectRatio="xMidYMid meet" />
        <AnimatedG origin="236, 232" rotation={hand}>
          <Path d="M236 232 L268 206 L278 170" stroke={NAVY} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Circle cx="279" cy="160" r="14" fill="#fff" stroke={NAVY} strokeWidth="4" />
        </AnimatedG>
      </Svg>
    </Animated.View>
  );
}
