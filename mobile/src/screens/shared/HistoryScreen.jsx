import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/auth.store';

const C = { bg: '#0D0D1A', card: '#12121F', accent: '#E8593C', line: '#1E1E3A', fg: '#EEEEF5', muted: '#6B6B80', success: '#22C55E', warning: '#F59E0B', info: '#3B82F6' };

const STATUS_CONFIG = {
  COMPLETED:   { label: 'Terminée',    color: C.success, bg: `${C.success}18` },
  CANCELLED:   { label: 'Annulée',     color: '#E74C3C', bg: '#E74C3C18' },
  PENDING:     { label: 'En attente',  color: C.warning, bg: `${C.warning}18` },
  NEGOTIATING: { label: 'Négociation', color: C.warning, bg: `${C.warning}18` },
  ACCEPTED:    { label: 'Acceptée',    color: C.info,    bg: `${C.info}18` },
  STARTED:     { label: 'En cours',    color: C.success, bg: `${C.success}18` },
};

const RideCard = ({ ride, isDriver, onPress, onRepeat }) => {
  const cfg = STATUS_CONFIG[ride.status] || STATUS_CONFIG.PENDING;
  const date = new Date(ride.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <TouchableOpacity onPress={onPress}
      style={{ backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 10, borderWidth: 1, borderColor: C.line }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <View style={{ flex: 1, marginRight: 10 }}>
          <Text style={{ color: C.fg, fontWeight: '600', fontSize: 13, marginBottom: 3 }} numberOfLines={1}>📍 {ride.pickupAddress}</Text>
          <Text style={{ color: C.muted, fontSize: 12 }} numberOfLines={1}>🎯 {ride.dropoffAddress}</Text>
        </View>
        <View style={{ backgroundColor: cfg.bg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 }}>
          <Text style={{ color: cfg.color, fontSize: 11, fontWeight: '600' }}>{cfg.label}</Text>
        </View>
      </View>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <Text style={{ color: C.muted, fontSize: 11 }}>{date}</Text>
          {isDriver && ride.passenger && (
            <Text style={{ color: C.muted, fontSize: 11, marginTop: 2 }}>👤 {ride.passenger.name}</Text>
          )}
          {!isDriver && ride.driver && (
            <Text style={{ color: C.muted, fontSize: 11, marginTop: 2 }}>🚗 {ride.driver.name}</Text>
          )}
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          {ride.finalPrice ? (
            <Text style={{ color: C.warning, fontSize: 17, fontWeight: 'bold' }}>
              {ride.finalPrice.toLocaleString()} <Text style={{ fontSize: 11 }}>F</Text>
            </Text>
          ) : (
            <Text style={{ color: C.muted, fontSize: 12 }}>Budget : {ride.passengerBudget?.toLocaleString()} F</Text>
          )}
          {ride.distanceKm ? (
            <Text style={{ color: C.muted, fontSize: 10, marginTop: 2 }}>{ride.distanceKm} km</Text>
          ) : null}
        </View>
      </View>

      {/* Note */}
      {ride.review && (
        <View style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: `${C.line}80`, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={{ color: C.warning, fontSize: 12 }}>{'⭐'.repeat(ride.review.score)}</Text>
          {ride.review.comment && <Text style={{ color: C.muted, fontSize: 11, flex: 1 }} numberOfLines={1}>"{ride.review.comment}"</Text>}
        </View>
      )}

      {/* Répéter */}
      {!isDriver && ride.status === 'COMPLETED' && onRepeat && (
        <TouchableOpacity
          onPress={() => onRepeat(ride)}
          style={{ marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: `${C.line}80`, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }}
        >
          <Ionicons name="refresh" size={13} color={C.accent} />
          <Text style={{ color: C.accent, fontSize: 12, fontWeight: '600' }}>Répéter ce trajet</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

const StatBadge = ({ label, value, color }) => (
  <View style={{ flex: 1, backgroundColor: C.card, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: C.line, alignItems: 'center' }}>
    <Text style={{ color: color || C.fg, fontSize: 16, fontWeight: '700' }}>{value}</Text>
    <Text style={{ color: C.muted, fontSize: 10, marginTop: 2, textAlign: 'center' }}>{label}</Text>
  </View>
);

const FILTERS = [
  { key: 'all',        label: 'Toutes' },
  { key: 'COMPLETED',  label: 'Terminées' },
  { key: 'CANCELLED',  label: 'Annulées' },
  { key: 'PENDING',    label: 'En attente' },
];

export default function HistoryScreen({ navigation }) {
  const { user }    = useAuthStore();
  const isDriver    = user?.role === 'DRIVER';

  const [rides,      setRides]      = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter,     setFilter]     = useState('all');
  const [search,     setSearch]     = useState('');

  const fetchRides = useCallback(async () => {
    try {
      const endpoint = isDriver ? '/rides/my-driver-rides' : '/rides/my-rides';
      const res = await apiClient.get(endpoint, { params: { status: filter !== 'all' ? filter : undefined } });
      if (res.success) setRides(res.data || []);
    } catch {}
    finally { setLoading(false); setRefreshing(false); }
  }, [filter, isDriver]);

  useEffect(() => { fetchRides(); }, [fetchRides]);

  // Filtrage local par recherche textuelle
  const displayed = useMemo(() => {
    if (!search.trim()) return rides;
    const q = search.trim().toLowerCase();
    return rides.filter(r =>
      r.pickupAddress?.toLowerCase().includes(q) ||
      r.dropoffAddress?.toLowerCase().includes(q) ||
      r.passenger?.name?.toLowerCase().includes(q) ||
      r.driver?.name?.toLowerCase().includes(q)
    );
  }, [rides, search]);

  // Stats
  const stats = useMemo(() => {
    const completed  = rides.filter(r => r.status === 'COMPLETED');
    const totalFcfa  = completed.reduce((s, r) => s + (r.finalPrice || 0), 0);
    return { total: rides.length, completed: completed.length, totalFcfa };
  }, [rides]);

  if (loading) return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}>
      <ActivityIndicator size="large" color={C.accent} />
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 0 }}>
        <Text style={{ color: C.fg, fontSize: 22, fontWeight: '700', marginBottom: 14 }}>
          {isDriver ? 'Mes courses' : 'Mes trajets'}
        </Text>

        {/* Stats */}
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <StatBadge label="Total"     value={stats.total}     />
          <StatBadge label="Terminées" value={stats.completed} color={C.success} />
          {isDriver
            ? <StatBadge label="Gains totaux" value={`${stats.totalFcfa.toLocaleString()} F`} color={C.warning} />
            : <StatBadge label="Dépensé"      value={`${stats.totalFcfa.toLocaleString()} F`} color={C.warning} />
          }
        </View>

        {/* Barre de recherche */}
        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.line, paddingHorizontal: 12, marginBottom: 12, height: 44 }}>
          <Ionicons name="search" size={16} color={C.muted} style={{ marginRight: 8 }} />
          <TextInput
            style={{ flex: 1, color: C.fg, fontSize: 14 }}
            placeholder="Rechercher une adresse, un nom..."
            placeholderTextColor={C.muted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={16} color={C.muted} />
            </TouchableOpacity>
          )}
        </View>

        {/* Filtres */}
        <FlatList
          horizontal showsHorizontalScrollIndicator={false}
          data={FILTERS}
          keyExtractor={f => f.key}
          style={{ marginBottom: 14 }}
          renderItem={({ item: f }) => (
            <TouchableOpacity onPress={() => setFilter(f.key)}
              style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginRight: 8, borderWidth: 1.5,
                borderColor: filter === f.key ? C.accent : C.line,
                backgroundColor: filter === f.key ? `${C.accent}18` : C.card }}>
              <Text style={{ color: filter === f.key ? C.accent : C.muted, fontSize: 13, fontWeight: '500' }}>{f.label}</Text>
            </TouchableOpacity>
          )}
        />
      </View>

      <FlatList
        data={displayed}
        keyExtractor={r => r.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchRides(); }} tintColor={C.accent} />}
        renderItem={({ item }) => (
          <RideCard
            ride={item}
            isDriver={isDriver}
            onPress={() => {
              if (item.status === 'COMPLETED') {
                if (!item.review && !isDriver) {
                  navigation.navigate('Rating', { rideId: item.id, driverName: item.driver?.name, ride: item });
                } else {
                  navigation.navigate('RideReceipt', { ride: item });
                }
              }
            }}
            onRepeat={!isDriver ? (ride) => {
              navigation.navigate('PassengerHome', {
                prefill: {
                  pickupText:   ride.pickupAddress,
                  dropoffText:  ride.dropoffAddress,
                  pickupCoord:  { lat: ride.pickupLat,  lng: ride.pickupLng },
                  dropoffCoord: { lat: ride.dropoffLat, lng: ride.dropoffLng },
                  budget: String(ride.passengerBudget),
                },
              });
            } : undefined}
          />
        )}
        ListEmptyComponent={
          <View style={{ alignItems: 'center', paddingTop: 60 }}>
            <Text style={{ fontSize: 48, marginBottom: 12 }}>🗂️</Text>
            <Text style={{ color: C.fg, fontWeight: '600', marginBottom: 6 }}>
              {search ? 'Aucun résultat' : 'Aucune course'}
            </Text>
            <Text style={{ color: C.muted, textAlign: 'center', fontSize: 13 }}>
              {search
                ? `Aucune course ne correspond à "${search}"`
                : isDriver ? 'Vos courses apparaîtront ici' : 'Commandez votre première course depuis l\'accueil'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}
