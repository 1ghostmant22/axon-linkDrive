import React, { useState, useEffect } from 'react';
import { View, Text, Switch, ScrollView, TouchableOpacity, Platform } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFS_KEY = 'notification_prefs';

const CATEGORIES = [
  { key: 'rides',        label: 'Courses',          desc: 'Nouvelles courses, confirmations, annulations', emoji: '🚗', default: true },
  { key: 'offers',       label: 'Offres',           desc: 'Offres reçues, contre-offres, acceptations',    emoji: '💰', default: true },
  { key: 'chat',         label: 'Messages',         desc: 'Messages du chauffeur ou passager',             emoji: '💬', default: true },
  { key: 'subscription', label: 'Abonnement',       desc: 'Activation, expiration, rappels',               emoji: '💳', default: true },
  { key: 'wallet',       label: 'Wallet',           desc: 'Retraits, crédits, confirmations',              emoji: '💸', default: true },
  { key: 'referral',     label: 'Parrainage',       desc: 'Bonus parrainage, nouveaux filleuls',           emoji: '🎁', default: true },
  { key: 'promo',        label: 'Promotions',       desc: 'Codes promo, offres spéciales',                 emoji: '🏷️', default: true },
];

export default function NotificationSettingsScreen({ navigation }) {
  const [prefs, setPrefs] = useState({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY).then(data => {
      if (data) setPrefs(JSON.parse(data));
      else setPrefs(CATEGORIES.reduce((acc, c) => ({ ...acc, [c.key]: c.default }), {}));
      setLoaded(true);
    });
  }, []);

  const toggle = async (key) => {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(updated));
  };

  if (!loaded) return null;

  return (
    <ScreenLayout navigation={navigation} title="Paramètres notifications" bgColor="#1A1A2E">
      <ScrollView style={Platform.OS !== 'web' ? { flex: 1 } : undefined} contentContainerStyle={{ padding: 20 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 8 }}>
          <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>← Retour</Text>
        </TouchableOpacity>
        <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 4 }}>Notifications</Text>
        <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 24 }}>Choisissez les notifications que vous souhaitez recevoir</Text>

        {CATEGORIES.map(cat => (
          <View key={cat.key} style={{
            backgroundColor: '#2D2D4E', borderRadius: 16, padding: 16, marginBottom: 10,
            flexDirection: 'row', alignItems: 'center', gap: 12,
          }}>
            <Text style={{ fontSize: f(24) }}>{cat.emoji}</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: 'white', fontWeight: '600', fontSize: f(14) }}>{cat.label}</Text>
              <Text style={{ color: '#8A8A9A', fontSize: f(11), marginTop: 2 }}>{cat.desc}</Text>
            </View>
            <Switch
              value={prefs[cat.key] ?? true}
              onValueChange={() => toggle(cat.key)}
              trackColor={{ false: '#1A1A2E', true: '#E8593C40' }}
              thumbColor={prefs[cat.key] ? '#E8593C' : '#8A8A9A'}
            />
          </View>
        ))}

        <Text style={{ color: '#8A8A9A', fontSize: f(11), textAlign: 'center', marginTop: 16, marginBottom: 32 }}>
          Les notifications de sécurité (SOS, urgences) sont toujours actives.
        </Text>
      </ScrollView>
    </ScreenLayout>
  );
}
