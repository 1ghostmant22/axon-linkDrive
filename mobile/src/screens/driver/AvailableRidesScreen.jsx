import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, TextInput,
  Alert, ActivityIndicator, StyleSheet, Animated, Platform, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { f } from '../../theme/fonts';
import * as Location from 'expo-location';
import { useNegotiationStore } from '../../store/negotiation.store';
import { useAuthStore } from '../../store/auth.store';
import { getSocket, onSocketStatusChange } from '../../services/socket.service';
import apiClient from '../../api/client';
import { notify } from '../../utils/webAlert';

const C = {
  bg:      '#08080F',
  card:    '#0F0F1C',
  card2:   '#141425',
  accent:  '#E8593C',
  fg:      '#F0F0FA',
  muted:   '#5A5A72',
  border:  '#1A1A2E',
  border2: '#252540',
  success: '#22C55E',
  warning: '#F59E0B',
  danger:  '#EF4444',
};

const VEHICLE_ICONS = {
  MOTO:     { icon: 'motorbike',  color: '#F59E0B' },
  TRICYCLE: { icon: 'rickshaw',   color: '#10B981' },
  SEDAN:    { icon: 'car-side',   color: '#3B82F6' },
  SUV:      { icon: 'car-estate', color: '#8B5CF6' },
};

