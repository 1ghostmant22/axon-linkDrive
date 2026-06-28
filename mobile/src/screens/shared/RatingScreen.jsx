import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Alert, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';

const TAGS = [
  { key: 'ponctuel',       label: '⏱️ Ponctuel' },
  { key: 'propre',         label: '✨ Véhicule propre' },
  { key: 'sympa',          label: '😊 Sympa' },
  { key: 'conduite_sure',  label: '🛡️ Conduite sûre' },
  { key: 'connait_la_ville', label: '🗺️ Connaît la ville' },
  { key: 'professionnel',  label: '👔 Professionnel' },
];

const StarRating = ({ score, onSelect }) => (
  <View className="flex-row gap-2 justify-center my-4">
    {[1, 2, 3, 4, 5].map(s => (
      <TouchableOpacity key={s} onPress={() => onSelect(s)}>
        <Text className={`text-4xl ${s <= score ? 'opacity-100' : 'opacity-30'}`}>⭐</Text>
      </TouchableOpacity>
    ))}
  </View>
);

export default function RatingScreen({ route, navigation }) {
  const { rideId, driverName, ride } = route.params || {};
  const [score, setScore]     = useState(0);
  const [comment, setComment] = useState('');
  const [tags, setTags]       = useState([]);
  const [loading, setLoading] = useState(false);

  const toggleTag = (key) => {
    setTags(prev => prev.includes(key) ? prev.filter(t => t !== key) : [...prev, key]);
  };

  const handleSubmit = async () => {
    if (score === 0) return Alert.alert('Donnez une note avant de valider');
    setLoading(true);
    try {
      const res = await apiClient.post('/reviews', { rideId, score, comment, tags });
      if (res.success) {
        if (ride) {
          navigation.replace('RideReceipt', { ride: { ...ride, review: { score } } });
        } else {
          Alert.alert('Merci !', 'Votre avis a été enregistré.', [
            { text: 'OK', onPress: () => navigation.navigate('PassengerTabs') }
          ]);
        }
      }
    } catch (err) {
      Alert.alert('Erreur', err.message);
    } finally { setLoading(false); }
  };

  const scoreLabels = { 1: 'Très décevant', 2: 'Décevant', 3: 'Correct', 4: 'Bien', 5: 'Excellent !' };

  return (
    <SafeAreaView className="flex-1 bg-secondary">
      <ScrollView className="flex-1 px-4 pt-6">
        <Text className="text-white text-2xl font-bold text-center mb-1">Notez votre chauffeur</Text>
        <Text className="text-muted text-center mb-4">{driverName}</Text>

        <StarRating score={score} onSelect={setScore} />
        {score > 0 && (
          <Text className="text-accent text-center font-bold text-base mb-4">{scoreLabels[score]}</Text>
        )}

        {/* Tags */}
        <Text className="text-white font-bold mb-3">Ce qui vous a marqué :</Text>
        <View className="flex-row flex-wrap gap-2 mb-4">
          {TAGS.map(tag => (
            <TouchableOpacity
              key={tag.key}
              className={`px-4 py-2 rounded-full border ${tags.includes(tag.key) ? 'bg-primary border-primary' : 'border-secondary-light bg-secondary-light'}`}
              onPress={() => toggleTag(tag.key)}
            >
              <Text className={`text-sm ${tags.includes(tag.key) ? 'text-white font-bold' : 'text-muted'}`}>
                {tag.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Commentaire */}
        <Text className="text-white font-bold mb-2">Commentaire (optionnel)</Text>
        <View className="bg-secondary-light rounded-2xl px-4 py-3 mb-6">
          <TextInput
            className="text-white text-base"
            placeholder="Partagez votre expérience..."
            placeholderTextColor="#8A8A9A"
            multiline
            numberOfLines={3}
            value={comment}
            onChangeText={setComment}
          />
        </View>

        <TouchableOpacity
          className="bg-primary rounded-2xl py-4 items-center mb-4"
          onPress={handleSubmit}
          disabled={loading || score === 0}
        >
          <Text className="text-white text-lg font-bold">
            {loading ? 'Envoi...' : 'Valider mon avis'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={() => {
          if (ride) navigation.replace('RideReceipt', { ride });
          else navigation.navigate('PassengerTabs');
        }}>
          <Text className="text-muted text-center mb-8">Passer</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
