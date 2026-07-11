import React, { useEffect, useRef, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, TextInput, Alert, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import { useNegotiationStore } from '../../store/negotiation.store';
import { getSocket } from '../../services/socket.service';
import apiClient from '../../api/client';

const TIMEOUT_SECONDS = 5 * 60; // 5 min

export default function NegotiationScreen({ navigation }) {
  const { currentRide, offers, receiveOffer, acceptOffer, counterOffer, reset } = useNegotiationStore();
  const [counterPrices, setCounterPrices] = useState({});
  const [waiting, setWaiting] = useState(true);
  const [accepting, setAccepting] = useState(null);
  const [timeLeft, setTimeLeft] = useState(TIMEOUT_SECONDS);
  const hasExpiredRef = useRef(false);

  // Countdown timer
  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) { clearInterval(timer); return 0; }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  // Fallback si le socket est déconnecté quand le temps expire
  useEffect(() => {
    if (timeLeft !== 0 || hasExpiredRef.current) return;
    hasExpiredRef.current = true;
    if (currentRide?.id) {
      apiClient.patch(`/rides/${currentRide.id}/cancel`, { reason: 'Délai de négociation expiré' }).catch(() => {});
    }
    reset();
    Alert.alert(
      '⏰ Délai expiré',
      'Aucun chauffeur n\'a répondu dans le temps imparti.',
      [{ text: 'OK', onPress: () => navigation.navigate('PassengerTabs') }]
    );
  }, [timeLeft]);

  // Polling de secours sur web (socket peut être lent à s'établir)
  useEffect(() => {
    if (!currentRide?.id) return;
    const poll = async () => {
      try {
        const res = await apiClient.get(`/offers/ride/${currentRide.id}`);
        if (res.success && res.data?.length > 0) {
          res.data.forEach(offer => receiveOffer(offer));
          setWaiting(false);
        }
      } catch {}
    };
    poll();
    const interval = setInterval(poll, 4000);
    return () => clearInterval(interval);
  }, [currentRide?.id]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    socket.emit('ride:join', { rideId: currentRide?.id });

    socket.on('offer:received', (offer) => {
      setWaiting(false);
      receiveOffer(offer);
    });

    socket.on('offer:rejected', ({ offerId }) => {
      useNegotiationStore.setState(state => ({
        offers: state.offers.filter(o => o.id !== offerId),
      }));
    });

    socket.on('offer:driver-rejected', ({ offerId }) => {
      useNegotiationStore.setState(state => ({
        offers: state.offers.filter(o => o.id !== offerId),
      }));
      Alert.alert('Contre-offre refusée', 'Le chauffeur a décliné votre contre-offre.');
    });

    socket.on('ride:confirmed', ({ rideId }) => {
      navigation.replace('RideInProgress', { rideId });
    });

    socket.on('ride:expired', () => {
      if (hasExpiredRef.current) return;
      hasExpiredRef.current = true;
      Alert.alert(
        '⏰ Temps écoulé',
        'Aucun chauffeur n\'a répondu à votre demande. Réessayez.',
        [{ text: 'OK', onPress: () => { reset(); navigation.navigate('PassengerTabs'); } }]
      );
    });

    return () => {
      socket.off('offer:received');
      socket.off('offer:rejected');
      socket.off('offer:driver-rejected');
      socket.off('ride:confirmed');
      socket.off('ride:expired');
    };
  }, []);

  const handleAccept = async (offerId) => {
    setAccepting(offerId);
    try {
      const res = await acceptOffer(offerId);
      if (res.success) {
        const ride = res.data?.ride;
        navigation.replace('RideInProgress', { ride });
      }
    } catch (err) {
      Alert.alert('Erreur', err.message || 'Impossible d\'accepter l\'offre');
    } finally { setAccepting(null); }
  };

  const handleCounter = async (offer) => {
    const price = counterPrices[offer.id];
    if (!price) return Alert.alert('Entrez un prix');
    const p = parseInt(price);
    if (p <= 0) return Alert.alert('Prix invalide', 'Le prix doit être supérieur à 0');
    if (p >= offer.price) return Alert.alert('Prix invalide', 'Votre contre-offre doit être inférieure au prix proposé');
    await counterOffer(offer.id, p);
    setCounterPrices(prev => ({ ...prev, [offer.id]: '' }));
    Alert.alert('Contre-offre envoyée', `${p.toLocaleString()} FCFA proposé au chauffeur`);
  };

  const handleCancel = () => {
    Alert.alert('Annuler la recherche ?', 'Vous ne recevrez plus d\'offres.', [
      { text: 'Non', style: 'cancel' },
      { text: 'Oui, annuler', style: 'destructive', onPress: async () => {
        try {
          if (currentRide?.id) await apiClient.patch(`/rides/${currentRide.id}/cancel`, { reason: 'Annulé par le passager' });
        } catch {}
        reset();
        navigation.navigate('PassengerTabs');
      }},
    ]);
  };

  const renderOffer = ({ item }) => (
    <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 16, marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: '#E8593C20', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: '#E8593C', fontWeight: 'bold', fontSize: f(16) }}>
              {item.driver?.name?.[0]?.toUpperCase()}
            </Text>
          </View>
          <View>
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(15) }}>{item.driver?.name}</Text>
            <Text style={{ color: '#8A8A9A', fontSize: f(12) }}>
              ⭐ {item.driver?.rating?.toFixed(1)} · {item.driver?.vehicle?.type} {item.driver?.vehicle?.brand}
            </Text>
          </View>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ color: '#E8593C', fontSize: f(22), fontWeight: 'bold' }}>{item.price?.toLocaleString()}</Text>
          <Text style={{ color: '#8A8A9A', fontSize: f(11) }}>FCFA</Text>
        </View>
      </View>

      {item.message && (
        <Text style={{ color: '#8A8A9A', fontSize: f(12), fontStyle: 'italic', marginBottom: 10 }}>"{item.message}"</Text>
      )}

      {item.round > 1 && (
        <View style={{ backgroundColor: '#F5A62315', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start', marginBottom: 10 }}>
          <Text style={{ color: '#F5A623', fontSize: f(11), fontWeight: '600' }}>Tour {item.round} de négociation</Text>
        </View>
      )}

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
        <TouchableOpacity
          onPress={() => handleAccept(item.id)}
          disabled={accepting === item.id}
          style={{ flex: 1, backgroundColor: '#22C55E', borderRadius: 14, paddingVertical: 13, alignItems: 'center', opacity: accepting === item.id ? 0.6 : 1 }}
        >
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(14) }}>
            {accepting === item.id ? '...' : '✓ Accepter'}
          </Text>
        </TouchableOpacity>

        <View style={{ flex: 1, flexDirection: 'row', backgroundColor: '#1A1A2E', borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#2D2D4E' }}>
          <TextInput
            style={{ flex: 1, color: 'white', paddingHorizontal: 12, fontSize: f(14) }}
            placeholder={`< ${item.price}`}
            placeholderTextColor="#8A8A9A"
            keyboardType="numeric"
            value={counterPrices[item.id] || ''}
            onChangeText={(v) => setCounterPrices(p => ({ ...p, [item.id]: v }))}
          />
          <TouchableOpacity
            onPress={() => handleCounter(item)}
            style={{ backgroundColor: '#E8593C', paddingHorizontal: 14, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(11) }}>Offrir</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Bouton chat avec ce chauffeur */}
      <TouchableOpacity
        onPress={() => navigation.navigate('Chat', { rideId: currentRide?.id, otherName: item.driver?.name })}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: '#2D2D4E', backgroundColor: '#1A1A2E15' }}
        activeOpacity={0.7}
      >
        <MaterialCommunityIcons name="chat-outline" size={16} color="#8A8A9A" />
        <Text style={{ color: '#8A8A9A', fontSize: f(12), fontWeight: '600' }}>Discuter avec {item.driver?.name?.split(' ')[0]}</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <ScreenLayout navigation={navigation} title="Négociation" bgColor="#1A1A2E">
      <View style={{ padding: 16, flex: 1 }}>
        {/* Header */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <Text style={{ color: 'white', fontSize: f(20), fontWeight: 'bold' }}>Négociation</Text>
          <TouchableOpacity onPress={handleCancel} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: '#E74C3C15', borderWidth: 1, borderColor: '#E74C3C30' }}>
            <Text style={{ color: '#E74C3C', fontSize: f(12), fontWeight: '600' }}>Annuler</Text>
          </TouchableOpacity>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: '#8A8A9A', fontSize: f(13) }}>Budget :</Text>
            <Text style={{ color: '#E8593C', fontSize: f(16), fontWeight: 'bold' }}>{currentRide?.passengerBudget?.toLocaleString()} FCFA</Text>
          </View>
          <View style={{
            backgroundColor: timeLeft <= 60 ? '#E74C3C20' : '#2D2D4E',
            borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5,
            borderWidth: 1, borderColor: timeLeft <= 60 ? '#E74C3C40' : '#2D2D4E',
          }}>
            <Text style={{ color: timeLeft <= 60 ? '#E74C3C' : '#8A8A9A', fontSize: f(13), fontWeight: '600', fontVariant: ['tabular-nums'] }}>
              ⏱ {formatTime(timeLeft)}
            </Text>
          </View>
        </View>

        {/* Trajet */}
        <TouchableOpacity
          onPress={() => navigation.navigate('RideDetail', { rideId: currentRide?.id, ride: currentRide })}
          style={{ backgroundColor: '#2D2D4E', borderRadius: 14, padding: 14, marginBottom: 16 }}
          activeOpacity={0.8}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={{ color: 'white', fontSize: f(13), marginBottom: 6, fontWeight: '500' }} numberOfLines={2}>📍 {currentRide?.pickupAddress}</Text>
              <Text style={{ color: '#8A8A9A', fontSize: f(13) }} numberOfLines={2}>🏁 {currentRide?.dropoffAddress}</Text>
            </View>
            <View style={{ alignItems: 'center', justifyContent: 'flex-start', paddingTop: 2 }}>
              <MaterialCommunityIcons name="information-outline" size={18} color="#E8593C" />
            </View>
          </View>
          {currentRide?.vehicleTypeNeeded && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <Text style={{ color: '#E8593C', fontSize: f(11), fontWeight: '600', backgroundColor: '#E8593C15', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 }}>
                {currentRide.vehicleTypeNeeded}
              </Text>
            </View>
          )}
          <Text style={{ color: '#5A5A72', fontSize: f(11), marginTop: 8 }}>Appuyez pour voir tous les détails →</Text>
        </TouchableOpacity>

        {/* Attente */}
        {waiting && offers.length === 0 && (
          <View style={{ alignItems: 'center', paddingVertical: 40 }}>
            <ActivityIndicator size="large" color="#E8593C" />
            <Text style={{ color: '#8A8A9A', marginTop: 16, fontSize: f(14) }}>Recherche de chauffeurs...</Text>
            <Text style={{ color: '#8A8A9A', fontSize: f(12), marginTop: 4 }}>Les offres apparaîtront ici</Text>
          </View>
        )}

        {/* Offres */}
        {offers.length > 0 && (
          <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 10 }}>
            {offers.length} offre{offers.length > 1 ? 's' : ''} reçue{offers.length > 1 ? 's' : ''}
          </Text>
        )}
        <FlatList
          style={{ flex: 1 }}
          data={offers}
          keyExtractor={(item) => item.id}
          renderItem={renderOffer}
          showsVerticalScrollIndicator={false}
        />
      </View>

      {/* Bouton chat flottant — visible dès qu'il y a des offres */}
      {offers.length > 0 && (
        <TouchableOpacity
          onPress={() => navigation.navigate('Chat', { rideId: currentRide?.id, otherName: 'Chauffeur' })}
          style={{
            position: 'absolute', bottom: 24, right: 20,
            backgroundColor: '#E8593C',
            borderRadius: 30, paddingHorizontal: 18, paddingVertical: 13,
            flexDirection: 'row', alignItems: 'center', gap: 8,
            shadowColor: '#E8593C', shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
            elevation: 8,
          }}
          activeOpacity={0.8}
        >
          <MaterialCommunityIcons name="chat" size={20} color="white" />
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(14) }}>Chat</Text>
        </TouchableOpacity>
      )}
    </ScreenLayout>
  );
}
