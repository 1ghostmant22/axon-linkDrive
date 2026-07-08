import React from 'react';
import { View, Text, TouchableOpacity, Share, ScrollView, Platform } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import { useAuthStore } from '../../store/auth.store';

const Row = ({ label, value, bold, color }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#2D2D4E20' }}>
    <Text style={{ color: '#8A8A9A', fontSize: f(13) }}>{label}</Text>
    <Text style={{ color: color || 'white', fontSize: f(13), fontWeight: bold ? 'bold' : '500' }}>{value}</Text>
  </View>
);

export default function RideReceiptScreen({ navigation, route }) {
  const ride = route.params?.ride;
  const { user } = useAuthStore();
  const isDriver = user?.role === 'DRIVER';
  const homeTab = isDriver ? 'DriverTabs' : 'PassengerTabs';

  if (!ride) {
    return (
      <ScreenLayout navigation={navigation} title="Reçu de course" bgColor="#1A1A2E">
        <Text style={{ color: '#8A8A9A' }}>Aucune donnée de course</Text>
      </ScreenLayout>
    );
  }

  const date = new Date(ride.completedAt || ride.createdAt);
  const duration = ride.startedAt && ride.completedAt
    ? Math.round((new Date(ride.completedAt) - new Date(ride.startedAt)) / 60000)
    : null;

  const handleShare = async () => {
    const msg = `🧾 Reçu Axon Link Drive\n📅 ${date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' })}\n📍 ${ride.pickupAddress} → ${ride.dropoffAddress}\n💰 ${ride.finalPrice?.toLocaleString()} FCFA\n🚗 Chauffeur : ${ride.driver?.name || '—'}\n⭐ Note : ${ride.review?.score || '—'}/5`;
    try { await Share.share({ message: msg }); } catch {}
  };

  return (
    <ScreenLayout navigation={navigation} title="Reçu de course" bgColor="#1A1A2E">
      <ScrollView style={Platform.OS !== 'web' ? { flex: 1 } : undefined} contentContainerStyle={{ padding: 20 }}>
        {/* Header */}
        <View style={{ alignItems: 'center', marginBottom: 24 }}>
          <View style={{
            width: 70, height: 70, borderRadius: 35, backgroundColor: '#22C55E20',
            alignItems: 'center', justifyContent: 'center', marginBottom: 14,
            borderWidth: 2, borderColor: '#22C55E40',
          }}>
            <Text style={{ fontSize: f(32) }}>✅</Text>
          </View>
          <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold' }}>Course terminée</Text>
          <Text style={{ color: '#8A8A9A', fontSize: f(13), marginTop: 4 }}>
            {date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>

        {/* Montant */}
        <View style={{
          backgroundColor: '#2D2D4E', borderRadius: 20, padding: 24, alignItems: 'center',
          marginBottom: 20, borderWidth: 1, borderColor: '#E8593C30',
        }}>
          <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 6 }}>Montant payé</Text>
          <Text style={{ color: '#E8593C', fontSize: f(36), fontWeight: 'bold' }}>
            {ride.finalPrice?.toLocaleString() || '—'}
          </Text>
          <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>FCFA</Text>
        </View>

        {/* Détails */}
        <View style={{ backgroundColor: '#2D2D4E', borderRadius: 18, padding: 18, marginBottom: 20 }}>
          <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15), marginBottom: 10 }}>Détails du trajet</Text>
          <Row label="Départ" value={ride.pickupAddress?.split(',')[0] || '—'} />
          <Row label="Arrivée" value={ride.dropoffAddress?.split(',')[0] || '—'} />
          <Row label="Budget initial" value={`${ride.passengerBudget?.toLocaleString()} FCFA`} />
          <Row label="Prix négocié" value={`${ride.finalPrice?.toLocaleString()} FCFA`} bold color="#E8593C" />
          {ride.distanceKm && <Row label="Distance" value={`${ride.distanceKm} km`} />}
          {duration && <Row label="Durée" value={`${duration} min`} />}
        </View>

        {/* Chauffeur */}
        {ride.driver && (
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 18, padding: 18, marginBottom: 20 }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15), marginBottom: 12 }}>Chauffeur</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#E8593C20', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: '#E8593C', fontWeight: 'bold', fontSize: f(18) }}>
                  {ride.driver.name?.[0]?.toUpperCase()}
                </Text>
              </View>
              <View>
                <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15) }}>{ride.driver.name}</Text>
                <Text style={{ color: '#8A8A9A', fontSize: f(12) }}>
                  ⭐ {ride.driver.rating?.toFixed(1)}
                  {ride.driver.vehicle ? ` · ${ride.driver.vehicle.type} ${ride.driver.vehicle.brand}` : ''}
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* ID course */}
        <View style={{ backgroundColor: '#2D2D4E', borderRadius: 14, padding: 14, marginBottom: 24 }}>
          <Row label="Réf. course" value={`#${ride.id?.slice(0, 8).toUpperCase()}`} />
        </View>

        {/* Actions */}
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
          <TouchableOpacity
            onPress={handleShare}
            style={{ flex: 1, backgroundColor: '#2D2D4E', borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: '#3D3D5E' }}
          >
            <Text style={{ color: 'white', fontWeight: '600' }}>📤 Partager</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => navigation.replace(homeTab)}
            style={{ flex: 1, backgroundColor: '#E8593C', borderRadius: 16, paddingVertical: 16, alignItems: 'center' }}
          >
            <Text style={{ color: 'white', fontWeight: 'bold' }}>🏠 Accueil</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity
          onPress={() => navigation.navigate('Dispute', {
            rideId: ride.id,
            rideSummary: `Course #${ride.id?.slice(0, 8).toUpperCase()} · ${ride.pickupAddress?.split(',')[0]} → ${ride.dropoffAddress?.split(',')[0]}`,
          })}
          style={{ backgroundColor: '#2D2D4E', borderRadius: 16, paddingVertical: 14, alignItems: 'center', marginBottom: 32, borderWidth: 1, borderColor: '#E74C3C30' }}
        >
          <Text style={{ color: '#E74C3C', fontWeight: '600' }}>⚠️ Signaler un problème</Text>
        </TouchableOpacity>
      </ScrollView>
    </ScreenLayout>
  );
}