function RideCard({ item, onOffer, submitting, counterOffer, offerSent, onAcceptCounter, onRejectCounter, onDetails }) {
  const [price,    setPrice]    = useState('');
  const [message,  setMessage]  = useState('');
  const [focused,  setFocused]  = useState(null);
  const [actioning, setActioning] = useState(null); // 'accept' | 'reject'
  const slideAnim = useRef(new Animated.Value(40)).current;
  const fadeAnim  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(slideAnim, { toValue: 0, duration: 320, useNativeDriver: false }),
      Animated.timing(fadeAnim,  { toValue: 1, duration: 320, useNativeDriver: false }),
    ]).start();
  }, []);

  const veh = item.vehicleTypeNeeded ? VEHICLE_ICONS[item.vehicleTypeNeeded] : null;

  const cardBorderColor = counterOffer ? C.warning : offerSent ? C.success : C.border2;

  return (
    <Animated.View style={[s.rideCard, { opacity: fadeAnim, transform: [{ translateY: slideAnim }], borderColor: cardBorderColor }]}>

      {/* Header : budget + véhicule */}
      <View style={s.cardHeader}>
        <View>
          <Text style={s.budgetLabel}>Budget passager</Text>
          <Text style={s.budgetValue}>
            {item.passengerBudget?.toLocaleString()}
            <Text style={s.budgetCurrency}> FCFA</Text>
          </Text>
        </View>
        <View style={[s.vehBadge, veh
          ? { backgroundColor: `${veh.color}18`, borderColor: `${veh.color}40` }
          : { backgroundColor: '#ffffff08', borderColor: '#ffffff15' }]}>
          <MaterialCommunityIcons name={veh ? veh.icon : 'car-multiple'} size={18} color={veh ? veh.color : C.muted} />
          <Text style={[s.vehText, { color: veh ? veh.color : C.muted }]}>{item.vehicleTypeNeeded || 'Tous'}</Text>
        </View>
      </View>

      {/* Trajet */}
      <View style={s.routeBox}>
        <View style={s.routeRow}>
          <View style={[s.routeIconWrap, { backgroundColor: '#E8593C18' }]}>
            <MaterialCommunityIcons name="map-marker" size={14} color={C.accent} />
          </View>
          <Text style={s.routeText} numberOfLines={1}>{item.pickupAddress || 'Départ'}</Text>
        </View>
        <View style={s.routeConnector}>
          <View style={s.routeConnectorLine} />
          <MaterialCommunityIcons name="arrow-down" size={10} color={C.border2} />
          <View style={s.routeConnectorLine} />
        </View>
        <View style={s.routeRow}>
          <View style={[s.routeIconWrap, { backgroundColor: '#22C55E18' }]}>
            <MaterialCommunityIcons name="flag-checkered" size={14} color={C.success} />
          </View>
          <Text style={[s.routeText, { color: C.muted }]} numberOfLines={1}>{item.dropoffAddress || 'Arrivée'}</Text>
        </View>
      </View>

      {/* ── Proposition du passager (contre-offre) ── */}
      {counterOffer && (
        <View style={{ backgroundColor: `${C.warning}10`, borderRadius: 16, padding: 14, marginBottom: 12, borderWidth: 1.5, borderColor: `${C.warning}40` }}>
          {/* Titre */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <MaterialCommunityIcons name="swap-horizontal-circle" size={20} color={C.warning} />
            <Text style={{ color: C.warning, fontWeight: '800', fontSize: f(14), flex: 1 }}>Proposition du passager</Text>
            <View style={{ backgroundColor: `${C.warning}25`, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
              <Text style={{ color: C.warning, fontSize: f(11), fontWeight: '700' }}>Tour {counterOffer.round}</Text>
            </View>
          </View>
          {/* Comparaison prix */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <View style={{ alignItems: 'center' }}>
              <Text style={{ color: C.muted, fontSize: f(10), marginBottom: 4 }}>Ma proposition</Text>
              <Text style={{ color: C.muted, fontSize: f(17), fontWeight: '700', textDecorationLine: 'line-through' }}>
                {offerSent?.price?.toLocaleString() ?? '—'} F
              </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={22} color={C.muted} />
            <View style={{ alignItems: 'center' }}>
              <Text style={{ color: C.muted, fontSize: f(10), marginBottom: 4 }}>Passager propose</Text>
              <Text style={{ color: C.warning, fontSize: f(24), fontWeight: '900' }}>
                {counterOffer.newPrice?.toLocaleString()} <Text style={{ fontSize: f(13) }}>F</Text>
              </Text>
            </View>
          </View>
          {/* Boutons Accepter / Refuser */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              onPress={async () => {
                setActioning('reject');
                await onRejectCounter(counterOffer, item.id);
                setActioning(null);
              }}
              disabled={!!actioning}
              style={{ flex: 1, backgroundColor: `${C.danger}15`, borderRadius: 12, paddingVertical: 13, alignItems: 'center', borderWidth: 1, borderColor: `${C.danger}35`, opacity: actioning ? 0.5 : 1 }}
            >
              <Text style={{ color: C.danger, fontWeight: '700', fontSize: f(13) }}>✕ Refuser</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={async () => {
                setActioning('accept');
                await onAcceptCounter(counterOffer, item.id);
                setActioning(null);
              }}
              disabled={!!actioning}
              style={{ flex: 2, backgroundColor: C.success, borderRadius: 12, paddingVertical: 13, alignItems: 'center', opacity: actioning ? 0.5 : 1 }}
            >
              {actioning === 'accept'
                ? <ActivityIndicator color="#fff" size="small" />
                : <Text style={{ color: '#fff', fontWeight: '700', fontSize: f(13) }}>✓ Accepter • {counterOffer.newPrice?.toLocaleString()} F</Text>
              }
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── Offre envoyée, en attente ── */}
      {offerSent && !counterOffer && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: `${C.success}10`, borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: `${C.success}25` }}>
          <ActivityIndicator size="small" color={C.success} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: C.success, fontWeight: '700', fontSize: f(13) }}>
              Offre envoyée : {offerSent.price?.toLocaleString()} FCFA
            </Text>
            <Text style={{ color: `${C.success}80`, fontSize: f(11), marginTop: 2 }}>En attente de réponse du passager…</Text>
          </View>
        </View>
      )}

      {/* ── Formulaire d'offre (seulement si pas encore envoyé) ── */}
      {!offerSent && (
        <>
          <View style={[s.inputWrap, focused === 'msg' && s.inputFocused]}>
            <MaterialCommunityIcons name="message-text-outline" size={15} color={focused === 'msg' ? C.accent : C.muted} style={{ marginRight: 8 }} />
            <TextInput
              style={s.msgInput}
              placeholder="Message au passager (optionnel)"
              placeholderTextColor={C.muted}
              value={message}
              onChangeText={setMessage}
              onFocus={() => setFocused('msg')}
              onBlur={() => setFocused(null)}
            />
          </View>
          <View style={s.offerRow}>
            <View style={[s.priceWrap, focused === 'price' && s.inputFocused, { flex: 1 }]}>
              <Text style={s.pricePrefix}>FCFA</Text>
              <TextInput
                style={s.priceInput}
                placeholder="Mon prix"
                placeholderTextColor={C.muted}
                keyboardType="numeric"
                value={price}
                onChangeText={setPrice}
                onFocus={() => setFocused('price')}
                onBlur={() => setFocused(null)}
              />
            </View>
            <TouchableOpacity
              style={[s.offerBtn, (!price || submitting) && s.offerBtnOff]}
              onPress={() => { onOffer(item, price, message); setPrice(''); setMessage(''); }}
              disabled={!price || submitting}
              activeOpacity={0.85}
            >
              {submitting
                ? <ActivityIndicator color="#fff" size="small" />
                : <><MaterialCommunityIcons name="send" size={15} color="#fff" /><Text style={s.offerBtnText}>Proposer</Text></>
              }
            </TouchableOpacity>
          </View>
        </>
      )}

      {/* Voir détails */}
      <TouchableOpacity
        onPress={() => onDetails(item)}
        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 10, paddingVertical: 8, borderRadius: 10, backgroundColor: C.card2, borderWidth: 1, borderColor: C.border2 }}
        activeOpacity={0.75}
      >
        <MaterialCommunityIcons name="information-outline" size={15} color={C.muted} />
        <Text style={{ color: C.muted, fontSize: f(12), fontWeight: '600' }}>Voir les détails de la course</Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function AvailableRidesScreen({ navigation }) {
  const { user, logout } = useAuthStore();
  const [rides,         setRides]         = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [submitting,    setSubmitting]    = useState(null);
  const [counterOffers, setCounterOffers] = useState({});
  const [isOnline,      setIsOnline]      = useState(false);
  const [todayEarnings, setTodayEarnings] = useState(null);
  const [announcement,  setAnnouncement]  = useState(null);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [activeRide,    setActiveRide]    = useState(null);
  const [offerSent,     setOfferSent]     = useState({}); // { [rideId]: { offerId, price } }
  const [showSidebar,   setShowSidebar]   = useState(false);
  const pulseAnim    = useRef(new Animated.Value(1)).current;
  const sidebarAnim  = useRef(new Animated.Value(-300)).current;

  useEffect(() => {
    if (showSidebar) {
      sidebarAnim.setValue(-300);
      Animated.timing(sidebarAnim, { toValue: 0, duration: 260, useNativeDriver: false }).start();
    }
  }, [showSidebar]);

  const openSidebar  = () => setShowSidebar(true);
  const closeSidebar = () => {
    Animated.timing(sidebarAnim, { toValue: -300, duration: 220, useNativeDriver: false }).start(() => setShowSidebar(false));
  };

  const { makeOffer } = useNegotiationStore();

  useEffect(() => {
    if (!isOnline) { pulseAnim.stopAnimation(); pulseAnim.setValue(1); return; }
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.07, duration: 900, useNativeDriver: false }),
        Animated.timing(pulseAnim, { toValue: 1,    duration: 900, useNativeDriver: false }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [isOnline]);

  useEffect(() => {
    apiClient.get('/wallet/earnings').then(res => {
      if (res.success) setTodayEarnings(res.data.today?.amount ?? 0);
    }).catch(() => {});
    apiClient.get('/announcements/latest').then(res => {
      if (res.success && res.data) setAnnouncement(res.data);
    }).catch(() => {});
    // Vérifier s'il y a une course acceptée en cours
    apiClient.get('/rides/active-driver').then(res => {
      if (res.success && res.data) setActiveRide(res.data);
    }).catch(() => {});
  }, []);

  // Socket listeners — indépendants de la localisation, gèrent reconnexion
  useEffect(() => {
    const setupListeners = () => {
      const socket = getSocket();
      if (!socket) return;
      socket.off('ride:new').on('ride:new', async ({ rideId }) => {
        try {
          const res = await apiClient.get(`/rides/${rideId}`);
          if (res.success) setRides(prev => prev.find(r => r.id === rideId) ? prev : [res.data, ...prev]);
        } catch {}
      });
      socket.off('offer:countered').on('offer:countered', ({ offerId, rideId, newPrice, round }) => {
        setCounterOffers(prev => ({ ...prev, [rideId]: { offerId, newPrice, round } }));
        // La contre-offre est de toute façon affichée dans la carte de course (boutons
        // Accepter/Refuser inline) — sur web on se contente d'un toast informatif, car
        // Alert.alert n'y fonctionne pas.
        if (Platform.OS === 'web') {
          notify('🔄 Contre-offre reçue', `Le passager propose ${newPrice?.toLocaleString()} FCFA (tour ${round})`, 'info');
          return;
        }
        Alert.alert(
          '🔄 Contre-offre reçue',
          `Le passager propose ${newPrice?.toLocaleString()} FCFA (tour ${round})`,
          [
            { text: 'Refuser', style: 'destructive', onPress: async () => {
              try { await apiClient.patch(`/offers/${offerId}/reject`); } catch {}
              setCounterOffers(prev => { const n = { ...prev }; delete n[rideId]; return n; });
            }},
            { text: 'Accepter ✓', onPress: async () => {
              try {
                const res = await apiClient.patch(`/offers/${offerId}/driver-accept`);
                if (res.success) navigation.navigate('RideInProgress', { ride: res.data.ride });
              } catch (err) { notify('Erreur', err.message || 'Impossible d\'accepter'); }
              setCounterOffers(prev => { const n = { ...prev }; delete n[rideId]; return n; });
            }},
          ]
        );
      });
      socket.off('ride:confirmed').on('ride:confirmed', ({ rideId, ride: confirmedRide }) => {
        setRides(prev => prev.filter(r => r.id !== rideId));
        setOfferSent(prev => { const n = { ...prev }; delete n[rideId]; return n; });
        setCounterOffers(prev => { const n = { ...prev }; delete n[rideId]; return n; });
        setActiveRide(confirmedRide || null);
        const passengerName = confirmedRide?.passenger?.name || 'Le passager';
        const price = confirmedRide?.finalPrice?.toLocaleString() || '—';
        if (Platform.OS === 'web') {
          notify('✅ Course acceptée !', `${passengerName} a confirmé votre offre à ${price} FCFA. Démarrez dès que le passager monte à bord.`, 'success');
          navigation.navigate('RideInProgress', { ride: confirmedRide, rideId });
          return;
        }
        Alert.alert(
          '✅ Course acceptée !',
          `${passengerName} a confirmé votre offre à ${price} FCFA.\n\nDémarrez dès que le passager monte à bord.`,
          [{ text: '🚗 Voir la course', onPress: () => navigation.navigate('RideInProgress', { ride: confirmedRide, rideId }) }],
          { cancelable: false }
        );
      });
      socket.off('offer:rejected').on('offer:rejected', ({ offerId }) => {
        // Retrouver la course liée à cette offre et la retirer
        setOfferSent(prev => {
          const rideId = Object.keys(prev).find(k => prev[k].offerId === offerId);
          if (rideId) {
            setRides(r => r.filter(ride => ride.id !== rideId));
            setCounterOffers(c => { const n = { ...c }; delete n[rideId]; return n; });
            const n = { ...prev }; delete n[rideId]; return n;
          }
          return prev;
        });
        notify('Offre refusée', 'Le passager a décliné votre offre');
      });
    };

    setupListeners(); // essai immédiat si socket déjà connecté
    const unsub = onSocketStatusChange((connected) => { if (connected) setupListeners(); });

    return () => {
      unsub();
      const socket = getSocket();
      socket?.off('ride:new');
      socket?.off('offer:countered');
      socket?.off('ride:confirmed');
      socket?.off('offer:rejected');
    };
  }, [navigation]);

  // Localisation + passer en ligne au démarrage
  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === 'web') {
          // Sur web, on ne peut pas utiliser expo-location pour s'enregistrer comme en ligne
          // On charge juste les courses disponibles sans position GPS
          setLoading(false);
          const res = await apiClient.get('/rides/nearby', { params: { lat: 13.5137, lng: 2.1098, radius: 50 } });
          if (res.success) setRides(res.data);
          return;
        }
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') { setLoading(false); return; }
        const loc = await Location.getCurrentPositionAsync({});
        const socket = getSocket();
        socket?.emit('driver:online', { lat: loc.coords.latitude, lng: loc.coords.longitude });
        setIsOnline(true);
        apiClient.patch('/users/me/availability', { isOnline: true }).catch(() => {});
        const res = await apiClient.get('/rides/nearby', { params: { lat: loc.coords.latitude, lng: loc.coords.longitude, radius: 30 } });
        if (res.success) setRides(res.data);
      } catch (e) {
        console.warn('[AvailableRides GPS]', e?.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleOffer = async (ride, priceStr, msg) => {
    const price = parseInt(priceStr);
    if (!price || price < 100) return notify('Prix invalide', 'Minimum 100 FCFA');
    setSubmitting(ride.id);
    try {
      const res = await makeOffer(ride.id, price, msg);
      if (res.success) {
        // Garder la course visible avec l'état "offre envoyée"
        setOfferSent(prev => ({ ...prev, [ride.id]: { offerId: res.data?.id, price } }));
      } else {
        notify('Erreur', res.message || "Impossible d'envoyer l'offre");
      }
    } catch (err) {
      notify('Erreur', err.message || "Impossible d'envoyer l'offre");
    } finally { setSubmitting(null); }
  };

  const handleAcceptCounter = async ({ offerId, newPrice }, rideId) => {
    try {
      const res = await apiClient.patch(`/offers/${offerId}/driver-accept`);
      if (res.success) {
        setRides(prev => prev.filter(r => r.id !== rideId));
        setOfferSent(prev => { const n = { ...prev }; delete n[rideId]; return n; });
        setCounterOffers(prev => { const n = { ...prev }; delete n[rideId]; return n; });
        navigation.navigate('RideInProgress', { ride: res.data?.ride, rideId });
      }
    } catch (err) { notify('Erreur', err.message || "Impossible d'accepter"); }
  };

  const handleRejectCounter = async ({ offerId }, rideId) => {
    try {
      await apiClient.patch(`/offers/${offerId}/reject`);
      // Retirer l'état contre-offre mais garder la course (le chauffeur peut refaire une offre)
      setOfferSent(prev => { const n = { ...prev }; delete n[rideId]; return n; });
      setCounterOffers(prev => { const n = { ...prev }; delete n[rideId]; return n; });
    } catch (err) { notify('Erreur', err.message || "Impossible de refuser"); }
  };

  const toggleOnline = async () => {
    const socket = getSocket();
    if (isOnline) {
      socket?.emit('driver:offline');
      setIsOnline(false);
      setRides([]);
      apiClient.patch('/users/me/availability', { isOnline: false }).catch(() => {});
    } else {
      try {
        let lat = 13.5137, lng = 2.1098;
        if (Platform.OS !== 'web') {
          const loc = await Location.getCurrentPositionAsync({});
          lat = loc.coords.latitude;
          lng = loc.coords.longitude;
        }
        socket?.emit('driver:online', { lat, lng });
        setIsOnline(true);
        apiClient.patch('/users/me/availability', { isOnline: true }).catch(() => {});
        const res = await apiClient.get('/rides/nearby', { params: { lat, lng, radius: Platform.OS === 'web' ? 50 : 30 } });
        if (res.success) setRides(res.data);
      } catch {}
    }
  };

  return (
    <SafeAreaView style={s.safe} edges={['top']}>

      {/* Bandeau course active */}
      {activeRide && (
        <TouchableOpacity
          onPress={() => navigation.navigate('RideInProgress', { ride: activeRide, rideId: activeRide.id })}
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 10,
            backgroundColor: '#22C55E18', borderBottomWidth: 1, borderBottomColor: '#22C55E30',
            paddingHorizontal: 16, paddingVertical: 12,
          }}
          activeOpacity={0.85}
        >
          <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#22C55E' }} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: '#22C55E', fontWeight: '700', fontSize: f(13) }}>
              Course {activeRide.status === 'STARTED' ? 'en cours' : 'acceptée'}
            </Text>
            <Text style={{ color: '#5A7A5A', fontSize: f(11), marginTop: 1 }} numberOfLines={1}>
              {activeRide.passenger?.name} · {activeRide.finalPrice?.toLocaleString()} FCFA
            </Text>
          </View>
          <Text style={{ color: '#22C55E', fontSize: f(13), fontWeight: '700' }}>Reprendre →</Text>
        </TouchableOpacity>
      )}

      {/* Annonce */}
      {announcement && !announcementDismissed && (
        <View style={s.announceBanner}>
          <MaterialCommunityIcons name="bullhorn" size={15} color={C.accent} />
          <Text style={s.announceText} numberOfLines={2}>{announcement.title}: {announcement.body}</Text>
          <TouchableOpacity onPress={() => setAnnouncementDismissed(true)}>
            <MaterialCommunityIcons name="close" size={18} color={C.accent} />
          </TouchableOpacity>
        </View>
      )}

      <View style={s.container}>

        {/* Carte profil + gains */}
        <View style={s.profileCard}>
          <TouchableOpacity onPress={openSidebar} style={s.menuBtn}>
            <MaterialCommunityIcons name="menu" size={22} color={C.fg} />
          </TouchableOpacity>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{user?.name?.[0]?.toUpperCase() || '?'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.profileName}>{user?.name || 'Chauffeur'}</Text>
            {todayEarnings !== null && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                <MaterialCommunityIcons name="cash" size={12} color={C.success} />
                <Text style={s.earningsInline}>{todayEarnings.toLocaleString()} FCFA aujourd'hui</Text>
              </View>
            )}
          </View>
          <TouchableOpacity onPress={() => navigation.navigate('Earnings')} style={s.earningsBtn}>
            <MaterialCommunityIcons name="chart-line" size={13} color={C.success} />
            <Text style={s.earningsBtnText}>Gains</Text>
          </TouchableOpacity>
        </View>

        {/* Header + toggle */}
        <View style={s.pageHeader}>
          <View>
            <Text style={s.pageTitle}>Courses disponibles</Text>
            <Text style={s.pageSub}>
              {isOnline
                ? `${rides.length} course${rides.length > 1 ? 's' : ''} en attente`
                : 'Passez en ligne pour recevoir des courses'}
            </Text>
          </View>
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <TouchableOpacity
              style={[s.onlineToggle, isOnline ? s.onlineOn : s.onlineOff]}
              onPress={toggleOnline}
            >
              <View style={[s.onlineDot, { backgroundColor: isOnline ? C.success : C.danger }]} />
              <Text style={[s.onlineText, { color: isOnline ? C.success : C.danger }]}>
                {isOnline ? 'En ligne' : 'Hors ligne'}
              </Text>
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* Liste */}
        {loading ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={C.accent} />
            <Text style={{ color: C.muted, fontSize: f(13), marginTop: 12 }}>Recherche des courses…</Text>
          </View>
        ) : (
          <FlatList
            style={{ flex: 1 }}
            data={rides}
            keyExtractor={item => item.id}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 90 }}
            renderItem={({ item }) => (
              <RideCard
                item={item}
                counterOffer={counterOffers[item.id]}
                offerSent={offerSent[item.id]}
                submitting={submitting === item.id}
                onOffer={handleOffer}
                onAcceptCounter={handleAcceptCounter}
                onRejectCounter={handleRejectCounter}
                onDetails={(ride) => navigation.navigate('RideDetail', { rideId: ride.id, ride })}
              />
            )}
            ListEmptyComponent={
              <View style={s.emptyWrap}>
                <View style={s.emptyIconBg}>
                  <MaterialCommunityIcons
                    name={isOnline ? 'car-search' : 'car-off'}
                    size={46}
                    color={isOnline ? C.accent : C.muted}
                  />
                </View>
                <Text style={s.emptyTitle}>
                  {isOnline ? 'Aucune course pour l\'instant' : 'Vous êtes hors ligne'}
                </Text>
                <Text style={s.emptySub}>
                  {isOnline
                    ? 'Les nouvelles demandes apparaissent automatiquement'
                    : 'Activez votre statut pour commencer à recevoir des courses'}
                </Text>
                {!isOnline && (
                  <TouchableOpacity style={s.goOnlineBtn} onPress={toggleOnline}>
                    <MaterialCommunityIcons name="power" size={17} color="#fff" />
                    <Text style={s.goOnlineBtnText}>Passer en ligne</Text>
                  </TouchableOpacity>
                )}
              </View>
            }
          />
        )}
      </View>

      {/* FAB chatbot */}
      <TouchableOpacity onPress={() => navigation.navigate('Chatbot')} style={s.fab}>
        <Text style={{ fontSize: f(24) }}>✨</Text>
      </TouchableOpacity>

      {/* Sidebar gauche */}
      {showSidebar && (
        <>
          <TouchableOpacity
            activeOpacity={1}
            onPress={closeSidebar}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#00000075', zIndex: 300 }}
          />
          <Animated.View style={{
            position: 'absolute', top: 0, left: 0, bottom: 0, width: 290, zIndex: 301,
            backgroundColor: '#0D0D1A', borderRightWidth: 1, borderRightColor: '#1E1E3A',
            transform: [{ translateX: sidebarAnim }],
          }}>
            {/* En-tête utilisateur */}
            <View style={{ backgroundColor: '#12122A', paddingHorizontal: 22, paddingTop: 52, paddingBottom: 22, borderBottomWidth: 1, borderBottomColor: '#1E1E3A' }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#E8593C25', alignItems: 'center', justifyContent: 'center', marginBottom: 12, borderWidth: 2, borderColor: '#E8593C50' }}>
                <Text style={{ color: '#E8593C', fontSize: f(24), fontWeight: '800' }}>{user?.name?.[0]?.toUpperCase() || '?'}</Text>
              </View>
              <Text style={{ color: '#EEEEF5', fontSize: f(17), fontWeight: '700' }}>{user?.name || 'Chauffeur'}</Text>
              <Text style={{ color: '#6B6B80', fontSize: f(13), marginTop: 2 }}>{user?.phone || ''}</Text>
            </View>

            {/* Items — scrollables si la liste dépasse l'écran */}
            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              {[
                { icon: '💰', label: 'Portefeuille',         onNav: () => navigation.navigate('Wallet') },
                { icon: '📊', label: 'Mes gains',             onNav: () => navigation.navigate('Earnings') },
                { icon: '🏆', label: 'Performance',           onNav: () => navigation.navigate('Performance') },
                { icon: '🎁', label: 'Bonus',                 onNav: () => navigation.navigate('Bonus') },
                { icon: '📄', label: 'Mes documents',         onNav: () => navigation.navigate('Documents') },
                { icon: '🔔', label: 'Notifications',         onNav: () => navigation.navigate('Notifications') },
                { icon: '🤝', label: 'Parrainage',            onNav: () => navigation.navigate('Referral') },
                { icon: '🔒', label: "Contacts d'urgence",    onNav: () => navigation.navigate('EmergencyContacts') },
              ].map(item => (
                <TouchableOpacity
                  key={item.label}
                  onPress={() => { closeSidebar(); item.onNav(); }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 17, paddingHorizontal: 22, borderBottomWidth: 1, borderBottomColor: '#1A1A2E' }}
                >
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#1A1A2E', alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontSize: f(20) }}>{item.icon}</Text>
                  </View>
                  <Text style={{ color: '#EEEEF5', fontSize: f(15), fontWeight: '500' }}>{item.label}</Text>
                </TouchableOpacity>
              ))}

              {/* Bouton déconnexion */}
              <TouchableOpacity
                onPress={() => { closeSidebar(); logout(); }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 17, paddingHorizontal: 22, marginTop: 8, borderTopWidth: 1, borderTopColor: '#1E1E3A' }}
              >
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#EF444415', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontSize: f(20) }}>🚪</Text>
                </View>
                <Text style={{ color: '#EF4444', fontSize: f(15), fontWeight: '600' }}>Déconnexion</Text>
              </TouchableOpacity>
            </ScrollView>

            {/* Bouton fermer */}
            <TouchableOpacity
              onPress={closeSidebar}
              style={{ position: 'absolute', top: 14, right: 14, width: 34, height: 34, borderRadius: 17, backgroundColor: '#1E1E3A', alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={{ color: '#6B6B80', fontSize: f(16) }}>✕</Text>
            </TouchableOpacity>
          </Animated.View>
        </>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: C.bg },
  container: { flex: 1, paddingHorizontal: 16, paddingTop: 10 },

  announceBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: `${C.accent}10`, borderBottomWidth: 1, borderBottomColor: `${C.accent}20`,
    paddingHorizontal: 16, paddingVertical: 10,
  },
  announceText: { color: C.fg, fontSize: f(12), flex: 1, lineHeight: 18 },

  profileCard:  { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 20, borderWidth: 1, borderColor: C.border2, padding: 14, marginBottom: 14 },
  menuBtn:      { width: 36, height: 36, borderRadius: 10, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.border2 },
  avatar:       { width: 46, height: 46, borderRadius: 23, backgroundColor: `${C.accent}20`, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: `${C.accent}40` },
  avatarText:   { color: C.accent, fontSize: f(20), fontWeight: '800' },
  profileName:  { color: C.fg, fontSize: f(15), fontWeight: '700' },
  earningsInline: { color: C.success, fontSize: f(12), fontWeight: '600' },
  earningsBtn:    { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: `${C.success}15`, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: `${C.success}30` },
  earningsBtnText:{ color: C.success, fontSize: f(11), fontWeight: '700' },

  pageHeader:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  pageTitle:    { color: C.fg, fontSize: f(20), fontWeight: '800' },
  pageSub:      { color: C.muted, fontSize: f(12), marginTop: 2 },
  onlineToggle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 22, borderWidth: 1.5 },
  onlineOn:     { backgroundColor: `${C.success}15`, borderColor: `${C.success}50` },
  onlineOff:    { backgroundColor: `${C.danger}12`, borderColor: `${C.danger}35` },
  onlineDot:    { width: 8, height: 8, borderRadius: 4 },
  onlineText:   { fontSize: f(12), fontWeight: '700' },

  rideCard:     { backgroundColor: C.card, borderRadius: 22, borderWidth: 1, borderColor: C.border2, padding: 16, marginBottom: 14 },

  cardHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  budgetLabel:    { color: C.muted, fontSize: f(11), letterSpacing: 0.5, marginBottom: 2 },
  budgetValue:    { color: C.accent, fontSize: f(26), fontWeight: '900' },
  budgetCurrency: { fontSize: f(14), fontWeight: '600' },
  vehBadge:       { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1 },
  vehText:        { fontSize: f(11), fontWeight: '700' },

  routeBox:           { backgroundColor: C.card2, borderRadius: 16, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: C.border },
  routeRow:           { flexDirection: 'row', alignItems: 'center', gap: 10 },
  routeIconWrap:      { width: 26, height: 26, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  routeText:          { color: C.fg, fontSize: f(13), flex: 1 },
  routeConnector:     { flexDirection: 'row', alignItems: 'center', marginLeft: 10, marginVertical: 3 },
  routeConnectorLine: { flex: 1, height: 1, backgroundColor: C.border2 },

  counterBox:  { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: `${C.warning}12`, borderRadius: 12, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: `${C.warning}30` },
  counterText: { color: C.warning, fontSize: f(12), fontWeight: '600', flex: 1 },

  inputWrap:    { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card2, borderRadius: 13, borderWidth: 1, borderColor: C.border2, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 10 },
  msgInput:     { flex: 1, color: C.fg, fontSize: f(13) },
  inputFocused: { borderColor: C.accent, backgroundColor: `${C.accent}06` },

  offerRow:     { flexDirection: 'row', gap: 10, alignItems: 'center' },
  priceWrap:    { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card2, borderRadius: 13, borderWidth: 1, borderColor: C.border2, paddingHorizontal: 12 },
  pricePrefix:  { color: C.muted, fontSize: f(12), fontWeight: '600', marginRight: 6 },
  priceInput:   { color: C.fg, fontSize: f(16), fontWeight: '700', paddingVertical: 12, flex: 1 },
  offerBtn:     { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.accent, borderRadius: 13, paddingHorizontal: 16, paddingVertical: 14 },
  offerBtnOff:  { opacity: 0.4 },
  offerBtnText: { color: '#fff', fontSize: f(13), fontWeight: '700' },

  emptyWrap:       { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24 },
  emptyIconBg:     { width: 96, height: 96, borderRadius: 48, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center', marginBottom: 20, borderWidth: 1, borderColor: C.border2 },
  emptyTitle:      { color: C.fg, fontSize: f(17), fontWeight: '700', textAlign: 'center', marginBottom: 8 },
  emptySub:        { color: C.muted, fontSize: f(13), textAlign: 'center', lineHeight: 20 },
  goOnlineBtn:     { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 24, backgroundColor: C.accent, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 28 },
  goOnlineBtnText: { color: '#fff', fontSize: f(14), fontWeight: '700' },

  fab: { position: 'absolute', bottom: 24, right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },
});
