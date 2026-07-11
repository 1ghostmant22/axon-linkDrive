import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, Image, ActivityIndicator, StyleSheet, RefreshControl } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';

const C = {
  bg:     '#0D0D1A',
  card:   '#12121F',
  accent: '#E8593C',
  green:  '#22C55E',
  fg:     '#EEEEF5',
  muted:  '#6B6B80',
  border: '#1E1E3A',
};

const RANK_EMOJI = { 1: '🥇', 2: '🥈', 3: '🥉' };

function StarBar({ rating }) {
  const filled = Math.round(rating);
  return (
    <Text style={s.stars}>
      {Array.from({ length: 5 }, (_, i) => i < filled ? '⭐' : '☆').join('')}
    </Text>
  );
}

// ── Onglet chauffeurs en ligne ───────────────────────────────────
function OnlineDriversTab({ navigation }) {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const res = await apiClient.get('/drivers/available');
      if (res.success) setDrivers(res.data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, []);

  const renderDriver = ({ item }) => (
    <TouchableOpacity
      style={s.card}
      onPress={() => navigation.navigate('DriverProfile', { driverId: item.id })}
      activeOpacity={0.8}
    >
      {/* Avatar + badge en ligne */}
      <View style={{ position: 'relative', marginRight: 12 }}>
        <View style={s.avatarWrap}>
          {item.avatar
            ? <Image source={{ uri: item.avatar }} style={s.avatar} />
            : <Text style={s.avatarLetter}>{item.name?.[0]?.toUpperCase()}</Text>}
        </View>
        <View style={s.onlineDot} />
      </View>

      {/* Infos */}
      <View style={s.infoCol}>
        <View style={s.nameRow}>
          <Text style={s.name}>{item.name}</Text>
          <View style={s.onlineBadge}>
            <Text style={s.onlineBadgeText}>En ligne</Text>
          </View>
        </View>
        <StarBar rating={item.rating || 0} />
        <Text style={s.meta}>
          {item.totalTrips} course{item.totalTrips !== 1 ? 's' : ''}
          {item.vehicle ? ` · ${item.vehicle.type} · ${item.vehicle.brand} ${item.vehicle.model}` : ''}
        </Text>
        {item.vehicle?.color && (
          <Text style={s.meta}>Couleur : {item.vehicle.color}</Text>
        )}
      </View>

      {/* Note */}
      <View style={s.scoreCol}>
        <Text style={s.score}>{(item.rating || 0).toFixed(1)}</Text>
        <Text style={s.scoreMax}>/ 5.0</Text>
      </View>
    </TouchableOpacity>
  );

  if (loading) return <ActivityIndicator size="large" color={C.accent} style={{ marginTop: 60 }} />;

  return (
    <FlatList
      style={{ flex: 1 }}
      data={drivers}
      keyExtractor={item => item.id}
      renderItem={renderDriver}
      contentContainerStyle={s.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={C.accent} />}
      ListHeaderComponent={
        <Text style={{ color: C.muted, fontSize: f(12), marginBottom: 12 }}>
          {drivers.length} chauffeur{drivers.length !== 1 ? 's' : ''} disponible{drivers.length !== 1 ? 's' : ''} maintenant
        </Text>
      }
      ListEmptyComponent={
        <View style={{ alignItems: 'center', paddingVertical: 60 }}>
          <Text style={{ fontSize: 48, marginBottom: 12 }}>🚗</Text>
          <Text style={{ color: C.fg, fontSize: f(16), fontWeight: '700', marginBottom: 6 }}>Aucun chauffeur disponible</Text>
          <Text style={{ color: C.muted, fontSize: f(13), textAlign: 'center' }}>Tous les chauffeurs sont hors ligne pour le moment</Text>
        </View>
      }
    />
  );
}

