import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, FlatList,
  Dimensions, Image, Animated, StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { f } from '../../theme/fonts';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width, height } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    emoji: null,
    logo: true,
    title: 'Bienvenue sur\nAxon Link Drive',
    desc: 'La première app de transport avec négociation de prix à Niamey, Niger.',
    accent: '#E8593C',
  },
  {
    id: '2',
    emoji: '💰',
    title: 'Négociez\nvotre prix',
    desc: 'Proposez un budget, recevez des offres de chauffeurs et choisissez le meilleur.',
    accent: '#F5A623',
  },
  {
    id: '3',
    emoji: '📍',
    title: 'Suivi GPS\nen temps réel',
    desc: 'Suivez votre chauffeur sur la carte et partagez votre position avec vos proches.',
    accent: '#3B8BD4',
  },
  {
    id: '4',
    emoji: '⭐',
    title: 'Communauté\nde confiance',
    desc: 'Notez les chauffeurs, consultez le classement et voyagez en toute sérénité.',
    accent: '#22C55E',
  },
];

export default function OnboardingScreen({ onComplete }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef(null);
  const fadeAnim    = useRef(new Animated.Value(0)).current;
  const slideAnim   = useRef(new Animated.Value(30)).current;
  const scaleAnim   = useRef(new Animated.Value(0.85)).current;
  const btnScale    = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 60, friction: 10, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, tension: 60, friction: 10, useNativeDriver: true }),
    ]).start();
  }, []);

  const animateIn = () => {
    fadeAnim.setValue(0);
    slideAnim.setValue(30);
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.spring(slideAnim, { toValue: 0, tension: 80, friction: 12, useNativeDriver: true }),
    ]).start();
  };

  const handleNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      const next = currentIndex + 1;
      flatListRef.current?.scrollToIndex({ index: next, animated: true });
      setCurrentIndex(next);
      animateIn();
    } else {
      completeOnboarding();
    }
  };

  const completeOnboarding = async () => {
    await AsyncStorage.setItem('onboarding_done', 'true');
    onComplete();
  };

  const onPressIn  = () => Animated.spring(btnScale, { toValue: 0.95, useNativeDriver: true }).start();
  const onPressOut = () => Animated.spring(btnScale, { toValue: 1,    useNativeDriver: true }).start();

  const slide = SLIDES[currentIndex];

  const renderSlide = ({ item }) => (
    <View style={{ width, flex: 1 }} />
  );

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="light" />

      {/* Décoration fond */}
      <View style={[s.blob, { backgroundColor: `${slide.accent}12`, top: -60, right: -60 }]} />
      <View style={[s.blob2, { backgroundColor: `${slide.accent}08`, bottom: 80, left: -50 }]} />

      {/* Skip */}
      <TouchableOpacity onPress={completeOnboarding} style={s.skip}>
        <Text style={s.skipText}>Passer</Text>
      </TouchableOpacity>

      {/* FlatList invisible — utilisé uniquement pour le swipe manuel */}
      <FlatList
        ref={flatListRef}
        data={SLIDES}
        renderItem={renderSlide}
        keyExtractor={item => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={StyleSheet.absoluteFill}
        onMomentumScrollEnd={(e) => {
          const idx = Math.round(e.nativeEvent.contentOffset.x / width);
          if (idx !== currentIndex) { setCurrentIndex(idx); animateIn(); }
        }}
        scrollEventThrottle={16}
      />

      {/* Contenu animé */}
      <Animated.View
        style={[s.content, {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
        }]}
        pointerEvents="none"
      >
        {slide.logo ? (
          <Image
            source={require('../../assets/logo.png')}
            style={s.logo}
            resizeMode="contain"
          />
        ) : (
          <View style={[s.iconCircle, { backgroundColor: `${slide.accent}18`, borderColor: `${slide.accent}35` }]}>
            <Text style={s.emoji}>{slide.emoji}</Text>
          </View>
        )}

        <Text style={s.title}>{slide.title}</Text>
        <Text style={s.desc}>{slide.desc}</Text>
      </Animated.View>

      {/* Bottom */}
      <View style={s.bottom}>
        {/* Dots */}
        <View style={s.dots}>
          {SLIDES.map((_, i) => (
            <TouchableOpacity
              key={i}
              onPress={() => {
                flatListRef.current?.scrollToIndex({ index: i, animated: true });
                setCurrentIndex(i);
                animateIn();
              }}
            >
              <View style={[
                s.dot,
                i === currentIndex && { width: 28, backgroundColor: slide.accent },
              ]} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Bouton */}
        <Animated.View style={{ transform: [{ scale: btnScale }] }}>
          <TouchableOpacity
            onPress={handleNext}
            onPressIn={onPressIn}
            onPressOut={onPressOut}
            activeOpacity={1}
            style={[s.btn, { backgroundColor: slide.accent }]}
          >
            <Text style={s.btnText}>
              {currentIndex === SLIDES.length - 1 ? '🚀  Commencer' : 'Suivant  →'}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#08080F' },

  blob: {
    position: 'absolute', width: 340, height: 340, borderRadius: 170,
  },
  blob2: {
    position: 'absolute', width: 220, height: 220, borderRadius: 110,
  },

  skip: {
    position: 'absolute', top: 16, right: 20, zIndex: 20,
    paddingHorizontal: 14, paddingVertical: 8,
    backgroundColor: '#ffffff10', borderRadius: 20,
  },
  skipText: { color: '#6B6B80', fontSize: f(14), fontWeight: '600' },

  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    paddingTop: 60,
  },

  logo: { width: width * 0.72, height: 130, marginBottom: 36 },

  iconCircle: {
    width: 130, height: 130, borderRadius: 65,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: 40, borderWidth: 1.5,
  },
  emoji: { fontSize: f(58) },

  title: {
    color: '#F0F0FA',
    fontSize: f(30),
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 38,
    marginBottom: 18,
    letterSpacing: -0.3,
  },
  desc: {
    color: '#6B6B80',
    fontSize: f(16),
    textAlign: 'center',
    lineHeight: 26,
    maxWidth: 320,
  },

  bottom: {
    paddingHorizontal: 24,
    paddingBottom: 32,
    gap: 20,
  },

  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    alignItems: 'center',
  },
  dot: {
    width: 8, height: 8, borderRadius: 4,
    backgroundColor: '#252540',
    transition: 'width 0.3s',
  },

  btn: {
    borderRadius: 20,
    paddingVertical: 20,
    alignItems: 'center',
    shadowColor: '#E8593C',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 8,
  },
  btnText: { color: '#fff', fontSize: f(18), fontWeight: '800', letterSpacing: 0.3 },
});
