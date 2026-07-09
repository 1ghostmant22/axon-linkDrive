import React, { useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, Animated, Easing, Dimensions, Image,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';

const { width, height } = Dimensions.get('window');

export default function SplashScreen() {
  const logoScale   = useRef(new Animated.Value(0.4)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;
  const glowScale   = useRef(new Animated.Value(0.6)).current;
  const textOpacity = useRef(new Animated.Value(0)).current;
  const textY       = useRef(new Animated.Value(20)).current;
  const dot1        = useRef(new Animated.Value(0.3)).current;
  const dot2        = useRef(new Animated.Value(0.3)).current;
  const dot3        = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    // Phase 1 : logo apparaît
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        tension: 60,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.timing(glowOpacity, {
        toValue: 0.6,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(glowScale, {
        toValue: 1,
        tension: 40,
        friction: 10,
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Phase 2 : texte apparaît
      Animated.parallel([
        Animated.timing(textOpacity, {
          toValue: 1,
          duration: 400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(textY, {
          toValue: 0,
          duration: 400,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Phase 3 : points de chargement
        const dotAnim = (dot, delay) =>
          Animated.loop(
            Animated.sequence([
              Animated.delay(delay),
              Animated.timing(dot, { toValue: 1, duration: 300, useNativeDriver: true }),
              Animated.timing(dot, { toValue: 0.3, duration: 300, useNativeDriver: true }),
              Animated.delay(600 - delay),
            ])
          );
        Animated.parallel([
          dotAnim(dot1, 0),
          dotAnim(dot2, 200),
          dotAnim(dot3, 400),
        ]).start();
      });
    });
  }, []);

  return (
    <View style={s.container}>
      <StatusBar style="light" />

      {/* Cercles déco */}
      <View style={s.circle1} />
      <View style={s.circle2} />
      <View style={s.circle3} />

      {/* Glow derrière le logo */}
      <Animated.View
        style={[
          s.glow,
          { opacity: glowOpacity, transform: [{ scale: glowScale }] },
        ]}
      />

      {/* Logo */}
      <Animated.View
        style={[
          s.logoWrap,
          { opacity: logoOpacity, transform: [{ scale: logoScale }] },
        ]}
      >
        <Image
          source={require('../../assets/logo.png')}
          style={s.logo}
          resizeMode="contain"
        />
      </Animated.View>

      {/* Texte sous le logo */}
      <Animated.View
        style={[
          s.textWrap,
          { opacity: textOpacity, transform: [{ translateY: textY }] },
        ]}
      >
        <Text style={s.tagline}>Négociez votre course à Niamey</Text>
      </Animated.View>

      {/* Points de chargement */}
      <Animated.View style={[s.dotsWrap, { opacity: textOpacity }]}>
        <Animated.View style={[s.dot, { opacity: dot1 }]} />
        <Animated.View style={[s.dot, { opacity: dot2 }]} />
        <Animated.View style={[s.dot, { opacity: dot3 }]} />
      </Animated.View>

      {/* Version */}
      <Animated.Text style={[s.version, { opacity: textOpacity }]}>
        Axon Link Drive • v1.0
      </Animated.Text>
    </View>
  );
}

const ACCENT = '#E8593C';

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#08080F',
    alignItems: 'center',
    justifyContent: 'center',
  },

  /* Cercles décoratifs */
  circle1: {
    position: 'absolute',
    width: 400, height: 400, borderRadius: 200,
    backgroundColor: `${ACCENT}08`,
    top: -100, right: -100,
  },
  circle2: {
    position: 'absolute',
    width: 300, height: 300, borderRadius: 150,
    backgroundColor: `${ACCENT}06`,
    bottom: -60, left: -80,
  },
  circle3: {
    position: 'absolute',
    width: 180, height: 180, borderRadius: 90,
    backgroundColor: `${ACCENT}04`,
    top: height * 0.2, left: -40,
  },

  /* Glow orange */
  glow: {
    position: 'absolute',
    width: 280, height: 280, borderRadius: 140,
    backgroundColor: `${ACCENT}18`,
  },

  /* Logo */
  logoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  logo: {
    width: width * 0.7,
    height: 140,
  },

  /* Texte */
  textWrap: { alignItems: 'center', marginBottom: 60 },
  tagline: {
    color: '#6B6B80',
    fontSize: 15,
    letterSpacing: 1.2,
    fontWeight: '500',
  },

  /* Dots */
  dotsWrap: {
    position: 'absolute',
    bottom: 100,
    flexDirection: 'row',
    gap: 10,
  },
  dot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: ACCENT,
  },

  /* Version */
  version: {
    position: 'absolute',
    bottom: 48,
    color: '#3A3A50',
    fontSize: 13,
    letterSpacing: 0.5,
  },
});
