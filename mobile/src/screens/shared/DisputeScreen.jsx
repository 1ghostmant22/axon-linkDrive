import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, Alert, ActivityIndicator, Platform } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';

const TYPES = [
  { key: 'WRONG_ROUTE',   label: 'Mauvais itinéraire',    emoji: '🗺️' },
  { key: 'PRICE_ISSUE',   label: 'Problème de prix',      emoji: '💰' },
  { key: 'BEHAVIOR',      label: 'Comportement',           emoji: '😤' },
  { key: 'ACCIDENT',      label: 'Accident / Incident',    emoji: '🚨' },
  { key: 'OTHER',         label: 'Autre',                  emoji: '📝' },
];

export default function DisputeScreen({ navigation, route }) {
  const { rideId, rideSummary } = route.params || {};
  const [type, setType]             = useState(null);
  const [description, setDescription] = useState('');
  const [loading, setLoading]       = useState(false);

  const handleSubmit = async () => {
    if (!type) return Alert.alert('Choisissez un type de signalement');
    if (description.trim().length < 10)
      return Alert.alert('Description trop courte', 'Décrivez le problème en au moins 10 caractères.');

    setLoading(true);
    try {
      await apiClient.post('/disputes', { rideId, type, description: description.trim() });
      Alert.alert(
        'Signalement envoyé ✅',
        'Notre équipe va examiner votre signalement et vous contactera si nécessaire.',
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      Alert.alert('Erreur', err.message || 'Impossible d\'envoyer le signalement');
    } finally { setLoading(false); }
  };

  return (
    <ScreenLayout navigation={navigation} title="Signaler un litige" bgColor="#1A1A2E">
      <ScrollView style={Platform.OS !== 'web' ? { flex: 1 } : undefined} keyboardShouldPersistTaps="handled">
        <View style={{ padding: 20 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 16 }}>
            <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>← Retour</Text>
          </TouchableOpacity>

          <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 4 }}>Signaler un problème</Text>
          {rideSummary && (
            <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 20 }}>
              {rideSummary}
            </Text>
          )}

          {/* Type */}
          <Text style={{ color: '#8A8A9A', fontSize: f(12), fontWeight: '600', marginBottom: 12, letterSpacing: 1 }}>
            TYPE DE PROBLÈME
          </Text>
          <View style={{ gap: 10, marginBottom: 24 }}>
            {TYPES.map(t => (
              <TouchableOpacity
                key={t.key}
                onPress={() => setType(t.key)}
                style={{
                  flexDirection: 'row', alignItems: 'center', gap: 12,
                  backgroundColor: type === t.key ? '#E8593C15' : '#2D2D4E',
                  borderRadius: 14, padding: 16,
                  borderWidth: 1.5,
                  borderColor: type === t.key ? '#E8593C' : 'transparent',
                }}
              >
                <Text style={{ fontSize: f(22) }}>{t.emoji}</Text>
                <Text style={{ color: type === t.key ? '#E8593C' : 'white', fontWeight: '600', fontSize: f(15) }}>{t.label}</Text>
                {type === t.key && <Text style={{ marginLeft: 'auto', color: '#E8593C', fontSize: f(18) }}>✓</Text>}
              </TouchableOpacity>
            ))}
          </View>

          {/* Description */}
          <Text style={{ color: '#8A8A9A', fontSize: f(12), fontWeight: '600', marginBottom: 10, letterSpacing: 1 }}>
            DESCRIPTION
          </Text>
          <TextInput
            style={{
              backgroundColor: '#2D2D4E', borderRadius: 14, padding: 16,
              color: 'white', fontSize: f(15), minHeight: 120, textAlignVertical: 'top',
              marginBottom: 28,
            }}
            placeholder="Décrivez ce qui s'est passé..."
            placeholderTextColor="#8A8A9A"
            multiline
            value={description}
            onChangeText={setDescription}
            maxLength={500}
          />
          <Text style={{ color: '#8A8A9A', fontSize: f(11), textAlign: 'right', marginTop: -22, marginBottom: 24 }}>
            {description.length}/500
          </Text>

          <TouchableOpacity
            onPress={handleSubmit}
            disabled={loading}
            style={{
              backgroundColor: loading ? '#8A8A9A' : '#E8593C',
              borderRadius: 18, paddingVertical: 18, alignItems: 'center',
            }}
          >
            {loading
              ? <ActivityIndicator color="white" />
              : <Text style={{ color: 'white', fontSize: f(16), fontWeight: 'bold' }}>Envoyer le signalement</Text>
            }
          </TouchableOpacity>
        </View>
      </ScrollView>
    </ScreenLayout>
  );
}
