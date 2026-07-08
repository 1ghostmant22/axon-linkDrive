import React, { useState, useRef } from 'react';
import { View, Text, TouchableOpacity, FlatList, Dimensions, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { f } from '../../theme/fonts';
import AsyncStorage from '@react-native-async-storage/async-storage';

const { width } = Dimensions.get('window');

const SLIDES = [
  {
    id: '1',
    emoji: '🚗',
    title: 'Bienvenue sur\nAxon Link Drive',
    desc: 'La première app de transport avec négociation de prix à Niamey, Niger.',
    color: '#E8593C',
  },
  {
    id: '2',
    emoji: '💰',
    title: 'Négociez\nvotre prix',
    desc: 'Proposez un budget, recevez des offres de chauffeurs, et choisissez le meilleur prix.',
    color: '#F5A623',
  },
  {
    id: '3',
    emoji: '📍',
    title: 'Suivi GPS\nen temps réel',
    desc: 'Suivez votre chauffeur sur la carte et partagez votre position avec vos proches.',
    color: '#3B8BD4',
  },
  {
    id: '4',
    emoji: '⭐',
    title: 'Communauté\nde confiance',
    desc: 'Notez les chauffeurs, consultez le classement et voyagez en toute sérénité.',
    color: '#22C55E',
  },
];

export default function OnboardingScreen({ onComplete }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const flatListRef = useRef(null);

  const handleNext = () => {
    if (currentIndex < SLIDES.length - 1) {
      flatListRef.current?.scrollToIndex({ index: currentIndex + 1, animated: true });
    } else {
      completeOnboarding();
    }
  };

  const completeOnboarding = async () => {
    await AsyncStorage.setItem('onboarding_done', 'true');
    onComplete();
  };

  const renderSlide = ({ item }) => (
    <View style={{ width, flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 }}>
      {item.id === '1' ? (
        <Image
          source={require('../../assets/logo.png')}
          style={{ width: 260, height: 130, marginBottom: 32 }}
          resizeMode="contain"
        />
      ) : (
        <View style={{
          width: 120, height: 120, borderRadius: 60,
          backgroundColor: `${item.color}15`, alignItems: 'center', justifyContent: 'center',
          marginBottom: 40, borderWidth: 2, borderColor: `${item.color}30`,
        }}>
          <Text style={{ fontSize: f(56) }}>{item.emoji}</Text>
        </View>
      )}
      <Text style={{ color: 'white', fontSize: f(28), fontWeight: 'bold', textAlign: 'center', lineHeight: 36, marginBottom: 16 }}>
        {item.title}
      </Text>
      <Text style={{ color: '#8A8A9A', fontSize: f(15), textAlign: 'center', lineHeight: 24 }}>
        {item.desc}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A1A2E' }}>
      <View style={{ flex: 1 }}>
        {/* Skip */}
        <TouchableOpacity
          onPress={completeOnboarding}
          style={{ position: 'absolute', top: 16, right: 20, zIndex: 10, paddingHorizontal: 12, paddingVertical: 6 }}
        >
          <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>Passer</Text>
        </TouchableOpacity>

        {/* Slides */}
        <FlatList
          ref={flatListRef}
          data={SLIDES}
          renderItem={renderSlide}
          keyExtractor={item => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => {
            setCurrentIndex(Math.round(e.nativeEvent.contentOffset.x / width));
          }}
        />
      </View>

      {/* Bottom */}
      <View style={{ paddingHorizontal: 20, paddingBottom: 20 }}>
        {/* Dots */}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: 24 }}>
          {SLIDES.map((_, i) => (
            <View
              key={i}
              style={{
                width: i === currentIndex ? 24 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: i === currentIndex ? '#E8593C' : '#2D2D4E',
                transition: 'width 0.3s',
              }}
            />
          ))}
        </View>

        {/* Button */}
        <TouchableOpacity
          onPress={handleNext}
          style={{
            backgroundColor: '#E8593C', borderRadius: 18,
            paddingVertical: 18, alignItems: 'center',
          }}
        >
          <Text style={{ color: 'white', fontSize: f(17), fontWeight: 'bold' }}>
            {currentIndex === SLIDES.length - 1 ? 'Commencer' : 'Suivant'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
