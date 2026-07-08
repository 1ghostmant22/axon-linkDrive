import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, TextInput, Alert,
  ScrollView, StyleSheet, ActivityIndicator, Platform,
} from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/auth.store';

const C = {
  bg:     '#0D0D1A',
  card:   '#12121F',
  accent: '#E8593C',
  green:  '#22C55E',
  yellow: '#F5A623',
  fg:     '#EEEEF5',
  muted:  '#6B6B80',
  border: '#1E1E3A',
};

const TAGS = [
  { key: 'ponctuel',         label: '⏱️ Ponctuel' },
  { key: 'propre',           label: '✨ Véhicule propre' },
  { key: 'sympa',            label: '😊 Sympa' },
  { key: 'conduite_sure',    label: '🛡️ Conduite sûre' },
  { key: 'connait_la_ville', label: '🗺️ Connaît la ville' },
  { key: 'professionnel',    label: '👔 Professionnel' },
];

const SCORE_META = {
  0: { label: '',              color: C.muted,   fill: 0 },
  1: { label: 'Très décevant', color: '#E74C3C', fill: 20 },
  2: { label: 'Décevant',      color: '#F97316', fill: 40 },
  3: { label: 'Correct',       color: C.yellow,  fill: 60 },
  4: { label: 'Bien',          color: '#84CC16', fill: 80 },
  5: { label: 'Excellent !',   color: C.green,   fill: 100 },
};

