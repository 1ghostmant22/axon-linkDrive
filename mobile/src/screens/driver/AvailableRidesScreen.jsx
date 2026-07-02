import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useNegotiationStore } from '../../store/negotiation.store';
import { getSocket } from '../../services/socket.service';
import apiClient from '../../api/client';

export default function AvailableRidesScreen({ navigation }) {
  const [rides, setRides] = useState([]);
  const [prices, setPrices] = useState({});
  const [messages, setMessages] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(null);
  const [counterOffers, setCounterOffers] = useState({});
  const [isOnline, setIsOnline] = useState(false);
  const [todayEarnings, setTodayEarnings] = useState(null);
  const [announcement, setAnnouncement] = useState(null);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const { makeOffer } = useNegotiationStore();

  useEffect(() => {
    apiClient.get('/wallet/earnings').then(res => {
      if (res.success) setTodayEarnings(res.data.today?.amount ?? 0);
    }).catch(() => {});
    apiClient.get('/announcements/latest').then(res => { if (res.success && res.data) setAnnouncement(res.data); }).catch(() => {});
  }, []);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setLoading(false); return; }
      const loc = await Location.getCurrentPositionAsync({});
      const socket = getSocket();

      socket?.emit('driver:online', { lat: loc.coords.latitude, lng: loc.coords.longitude });
      setIsOnline(true);
      apiClient.patch('/users/me/availability', { isOnline: true }).catch(() => {});

      // Nouvelle course disponible
      socket?.on('ride:new', async ({ rideId }) => {
        try {
          const res = await apiClient.get(`/rides/${rideId}`);
          if (res.success) setRides(prev => prev.find(r => r.id === rideId) ? prev : [res.data, ...prev]);
        } catch {}
      });

      // Contre-offre du passager
      socket?.on('offer:countered', ({ offerId, rideId, newPrice, round }) => {
        setCounterOffers(prev => ({ ...prev, [rideId]: { offerId, newPrice, round } }));
        Alert.alert(
          '🔄 Contre-offre !',
          `Le passager propose ${newPrice.toLocaleString()} FCFA (tour ${round})`,
          [
            { text: 'Refuser', style: 'cancel', onPress: async () => {
              try { await apiClient.patch(`/offers/${offerId}/reject`); } catch {}
              setCounterOffers(prev => { const n = { ...prev }; delete n[rideId]; return n; });
            }},
            { text: 'Accepter', onPress: async () => {
              try {
                const res = await apiClient.patch(`/offers/${offerId}/accept`);
                if (res.success) navigation.navigate('RideInProgress', { ride: res.data.ride });
              } catch (err) { Alert.alert('Erreur', err.message); }
              setCounterOffers(prev => { const n = { ...prev }; delete n[rideId]; return n; });
            }},
          ]
        );
      });

      // Course confirmée
      socket?.on('ride:confirmed', ({ rideId }) => {
        setRides(prev => prev.filter(r => r.id !== rideId));
        navigation.navigate('RideInProgress', { rideId });
      });

      // Offre rejetée
      socket?.on('offer:rejected', ({ offerId }) => {
        Alert.alert('Offre refusée', 'Le passager a décliné votre offre');
      });

      const res = await apiClient.get('/rides/nearby');
      if (res.success) setRides(res.data);
      setLoading(false);
    })();
    return () => {
      const socket = getSocket();
      socket?.off('ride:new');
      socket?.off('offer:countered');
      socket?.off('ride:confirmed');
      socket?.off('offer:rejected');
    };
  }, []);

  const handleOffer = async (ride) => {
    if (!prices[ride.id]) return Alert.alert('Entrez votre prix');
    const price = parseInt(prices[ride.id]);
    if (price < 100) return Alert.alert('Prix trop bas', 'Minimum 100 FCFA');
    setSubmitting(ride.id);
    try {
      const res = await makeOffer(ride.id, price, messages[ride.id]);
      if (res.success) {
        Alert.alert('Offre envoyée ✓', `${price.toLocaleString()} FCFA proposé`);
        setRides(prev => prev.filter(r => r.id !== ride.id));
      }
    } catch (err) {
      Alert.alert('Erreur', err.message || 'Impossible d\'envoyer l\'offre');
    } finally { setSubmitting(null); }
  };

  const renderRide = ({ item }) => {
    const counter = counterOffers[item.id];
    return (
      <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 16, marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
          <Text style={{ color: '#8A8A9A', fontSize: 12 }}>Budget passager</Text>
          <Text style={{ color: '#E8593C', fontWeight: 'bold', fontSize: 18 }}>{item.passengerBudget?.toLocaleString()} FCFA</Text>
        </View>

        <Text style={{ color: 'white', fontWeight: '600', marginBottom: 4 }} numberOfLines={1}>📍 {item.pickupAddress}</Text>
        <Text style={{ color: '#8A8A9A', fontSize: 13, marginBottom: 12 }} numberOfLines={1}>🏁 {item.dropoffAddress}</Text>

        {counter && (
          <View style={{ backgroundColor: '#F5A62315', borderRadius: 10, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: '#F5A62330' }}>
            <Text style={{ color: '#F5A623', fontSize: 12, fontWeight: '600' }}>
              Contre-offre : {counter.newPrice.toLocaleString()} FCFA (tour {counter.round})
            </Text>
          </View>
        )}

        <TextInput
          style={{ backgroundColor: '#1A1A2E', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10, color: 'white', fontSize: 13, marginBottom: 8, borderWidth: 1, borderColor: '#2D2D4E' }}
          placeholder="Message au passager (optionnel)"
          placeholderTextColor="#8A8A9A"
          value={messages[item.id] || ''}
          onChangeText={(v) => setMessages(p => ({ ...p, [item.id]: v }))}
        />

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TextInput
            style={{ flex: 1, backgroundColor: '#1A1A2E', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, color: 'white', fontSize: 16, fontWeight: 'bold', textAlign: 'center', borderWidth: 1, borderColor: '#2D2D4E' }}
            placeholder="Votre prix FCFA"
            placeholderTextColor="#8A8A9A"
            keyboardType="numeric"
            value={prices[item.id] || ''}
            onChangeText={(v) => setPrices(p => ({ ...p, [item.id]: v }))}
          />
          <TouchableOpacity
            onPress={() => handleOffer(item)}
            disabled={submitting === item.id}
            style={{ backgroundColor: '#E8593C', borderRadius: 12, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center', opacity: submitting === item.id ? 0.6 : 1 }}
          >
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 14 }}>
              {submitting === item.id ? '...' : 'Proposer'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A1A2E' }}>
      {announcement && !announcementDismissed && (
        <View style={{ backgroundColor: '#E8593C15', borderBottomWidth: 1, borderBottomColor: '#E8593C30', paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ fontSize: 16 }}>📢</Text>
          <Text style={{ color: '#EEEEF5', fontSize: 13, flex: 1 }} numberOfLines={2}>{announcement.title}: {announcement.body}</Text>
          <TouchableOpacity onPress={() => setAnnouncementDismissed(true)}>
            <Text style={{ color: '#E8593C', fontSize: 18, fontWeight: 'bold' }}>×</Text>
          </TouchableOpacity>
        </View>
      )}
      <View style={{ padding: 16, flex: 1 }}>
        {todayEarnings !== null && (
          <View style={{ backgroundColor: '#22C55E10', borderRadius: 14, padding: 12, marginBottom: 12, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: '#22C55E20' }}>
            <Text style={{ fontSize: 20 }}>💰</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#8A8A9A', fontSize: 11 }}>Gains aujourd'hui</Text>
              <Text style={{ color: '#22C55E', fontSize: 18, fontWeight: 'bold' }}>{todayEarnings.toLocaleString()} FCFA</Text>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Earnings')}
              style={{ backgroundColor: '#22C55E20', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Text style={{ color: '#22C55E', fontSize: 11, fontWeight: '600' }}>Voir tout</Text>
            </TouchableOpacity>
          </View>
        )}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 }}>
          <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold' }}>Courses disponibles</Text>
          <TouchableOpacity
            onPress={async () => {
              const socket = getSocket();
              if (isOnline) {
                socket?.emit('driver:offline');
                setIsOnline(false);
                setRides([]);
                apiClient.patch('/users/me/availability', { isOnline: false }).catch(() => {});
              } else {
                const loc = await Location.getCurrentPositionAsync({});
                socket?.emit('driver:online', { lat: loc.coords.latitude, lng: loc.coords.longitude });
                setIsOnline(true);
                apiClient.patch('/users/me/availability', { isOnline: true }).catch(() => {});
                const res = await apiClient.get('/rides/nearby');
                if (res.success) setRides(res.data);
              }
            }}
            style={{
              flexDirection: 'row', alignItems: 'center', gap: 6,
              paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
              backgroundColor: isOnline ? '#22C55E20' : '#E74C3C20',
              borderWidth: 1, borderColor: isOnline ? '#22C55E' : '#E74C3C40',
            }}
          >
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: isOnline ? '#22C55E' : '#E74C3C' }} />
            <Text style={{ color: isOnline ? '#22C55E' : '#E74C3C', fontSize: 12, fontWeight: '600' }}>
              {isOnline ? 'En ligne' : 'Hors ligne'}
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={{ color: '#8A8A9A', fontSize: 13, marginBottom: 16 }}>
          {isOnline ? 'Proposez votre prix pour chaque course' : 'Passez en ligne pour recevoir des courses'}
        </Text>

        {loading ? (
          <ActivityIndicator size="large" color="#E8593C" style={{ marginTop: 40 }} />
        ) : (
          <FlatList
            data={rides}
            keyExtractor={(item) => item.id}
            renderItem={renderRide}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              <View style={{ alignItems: 'center', paddingVertical: 60 }}>
                <Text style={{ fontSize: 40, marginBottom: 8 }}>🚗</Text>
                <Text style={{ color: '#8A8A9A', textAlign: 'center', fontSize: 15, fontWeight: '500' }}>En attente de courses...</Text>
                <Text style={{ color: '#8A8A9A', textAlign: 'center', fontSize: 12, marginTop: 4 }}>Les nouvelles demandes apparaîtront ici</Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}