// ── Onglet classement ────────────────────────────────────────────
function LeaderboardTab({ navigation }) {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async (isRefresh = false) => {
    if (!isRefresh) setLoading(true);
    try {
      const res = await apiClient.get('/reviews/leaderboard');
      if (res.success) setDrivers(res.data);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, []);

  const renderDriver = ({ item }) => {
    const isTop3 = item.rank <= 3;
    return (
      <TouchableOpacity
        style={[s.card, isTop3 && s.cardTop]}
        onPress={() => navigation.navigate('DriverProfile', { driverId: item.id })}
        activeOpacity={0.8}
      >
        <View style={s.rankCol}>
          {isTop3
            ? <Text style={s.rankEmoji}>{RANK_EMOJI[item.rank]}</Text>
            : <Text style={s.rankNum}>#{item.rank}</Text>}
        </View>

        <View style={s.avatarWrap}>
          {item.avatar
            ? <Image source={{ uri: item.avatar }} style={s.avatar} />
            : <Text style={s.avatarLetter}>{item.name?.[0]?.toUpperCase()}</Text>}
        </View>

        <View style={s.infoCol}>
          <View style={s.nameRow}>
            <Text style={s.name}>{item.name}</Text>
            {item.hasActiveSub && (
              <View style={s.badge}>
                <Text style={s.badgeText}>Abonné</Text>
              </View>
            )}
          </View>
          <StarBar rating={item.rating} />
          <Text style={s.meta}>
            {item.totalTrips} courses · {item.reviewCount} avis
            {item.topTag ? ` · ${item.topTag}` : ''}
          </Text>
          {item.vehicle && (
            <Text style={s.meta}>{item.vehicle.type} · {item.vehicle.brand} {item.vehicle.model}</Text>
          )}
        </View>

        <View style={s.scoreCol}>
          <Text style={[s.score, isTop3 && s.scoreTop]}>{item.rating.toFixed(1)}</Text>
          <Text style={s.scoreMax}>/ 5.0</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading) return <ActivityIndicator size="large" color={C.accent} style={{ marginTop: 60 }} />;

  return (
    <FlatList
      style={{ flex: 1 }}
      data={drivers}
      keyExtractor={item => item.id}
      renderItem={renderDriver}
      contentContainerStyle={s.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(true); }} tintColor={C.accent} />}
      ListEmptyComponent={
        <Text style={s.empty}>Aucun chauffeur disponible</Text>
      }
    />
  );
}

// ── Écran principal ──────────────────────────────────────────────
export default function LeaderboardScreen({ navigation }) {
  const [tab, setTab] = useState('online');

  return (
    <ScreenLayout navigation={navigation} title="Chauffeurs" bgColor="#0D0D1A">
      {/* Header */}
      <View style={s.header}>
        <Text style={s.title}>
          {tab === 'online' ? '🟢 Chauffeurs disponibles' : '🏆 Meilleurs Chauffeurs'}
        </Text>
        <Text style={s.subtitle}>
          {tab === 'online' ? 'Chauffeurs actuellement en ligne' : 'Classés par note et nombre de courses'}
        </Text>
      </View>

      {/* Sélecteur d'onglet */}
      <View style={s.tabBar}>
        <TouchableOpacity
          style={[s.tabBtn, tab === 'online' && s.tabBtnActive]}
          onPress={() => setTab('online')}
          activeOpacity={0.8}
        >
          <Text style={[s.tabLabel, tab === 'online' && s.tabLabelActive]}>🟢 En ligne</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.tabBtn, tab === 'ranking' && s.tabBtnActive]}
          onPress={() => setTab('ranking')}
          activeOpacity={0.8}
        >
          <Text style={[s.tabLabel, tab === 'ranking' && s.tabLabelActive]}>🏆 Classement</Text>
        </TouchableOpacity>
      </View>

      {tab === 'online'
        ? <OnlineDriversTab navigation={navigation} />
        : <LeaderboardTab navigation={navigation} />}
    </ScreenLayout>
  );
}

const s = StyleSheet.create({
  header:      { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  title:       { color: '#EEEEF5', fontSize: f(20), fontWeight: '700' },
  subtitle:    { color: C.muted,   fontSize: f(13), marginTop: 2 },

  tabBar:      { flexDirection: 'row', marginHorizontal: 16, marginBottom: 4, backgroundColor: '#1A1A2E', borderRadius: 14, padding: 4 },
  tabBtn:      { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 10 },
  tabBtnActive:{ backgroundColor: C.accent },
  tabLabel:    { color: C.muted, fontSize: f(13), fontWeight: '600' },
  tabLabelActive:{ color: 'white' },

  list:        { padding: 16, paddingTop: 8, paddingBottom: 100 },
  empty:       { color: C.muted, textAlign: 'center', paddingVertical: 48, fontSize: f(14) },

  card:        { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: C.border },
  cardTop:     { borderColor: `${C.accent}50` },

  rankCol:     { width: 36, alignItems: 'center', marginRight: 10 },
  rankEmoji:   { fontSize: f(24) },
  rankNum:     { color: C.muted, fontSize: f(15), fontWeight: '700' },

  avatarWrap:  { width: 46, height: 46, borderRadius: 23, backgroundColor: '#1E1E3A', alignItems: 'center', justifyContent: 'center', marginRight: 12, overflow: 'hidden' },
  avatar:      { width: 46, height: 46, borderRadius: 23 },
  avatarLetter:{ color: '#EEEEF5', fontSize: f(18), fontWeight: '700' },

  onlineDot:   { position: 'absolute', bottom: 2, right: 14, width: 10, height: 10, borderRadius: 5, backgroundColor: C.green, borderWidth: 2, borderColor: C.card },
  onlineBadge: { backgroundColor: `${C.green}20`, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  onlineBadgeText: { color: C.green, fontSize: f(11), fontWeight: '600' },

  infoCol:     { flex: 1 },
  nameRow:     { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  name:        { color: '#EEEEF5', fontWeight: '700', fontSize: f(14) },
  badge:       { backgroundColor: `${C.accent}25`, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  badgeText:   { color: C.accent, fontSize: f(11), fontWeight: '600' },
  stars:       { fontSize: f(12), marginBottom: 2 },
  meta:        { color: C.muted, fontSize: f(11), marginTop: 1 },

  scoreCol:    { alignItems: 'flex-end' },
  score:       { color: '#EEEEF5', fontSize: f(24), fontWeight: '700' },
  scoreTop:    { color: C.accent },
  scoreMax:    { color: C.muted, fontSize: f(11) },
});
