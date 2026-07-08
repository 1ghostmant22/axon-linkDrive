import React, { useState } from 'react';
import {
  View, Text, TextInput, StyleSheet, TouchableOpacity, ScrollView,
  ActivityIndicator, Alert, Platform,
} from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import { Ionicons } from '@expo/vector-icons';
import api from '../../api/client';

const COLORS = { bg: '#0D0D1A', card: '#12121F', accent: '#E8593C', line: '#1E1E3A', fg: '#EEEEF5', muted: '#6B6B80' };

const TAGS = [
  { key: 'POLITE',     label: 'Poli(e)' },
  { key: 'PUNCTUAL',   label: 'Ponctuel(le)' },
  { key: 'CLEAN',      label: 'Propre' },
  { key: 'RUDE',       label: 'Impoli(e)' },
  { key: 'LATE',       label: 'En retard' },
  { key: 'NO_SHOW',    label: 'N\'est pas venu(e)' },
];

export default function PassengerRatingScreen({ route, navigation }) {
  const { rideId, passengerName } = route.params;

  const [rating,    setRating]    = useState(5);
  const [comment,   setComment]   = useState('');
  const [tags,      setTags]      = useState([]);
  const [loading,   setLoading]   = useState(false);

  const toggleTag = (key) =>
    setTags(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);

  const submit = async () => {
    setLoading(true);
    try {
      await api.post('/reviews/passenger', { rideId, score: rating, comment: comment.trim(), tags });
      Alert.alert('Merci !', 'Votre évaluation a été soumise.', [
        { text: 'OK', onPress: () => navigation.navigate('DriverTabs') },
      ]);
    } catch (e) {
      Alert.alert('Erreur', e?.message || 'Une erreur est survenue.');
    } finally { setLoading(false); }
  };

  const skip = () => navigation.navigate('DriverTabs');

  return (
    <ScreenLayout navigation={navigation} title="Évaluer le passager" bgColor="#0D0D1A">
    <ScrollView style={Platform.OS !== 'web' ? { flex: 1 } : undefined} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.iconBg}>
          <Ionicons name="person" size={32} color={COLORS.accent} />
        </View>
        <Text style={styles.title}>Évaluer le passager</Text>
        <Text style={styles.subtitle}>{passengerName}</Text>
      </View>

      {/* Stars */}
      <View style={styles.starsRow}>
        {[1, 2, 3, 4, 5].map(i => (
          <TouchableOpacity key={i} onPress={() => setRating(i)}>
            <Ionicons
              name={i <= rating ? 'star' : 'star-outline'}
              size={40}
              color={i <= rating ? '#F59E0B' : COLORS.muted}
              style={{ marginHorizontal: 4 }}
            />
          </TouchableOpacity>
        ))}
      </View>
      <Text style={styles.ratingLabel}>{['', 'Très mauvais', 'Mauvais', 'Correct', 'Bien', 'Excellent'][rating]}</Text>

      {/* Tags */}
      <Text style={styles.sectionLabel}>Comportement</Text>
      <View style={styles.tagsWrap}>
        {TAGS.map(({ key, label }) => {
          const sel = tags.includes(key);
          return (
            <TouchableOpacity
              key={key}
              style={[styles.tag, sel && styles.tagSel]}
              onPress={() => toggleTag(key)}
            >
              <Text style={[styles.tagText, sel && styles.tagTextSel]}>{label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Comment */}
      <Text style={styles.sectionLabel}>Commentaire (optionnel)</Text>
      <View style={styles.textArea}>
        <TextInput
          style={styles.textInput}
          placeholder="Ajouter un commentaire..."
          placeholderTextColor={COLORS.muted}
          value={comment}
          onChangeText={setComment}
          multiline
          maxLength={300}
        />
      </View>

      {/* Buttons */}
      <TouchableOpacity style={styles.submitBtn} onPress={submit} disabled={loading}>
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.submitText}>Soumettre l'évaluation</Text>}
      </TouchableOpacity>

      <TouchableOpacity style={styles.skipBtn} onPress={skip}>
        <Text style={styles.skipText}>Passer</Text>
      </TouchableOpacity>
    </ScrollView>
    </ScreenLayout>
  );
}

const styles = StyleSheet.create({
  container:    { flex: 1, backgroundColor: COLORS.bg },
  content:      { padding: 24, paddingBottom: 40 },
  header:       { alignItems: 'center', marginBottom: 28, marginTop: 16 },
  iconBg:       { width: 72, height: 72, borderRadius: 36, backgroundColor: `${COLORS.accent}20`, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title:        { color: COLORS.fg, fontSize: f(22), fontWeight: '700', marginBottom: 4 },
  subtitle:     { color: COLORS.muted, fontSize: f(14) },
  starsRow:     { flexDirection: 'row', justifyContent: 'center', marginBottom: 8 },
  ratingLabel:  { textAlign: 'center', color: COLORS.fg, fontSize: f(13), marginBottom: 28, fontWeight: '600' },
  sectionLabel: { color: COLORS.muted, fontSize: f(12), fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 10 },
  tagsWrap:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
  tag:          { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: COLORS.line, backgroundColor: COLORS.card },
  tagSel:       { borderColor: COLORS.accent, backgroundColor: `${COLORS.accent}15` },
  tagText:      { color: COLORS.muted, fontSize: f(13) },
  tagTextSel:   { color: COLORS.accent, fontWeight: '600' },
  textArea:     { backgroundColor: COLORS.card, borderRadius: 12, borderWidth: 1, borderColor: COLORS.line, padding: 14, marginBottom: 28, minHeight: 90 },
  textInput:    { color: COLORS.fg, fontSize: f(14), lineHeight: f(20) },
  submitBtn:    { backgroundColor: COLORS.accent, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginBottom: 12 },
  submitText:   { color: '#fff', fontSize: f(15), fontWeight: '700' },
  skipBtn:      { alignItems: 'center', paddingVertical: 12 },
  skipText:     { color: COLORS.muted, fontSize: f(14) },
});
