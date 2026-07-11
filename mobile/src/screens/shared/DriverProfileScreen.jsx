import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, Platform, StyleSheet } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/auth.store';

const C = {
  bg:     '#1A1A2E',
  card:   '#2D2D4E',
  accent: '#E8593C',
  green:  '#22C55E',
  yellow: '#F5A623',
  fg:     'white',
  muted:  '#8A8A9A',
  border: '#3A3A5A',
};

const TAG_LABELS = {
  ponctuel: '⏱️ Ponctuel', propre: '✨ Propre', sympa: '😊 Sympa',
  conduite_sure: '🛡️ Conduite sûre', connait_la_ville: '🗺️ Connaît la ville', professionnel: '👔 Pro',
};

function StarDisplay({ score }) {
  return (
    <Text style={{ fontSize: f(13) }}>
      {Array.from({ length: 5 }, (_, i) => (
        <Text key={i} style={{ color: i < score ? C.yellow : C.border }}>★</Text>
      ))}
    </Text>
  );
}

// Barre de distribution pour une note donnée
function RatingDistBar({ score, count, total, color }) {
  const pct = total > 0 ? (count / total) * 100 : 0;
  return (
    <View style={s.distRow}>
      <Text style={s.distLabel}>{score} ★</Text>
      <View style={s.distTrack}>
        <View style={[s.distFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
      <Text style={s.distCount}>{count}</Text>
    </View>
  );
}

// Widget résumé de notes avec barres
function RatingSummary({ stats }) {
  if (!stats) return null;
  const { average, total, distribution } = stats;

  const BAR_COLORS = {
    5: C.green,
    4: '#84CC16',
    3: C.yellow,
    2: '#F97316',
    1: '#E74C3C',
  };

  const sorted = [...(distribution || [])].sort((a, b) => b.score - a.score);

  return (
    <View style={s.summaryCard}>
      <Text style={s.sectionTitle}>Évaluations</Text>
      <View style={s.summaryRow}>
        {/* Score global */}
        <View style={s.scoreBlock}>
          <Text style={s.scoreBig}>{average?.toFixed(1) || '—'}</Text>
          <Text style={{ fontSize: f(24), color: C.yellow, marginVertical: 2 }}>
            {Array.from({ length: 5 }, (_, i) => (
              <Text key={i} style={{ color: i < Math.round(average || 0) ? C.yellow : C.border }}>★</Text>
            ))}
          </Text>
          <Text style={s.totalCount}>{total} avis</Text>
        </View>

        {/* Barres de distribution */}
        <View style={s.barsBlock}>
          {sorted.map(({ score, count }) => (
            <RatingDistBar
              key={score}
              score={score}
              count={count}
              total={total}
              color={BAR_COLORS[score]}
            />
          ))}
        </View>
      </View>
    </View>
  );
}

export default function DriverProfileScreen({ navigation, route }) {
  const { driverId } = route.params;
  const { user } = useAuthStore();
  const isPassenger = user?.role === 'PASSENGER';

  const [driver,    setDriver]    = useState(null);
  const [stats,     setStats]     = useState(null);
  const [reviews,   setReviews]   = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [isFav,     setIsFav]     = useState(false);
  const [eligible,  setEligible]  = useState(null); // { eligible, rideId }

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [profileRes, reviewsRes] = await Promise.all([
          apiClient.get(`/drivers/${driverId}/profile`),
          apiClient.get(`/reviews/driver/${driverId}`),
        ]);
        if (profileRes.success) setDriver(profileRes.data);
        if (reviewsRes.success) {
          setStats(reviewsRes.data.stats);
          setReviews(reviewsRes.data.reviews || []);
        }
      } finally { setLoading(false); }
    };
    fetchAll();

    if (isPassenger) {
      apiClient.get(`/favorites/${driverId}`)
        .then(res => setIsFav(res.data?.isFavorite || false))
        .catch(() => {});
      apiClient.get(`/reviews/eligible/${driverId}`)
        .then(res => { if (res.success) setEligible(res.data); })
        .catch(() => {});
    }
  }, [driverId]);

  const toggleFav = async () => {
    if (isFav) { await apiClient.delete(`/favorites/${driverId}`); setIsFav(false); }
    else        { await apiClient.post('/favorites', { driverId }); setIsFav(true); }
  };

  if (loading) return (
    <ScreenLayout navigation={navigation} title="Profil chauffeur" bgColor={C.bg}>
      <ActivityIndicator color={C.accent} size="large" style={{ marginTop: 60 }} />
    </ScreenLayout>
  );

  if (!driver) return (
    <ScreenLayout navigation={navigation} title="Profil chauffeur" bgColor={C.bg}>
      <Text style={{ color: C.muted, textAlign: 'center', marginTop: 40 }}>Chauffeur non trouvé</Text>
    </ScreenLayout>
  );

  const allTags = driver.driverReviews?.flatMap(r => r.tags) || [];
  const tagCounts = allTags.reduce((acc, t) => ({ ...acc, [t]: (acc[t] || 0) + 1 }), {});
  const topTags = Object.entries(tagCounts).sort((a, b) => b[1] - a[1]).slice(0, 4);

  return (
    <ScreenLayout navigation={navigation} title="Profil chauffeur" bgColor={C.bg}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 100 }} showsVerticalScrollIndicator={false}>

        {/* Header profil */}
        <View style={s.profileHeader}>
          <View style={s.avatarCircle}>
            <Text style={s.avatarLetter}>{driver.name?.[0]?.toUpperCase()}</Text>
          </View>
          <Text style={s.driverName}>{driver.name}</Text>
          <View style={s.ratingRow}>
            <Text style={{ color: C.yellow, fontSize: f(18) }}>
              {Array.from({ length: 5 }, (_, i) => (
                <Text key={i} style={{ color: i < Math.round(driver.rating || 0) ? C.yellow : C.border }}>★</Text>
              ))}
            </Text>
            <Text style={s.ratingNum}>{driver.rating?.toFixed(1)}</Text>
          </View>

          {/* Actions */}
          <View style={s.actionRow}>
            {isPassenger && (
              <TouchableOpacity style={[s.actionBtn, isFav && s.actionBtnActive]} onPress={toggleFav} activeOpacity={0.8}>
                <Text style={{ fontSize: f(16) }}>{isFav ? '💔' : '❤️'}</Text>
                <Text style={[s.actionBtnText, isFav && { color: '#E74C3C' }]}>
                  {isFav ? 'Retirer' : 'Favoris'}
                </Text>
              </TouchableOpacity>
            )}
            {isPassenger && eligible?.eligible && (
              <TouchableOpacity
                style={[s.actionBtn, s.rateBtn]}
                onPress={() => navigation.navigate('Rating', { rideId: eligible.rideId, driverName: driver.name })}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: f(16) }}>⭐</Text>
                <Text style={[s.actionBtnText, { color: C.yellow }]}>Évaluer</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Stats rapides */}
        <View style={s.statsRow}>
          {[
            { label: 'Courses', value: driver.totalTrips, emoji: '🚗' },
            { label: 'Avis',    value: stats?.total ?? driver.driverReviews?.length ?? 0, emoji: '💬' },
            { label: 'Note',    value: (driver.rating || 0).toFixed(1), emoji: '⭐' },
          ].map(stat => (
            <View key={stat.label} style={s.statCard}>
              <Text style={{ fontSize: f(22), marginBottom: 4 }}>{stat.emoji}</Text>
              <Text style={s.statValue}>{stat.value}</Text>
              <Text style={s.statLabel}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Véhicule */}
        {driver.vehicle && (
          <View style={s.vehicleCard}>
            <Text style={s.sectionTitle}>🚗 Véhicule</Text>
            <Text style={s.vehicleMain}>{driver.vehicle.type} · {driver.vehicle.brand} {driver.vehicle.model}</Text>
            <Text style={s.vehicleSub}>{driver.vehicle.color} · {driver.vehicle.year} · {driver.vehicle.plateNumber}</Text>
          </View>
        )}

        {/* Résumé des évaluations avec barres */}
        <RatingSummary stats={stats} />

        {/* Top tags */}
        {topTags.length > 0 && (
          <View style={s.tagsSection}>
            <Text style={s.sectionTitle}>Qualités les plus citées</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {topTags.map(([tag, count]) => (
                <View key={tag} style={s.tagBadge}>
                  <Text style={s.tagText}>{TAG_LABELS[tag] || tag} <Text style={s.tagCount}>({count})</Text></Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Derniers avis */}
        <View style={s.reviewsSection}>
          <Text style={s.sectionTitle}>Derniers avis</Text>
          {reviews.length === 0 ? (
            <View style={[s.reviewCard, { alignItems: 'center' }]}>
              <Text style={{ color: C.muted }}>Aucun avis pour le moment</Text>
            </View>
          ) : (
            reviews.map(review => (
              <View key={review.id} style={s.reviewCard}>
                <View style={s.reviewHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={s.reviewAvatar}>
                      <Text style={s.reviewAvatarLetter}>{review.passenger?.name?.[0]?.toUpperCase()}</Text>
                    </View>
                    <View>
                      <Text style={s.reviewerName}>{review.passenger?.name}</Text>
                      <Text style={s.reviewDate}>
                        {new Date(review.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
                      </Text>
                    </View>
                  </View>
                  {/* Étoiles de la note */}
                  <View style={s.reviewStars}>
                    {[1, 2, 3, 4, 5].map(i => (
                      <Text key={i} style={{ fontSize: f(14), color: i <= review.score ? C.yellow : C.border }}>★</Text>
                    ))}
                  </View>
                </View>

                {review.comment && (
                  <Text style={s.reviewComment}>"{review.comment}"</Text>
                )}

                {review.tags?.length > 0 && (
                  <View style={s.reviewTagsRow}>
                    {review.tags.map(tag => (
                      <View key={tag} style={s.reviewTagChip}>
                        <Text style={s.reviewTagText}>{TAG_LABELS[tag] || tag}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            ))
          )}
        </View>

        <View style={{ height: 30 }} />
      </ScrollView>
    </ScreenLayout>
  );
}

const s = StyleSheet.create({
  profileHeader:  { alignItems: 'center', padding: 24, paddingBottom: 16 },
  avatarCircle:   { width: 86, height: 86, borderRadius: 43, backgroundColor: '#E8593C20', borderWidth: 2.5, borderColor: '#E8593C60', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  avatarLetter:   { color: C.accent, fontSize: f(34), fontWeight: '800' },
  driverName:     { color: C.fg, fontSize: f(22), fontWeight: '700', marginBottom: 8 },
  ratingRow:      { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  ratingNum:      { color: C.yellow, fontSize: f(18), fontWeight: '700' },

  actionRow:      { flexDirection: 'row', gap: 10 },
  actionBtn:      { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 20, borderWidth: 1.5, borderColor: C.border, backgroundColor: '#E8593C10' },
  actionBtnActive:{ borderColor: '#E74C3C', backgroundColor: '#E74C3C10' },
  actionBtnText:  { color: C.accent, fontSize: f(13), fontWeight: '600' },
  rateBtn:        { borderColor: '#F5A62360', backgroundColor: '#F5A62310' },

  statsRow:       { flexDirection: 'row', gap: 10, paddingHorizontal: 20, marginBottom: 16 },
  statCard:       { flex: 1, backgroundColor: C.card, borderRadius: 16, padding: 14, alignItems: 'center' },
  statValue:      { color: C.fg, fontSize: f(20), fontWeight: '700' },
  statLabel:      { color: C.muted, fontSize: f(11), marginTop: 2 },

  vehicleCard:    { backgroundColor: C.card, borderRadius: 18, padding: 16, marginHorizontal: 20, marginBottom: 16 },
  vehicleMain:    { color: C.fg, fontSize: f(14), marginTop: 8 },
  vehicleSub:     { color: C.muted, fontSize: f(13), marginTop: 4 },

  summaryCard:    { backgroundColor: C.card, borderRadius: 18, padding: 16, marginHorizontal: 20, marginBottom: 16 },
  summaryRow:     { flexDirection: 'row', gap: 16, marginTop: 12 },
  scoreBlock:     { alignItems: 'center', justifyContent: 'center', width: 80 },
  scoreBig:       { color: C.fg, fontSize: f(42), fontWeight: '800', lineHeight: f(50) },
  totalCount:     { color: C.muted, fontSize: f(11), marginTop: 4 },
  barsBlock:      { flex: 1, justifyContent: 'center', gap: 4 },

  distRow:        { flexDirection: 'row', alignItems: 'center', gap: 8 },
  distLabel:      { color: C.muted, fontSize: f(11), width: 28, textAlign: 'right' },
  distTrack:      { flex: 1, height: 7, backgroundColor: '#1A1A2E', borderRadius: 4, overflow: 'hidden' },
  distFill:       { height: '100%', borderRadius: 4, minWidth: 2 },
  distCount:      { color: C.muted, fontSize: f(11), width: 22, textAlign: 'right' },

  sectionTitle:   { color: C.fg, fontWeight: '700', fontSize: f(15) },

  tagsSection:    { paddingHorizontal: 20, marginBottom: 16 },
  tagBadge:       { backgroundColor: '#E8593C15', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: '#E8593C30' },
  tagText:        { color: C.accent, fontSize: f(12), fontWeight: '500' },
  tagCount:       { color: '#E8593C80', fontWeight: '400' },

  reviewsSection: { paddingHorizontal: 20 },
  reviewCard:     { backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10 },
  reviewHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 },
  reviewAvatar:   { width: 32, height: 32, borderRadius: 16, backgroundColor: '#3B8BD420', alignItems: 'center', justifyContent: 'center' },
  reviewAvatarLetter: { color: '#3B8BD4', fontWeight: 'bold', fontSize: f(13) },
  reviewerName:   { color: C.fg, fontWeight: '600', fontSize: f(13) },
  reviewDate:     { color: C.muted, fontSize: f(11), marginTop: 1 },
  reviewStars:    { flexDirection: 'row', gap: 1 },
  reviewComment:  { color: C.muted, fontSize: f(13), lineHeight: 20, fontStyle: 'italic', marginBottom: 8 },
  reviewTagsRow:  { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  reviewTagChip:  { backgroundColor: '#1A1A2E', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 },
  reviewTagText:  { color: C.muted, fontSize: f(10) },
});