function StarRating({ score, onSelect }) {
  const meta = SCORE_META[score];
  return (
    <View style={s.starBlock}>
      {/* Étoiles */}
      <View style={s.starsRow}>
        {[1, 2, 3, 4, 5].map(i => (
          <TouchableOpacity key={i} onPress={() => onSelect(i)} activeOpacity={0.7} style={s.starBtn}>
            <Text style={[s.star, { opacity: i <= score ? 1 : 0.2 }]}>★</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Barre de remplissage */}
      <View style={s.fillTrack}>
        <View style={[s.fillBar, { width: `${meta.fill}%`, backgroundColor: meta.color }]} />
      </View>

      {/* Label */}
      <Text style={[s.scoreLabel, { color: meta.color }]}>
        {score > 0 ? `${score}/5 — ${meta.label}` : 'Sélectionnez une note'}
      </Text>
    </View>
  );
}

export default function RatingScreen({ route, navigation }) {
  const { rideId, driverName, ride } = route.params || {};
  const { user } = useAuthStore();
  const homeTab = user?.role === 'DRIVER' ? 'DriverTabs' : 'PassengerTabs';

  const [score, setScore]     = useState(0);
  const [comment, setComment] = useState('');
  const [tags, setTags]       = useState([]);
  const [loading, setLoading] = useState(false);

  const toggleTag = (key) =>
    setTags(prev => prev.includes(key) ? prev.filter(t => t !== key) : [...prev, key]);

  const handleSubmit = async () => {
    if (score === 0) return Alert.alert('Note manquante', 'Sélectionnez une note avant de valider.');
    setLoading(true);
    try {
      const res = await apiClient.post('/reviews', { rideId, score, comment, tags });
      if (res.success) {
        if (ride) navigation.replace('RideReceipt', { ride: { ...ride, review: { score, comment } } });
        else Alert.alert('Merci !', 'Votre avis a été enregistré.', [
          { text: 'OK', onPress: () => navigation.replace(homeTab) },
        ]);
      }
    } catch (err) {
      Alert.alert('Erreur', err?.message || 'Une erreur est survenue.');
    } finally { setLoading(false); }
  };

  const skip = () => {
    if (ride) navigation.replace('RideReceipt', { ride });
    else navigation.replace(homeTab);
  };

  return (
    <ScreenLayout navigation={navigation} title="Évaluation" bgColor="#0D0D1A">
      <ScrollView style={Platform.OS !== 'web' ? { flex: 1 } : undefined} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">

        {/* En-tête */}
        <View style={s.header}>
          <View style={s.avatarCircle}>
            <Text style={s.avatarLetter}>{driverName?.[0]?.toUpperCase() || '?'}</Text>
          </View>
          <Text style={s.title}>Comment s'est passé votre course ?</Text>
          <Text style={s.subtitle}>Avec {driverName || 'votre chauffeur'}</Text>
        </View>

        {/* Widget étoiles + barre */}
        <View style={s.ratingCard}>
          <Text style={s.sectionTitle}>Votre note</Text>
          <StarRating score={score} onSelect={setScore} />
        </View>

        {/* Tags qualités */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Ce qui vous a marqué :</Text>
          <View style={s.tagsWrap}>
            {TAGS.map(tag => {
              const sel = tags.includes(tag.key);
              return (
                <TouchableOpacity
                  key={tag.key}
                  style={[s.tag, sel && s.tagSel]}
                  onPress={() => toggleTag(tag.key)}
                  activeOpacity={0.7}
                >
                  <Text style={[s.tagText, sel && s.tagTextSel]}>{tag.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Commentaire */}
        <View style={s.section}>
          <Text style={s.sectionTitle}>Commentaire <Text style={{ color: C.muted, fontWeight: '400' }}>(optionnel)</Text></Text>
          <View style={s.textArea}>
            <TextInput
              style={s.textInput}
              placeholder="Partagez votre expérience..."
              placeholderTextColor={C.muted}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              value={comment}
              onChangeText={setComment}
              maxLength={500}
            />
            <Text style={s.charCount}>{comment.length}/500</Text>
          </View>
        </View>

        {/* Bouton */}
        <TouchableOpacity
          style={[s.btn, (loading || score === 0) && s.btnDisabled]}
          onPress={handleSubmit}
          disabled={loading || score === 0}
          activeOpacity={0.85}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.btnText}>✓ Valider mon avis</Text>}
        </TouchableOpacity>

        <TouchableOpacity style={s.skipBtn} onPress={skip}>
          <Text style={s.skipText}>Passer</Text>
        </TouchableOpacity>
      </ScrollView>
    </ScreenLayout>
  );
}

const s = StyleSheet.create({
  content:       { padding: 20, paddingBottom: 50 },

  header:        { alignItems: 'center', marginBottom: 24 },
  avatarCircle:  { width: 72, height: 72, borderRadius: 36, backgroundColor: '#E8593C20', borderWidth: 2, borderColor: '#E8593C40', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  avatarLetter:  { color: C.accent, fontSize: f(30), fontWeight: '800' },
  title:         { color: C.fg,   fontSize: f(20), fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  subtitle:      { color: C.muted, fontSize: f(14), textAlign: 'center' },

  ratingCard:    { backgroundColor: C.card, borderRadius: 20, padding: 20, marginBottom: 16, borderWidth: 1, borderColor: C.border },
  starBlock:     { alignItems: 'center', marginTop: 8 },
  starsRow:      { flexDirection: 'row', gap: 10, marginBottom: 16 },
  starBtn:       { padding: 4 },
  star:          { fontSize: f(44), color: C.yellow },

  fillTrack:     { width: '80%', height: 8, backgroundColor: '#1E1E3A', borderRadius: 4, overflow: 'hidden', marginBottom: 12 },
  fillBar:       { height: '100%', borderRadius: 4 },

  scoreLabel:    { fontSize: f(14), fontWeight: '700' },

  section:       { marginBottom: 16 },
  sectionTitle:  { color: C.fg, fontWeight: '700', fontSize: f(14), marginBottom: 10 },

  tagsWrap:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag:           { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 20, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.card },
  tagSel:        { borderColor: C.accent, backgroundColor: `${C.accent}20` },
  tagText:       { color: C.muted, fontSize: f(13) },
  tagTextSel:    { color: C.accent, fontWeight: '700' },

  textArea:      { backgroundColor: C.card, borderRadius: 16, borderWidth: 1, borderColor: C.border, padding: 14, minHeight: 100 },
  textInput:     { color: C.fg, fontSize: f(14), lineHeight: 22 },
  charCount:     { color: C.muted, fontSize: f(11), textAlign: 'right', marginTop: 6 },

  btn:           { backgroundColor: C.accent, borderRadius: 18, paddingVertical: 16, alignItems: 'center', marginBottom: 12 },
  btnDisabled:   { opacity: 0.45 },
  btnText:       { color: '#fff', fontSize: f(16), fontWeight: '700' },
  skipBtn:       { alignItems: 'center', paddingVertical: 10 },
  skipText:      { color: C.muted, fontSize: f(14) },
});
