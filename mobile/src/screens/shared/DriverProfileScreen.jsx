import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/auth.store';

const TAG_LABELS = {
  ponctuel: '⏱️ Ponctuel', propre: '✨ Propre', sympa: '😊 Sympa',
  conduite_sure: '🛡️ Conduite sûre', connait_la_ville: '🗺️ Connaît la ville', professionnel: '👔 Pro',
};

const StarDisplay = ({ score }) => (
  <Text style={{ fontSize: 13 }}>
    {Array.from({ length: 5 }, (_, i) => i < score ? '⭐' : '☆').join('')}
  </Text>
);

export default function DriverProfileScreen({ navigation, route }) {
  const { driverId } = route.params;
  const { user } = useAuthStore();
  const isPassenger = user?.role === 'PASSENGER';
  const [driver, setDriver] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isFav, setIsFav] = useState(false);

  useEffect(() => {
    apiClient.get(`/drivers/${driverId}/profile`)
      .then(res => { if (res.success) setDriver(res.data); })
      .finally(() => setLoading(false));
    if (isPassenger) {
      apiClient.get(`/favorites/${driverId}`)
        .then(res => setIsFav(res.data?.isFavorite || false))
        .catch(() => {});
    }
  }, [driverId]);

  if (loading) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A1A2E', justifyContent: 'center', alignItems: 'center' }}>
      <ActivityIndicator color="#E8593C" size="large" />
    </SafeAreaView>
  );

  if (!driver) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A1A2E', justifyContent: 'center', alignItems: 'center' }}>
      <Text style={{ color: '#8A8A9A' }}>Chauffeur non trouvé</Text>
    </SafeAreaView>
  );

  const allTags = driver.driverReviews?.flatMap(r => r.tags) || [];
  const tagCounts = allTags.reduce((acc, t) => ({ ...acc, [t]: (acc[t] || 0) + 1 }), {});
  const topTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 4);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A1A2E' }}>
      <ScrollView style={{ flex: 1 }}>
        {/* Header */}
        <View style={{ padding: 20, paddingBottom: 0 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 16 }}>
            <Text style={{ color: '#8A8A9A', fontSize: 14 }}>← Retour</Text>
          </TouchableOpacity>
        </View>

        {/* Profil */}
        <View style={{ alignItems: 'center', paddingHorizontal: 20, marginBottom: 24 }}>
          <View style={{
            width: 80, height: 80, borderRadius: 40, backgroundColor: '#E8593C20',
            alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#E8593C', marginBottom: 14,
          }}>
            <Text style={{ color: '#E8593C', fontSize: 32, fontWeight: 'bold' }}>
              {driver.name?.[0]?.toUpperCase()}
            </Text>
          </View>
          <Text style={{ color: 'white', fontSize: 22, fontWeight: 'bold' }}>{driver.name}</Text>
          <Text style={{ color: '#F5A623', fontSize: 18, fontWeight: 'bold', marginTop: 6 }}>
            ⭐ {driver.rating?.toFixed(1)} / 5
          </Text>
          {isPassenger && (
            <TouchableOpacity
              onPress={async () => {
                if (isFav) {
                  await apiClient.delete(`/favorites/${driverId}`);
                  setIsFav(false);
                } else {
                  await apiClient.post('/favorites', { driverId });
                  setIsFav(true);
                }
              }}
              style={{
                marginTop: 12, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20,
                backgroundColor: isFav ? '#E74C3C20' : '#E8593C20',
                borderWidth: 1, borderColor: isFav ? '#E74C3C' : '#E8593C',
              }}
            >
              <Text style={{ color: isFav ? '#E74C3C' : '#E8593C', fontWeight: '600', fontSize: 13 }}>
                {isFav ? '💔 Retirer des favoris' : '❤️ Ajouter aux favoris'}
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Stats */}
        <View style={{ flexDirection: 'row', gap: 10, paddingHorizontal: 20, marginBottom: 20 }}>
          {[
            { label: 'Courses', value: driver.totalTrips, emoji: '🚗' },
            { label: 'Avis', value: driver.driverReviews?.length || 0, emoji: '💬' },
            { label: 'Note', value: driver.rating?.toFixed(1), emoji: '⭐' },
          ].map(s => (
            <View key={s.label} style={{ flex: 1, backgroundColor: '#2D2D4E', borderRadius: 16, padding: 14, alignItems: 'center' }}>
              <Text style={{ fontSize: 22, marginBottom: 4 }}>{s.emoji}</Text>
              <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold' }}>{s.value}</Text>
              <Text style={{ color: '#8A8A9A', fontSize: 11 }}>{s.label}</Text>
            </View>
          ))}
        </View>

        {/* Véhicule */}
        {driver.vehicle && (
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 18, padding: 16, marginHorizontal: 20, marginBottom: 20 }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: 15, marginBottom: 10 }}>🚗 Véhicule</Text>
            <Text style={{ color: '#8A8A9A', fontSize: 14 }}>
              {driver.vehicle.type} · {driver.vehicle.brand} {driver.vehicle.model}
            </Text>
            <Text style={{ color: '#8A8A9A', fontSize: 13, marginTop: 4 }}>
              {driver.vehicle.color} · {driver.vehicle.year} · {driver.vehicle.plateNumber}
            </Text>
          </View>
        )}

        {/* Top tags */}
        {topTags.length > 0 && (
          <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: 15, marginBottom: 10 }}>Qualités les plus citées</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {topTags.map(([tag, count]) => (
                <View key={tag} style={{ backgroundColor: '#E8593C15', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#E8593C30' }}>
                  <Text style={{ color: '#E8593C', fontSize: 12, fontWeight: '500' }}>
                    {TAG_LABELS[tag] || tag} ({count})
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Derniers avis */}
        <View style={{ paddingHorizontal: 20, paddingBottom: 40 }}>
          <Text style={{ color: 'white', fontWeight: '600', fontSize: 15, marginBottom: 12 }}>Derniers avis</Text>
          {(!driver.driverReviews || driver.driverReviews.length === 0) ? (
            <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 20, alignItems: 'center' }}>
              <Text style={{ color: '#8A8A9A' }}>Aucun avis pour le moment</Text>
            </View>
          ) : (
            driver.driverReviews.map(review => (
              <View key={review.id} style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 14, marginBottom: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: '#3B8BD420', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ color: '#3B8BD4', fontWeight: 'bold', fontSize: 11 }}>
                        {review.passenger?.name?.[0]?.toUpperCase()}
                      </Text>
                    </View>
                    <Text style={{ color: 'white', fontWeight: '500', fontSize: 13 }}>{review.passenger?.name}</Text>
                  </View>
                  <StarDisplay score={review.score} />
                </View>
                {review.comment && (
                  <Text style={{ color: '#8A8A9A', fontSize: 13, lineHeight: 20 }}>{review.comment}</Text>
                )}
                {review.tags?.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                    {review.tags.map(tag => (
                      <Text key={tag} style={{ color: '#8A8A9A', fontSize: 10, backgroundColor: '#1A1A2E', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
                        {TAG_LABELS[tag] || tag}
                      </Text>
                    ))}
                  </View>
                )}
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
