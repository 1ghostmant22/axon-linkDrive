import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, Linking,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/auth.store';
import { useNegotiationStore } from '../../store/negotiation.store';
import { notify, confirmAsync } from '../../utils/webAlert';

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
  info:    '#3B82F6',
};

const STATUS_CONFIG = {
  PENDING:   { label: 'En attente / Négociation', color: C.warning,  icon: 'clock-outline' },
  ACCEPTED:  { label: 'Acceptée',                 color: C.info,     icon: 'check-circle-outline' },
  STARTED:   { label: 'En cours de route',        color: C.success,  icon: 'car-arrow-right' },
  COMPLETED: { label: 'Terminée',                 color: C.muted,    icon: 'flag-checkered' },
  CANCELLED: { label: 'Annulée',                  color: C.danger,   icon: 'close-circle-outline' },
};

const VEHICLE_LABELS = { MOTO: 'Moto', TRICYCLE: 'Tricycle', SEDAN: 'Berline', SUV: 'SUV', MINIVAN: 'Minivan' };

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function Section({ title, children }) {
  return (
    <View style={{ backgroundColor: C.card, borderRadius: 18, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: C.border2 }}>
      {title && <Text style={{ color: C.muted, fontSize: f(11), fontWeight: '600', letterSpacing: 0.8, marginBottom: 12 }}>{title}</Text>}
      {children}
    </View>
  );
}

function PersonCard({ person, role }) {
  const color = role === 'driver' ? C.accent : C.info;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: `${color}20`, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: `${color}40` }}>
        <Text style={{ color, fontSize: f(20), fontWeight: '800' }}>{person.name?.[0]?.toUpperCase() || '?'}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.fg, fontWeight: '700', fontSize: f(15) }}>{person.name}</Text>
        {person.rating != null && (
          <Text style={{ color: C.warning, fontSize: f(13), marginTop: 2 }}>⭐ {person.rating.toFixed(1)}</Text>
        )}
        {person.vehicle && (
          <Text style={{ color: C.muted, fontSize: f(12), marginTop: 2 }}>
            🚗 {[person.vehicle.brand, person.vehicle.model, person.vehicle.plateNumber].filter(Boolean).join(' · ')}
          </Text>
        )}
      </View>
      {person.phone ? (
        <TouchableOpacity
          onPress={() => Linking.openURL(`tel:${person.phone}`)}
          style={{ backgroundColor: `${C.success}15`, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: `${C.success}30` }}
        >
          <MaterialCommunityIcons name="phone" size={20} color={C.success} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

export default function RideDetailScreen({ navigation, route }) {
  const { rideId, ride: initialRide } = route.params || {};
  const { user } = useAuthStore();
  const { makeOffer } = useNegotiationStore();
  const isDriver = user?.role === 'DRIVER';

  const [ride, setRide] = useState(initialRide || null);
  const [loading, setLoading] = useState(!initialRide);
  const [offerPrice, setOfferPrice] = useState('');
  const [offerMsg,   setOfferMsg]   = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const id = rideId || initialRide?.id;
    if (!initialRide && id) {
      apiClient.get(`/rides/${id}`)
        .then(res => { if (res.success) setRide(res.data); })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, []);

  const refresh = async () => {
    const id = ride?.id || rideId;
    if (!id) return;
    const res = await apiClient.get(`/rides/${id}`);
    if (res.success) setRide(res.data);
  };

  const handleOffer = async () => {
    const price = parseInt(offerPrice);
    if (!price || price < 100) return notify('Prix invalide', 'Minimum 100 FCFA');
    setSubmitting(true);
    try {
      const res = await makeOffer(ride.id, price, offerMsg);
      if (res.success) {
        notify('Offre envoyée ✓', `${price.toLocaleString()} FCFA proposé`, 'success');
        navigation.goBack();
      } else {
        notify('Erreur', res.message || "Impossible d'envoyer l'offre");
      }
    } catch (err) { notify('Erreur', err.message || "Impossible d'envoyer l'offre"); }
    finally { setSubmitting(false); }
  };

  const handleCancelRide = async () => {
    const ok = await confirmAsync('Annuler la course ?', 'Cette action est irréversible.', { confirmText: 'Oui, annuler', cancelText: 'Non', destructive: true });
    if (!ok) return;
    try {
      await apiClient.patch(`/rides/${ride.id}/cancel`, { reason: 'Annulé par le passager' });
      notify('Course annulée', '', 'success');
      navigation.goBack();
    } catch (err) { notify('Erreur', err.message); }
  };

  if (loading) return (
    <ScreenLayout navigation={navigation} title="Détails de la course" bgColor={C.bg}>
      <ActivityIndicator size="large" color={C.accent} style={{ marginTop: 80 }} />
    </ScreenLayout>
  );

  if (!ride) return (
    <ScreenLayout navigation={navigation} title="Détails de la course" bgColor={C.bg}>
      <Text style={{ color: C.muted, textAlign: 'center', marginTop: 80, fontSize: f(15) }}>Course introuvable</Text>
    </ScreenLayout>
  );

  const sc = STATUS_CONFIG[ride.status] || STATUS_CONFIG.PENDING;
  const distanceKm = ride.pickupLat && ride.dropoffLat
    ? haversineKm(+ride.pickupLat, +ride.pickupLng, +ride.dropoffLat, +ride.dropoffLng)
    : null;

  const canOffer  = isDriver && ride.status === 'PENDING';
  const canRejoin = ride.status === 'ACCEPTED' || ride.status === 'STARTED';
  const canCancel = !isDriver && ride.status === 'PENDING';
  const activeOffers = (ride.offers || []).filter(o => ['PENDING', 'COUNTER_OFFERED'].includes(o.status));

  return (
    <ScreenLayout navigation={navigation} title="Détails de la course" bgColor={C.bg}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>

        {/* Statut */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: `${sc.color}12`, borderRadius: 16, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: `${sc.color}30` }}>
          <MaterialCommunityIcons name={sc.icon} size={28} color={sc.color} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: sc.color, fontWeight: '700', fontSize: f(15) }}>{sc.label}</Text>
            <Text style={{ color: C.muted, fontSize: f(12), marginTop: 2 }}>
              {new Date(ride.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
          <TouchableOpacity onPress={refresh} style={{ padding: 6 }}>
            <MaterialCommunityIcons name="refresh" size={20} color={C.muted} />
          </TouchableOpacity>
        </View>

        {/* Itinéraire */}
        <Section title="ITINÉRAIRE">
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 14 }}>
            <View style={{ alignItems: 'center', paddingTop: 3 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: C.accent }} />
              <View style={{ width: 2, flex: 1, minHeight: 30, backgroundColor: C.border2, marginVertical: 4 }} />
              <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: C.success }} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ marginBottom: 12 }}>
                <Text style={{ color: C.muted, fontSize: f(10), fontWeight: '700', letterSpacing: 0.5 }}>DÉPART</Text>
                <Text style={{ color: C.fg, fontSize: f(14), fontWeight: '500', marginTop: 3, lineHeight: 20 }}>{ride.pickupAddress}</Text>
              </View>
              <View>
                <Text style={{ color: C.muted, fontSize: f(10), fontWeight: '700', letterSpacing: 0.5 }}>ARRIVÉE</Text>
                <Text style={{ color: C.fg, fontSize: f(14), fontWeight: '500', marginTop: 3, lineHeight: 20 }}>{ride.dropoffAddress}</Text>
              </View>
            </View>
          </View>
          {distanceKm && (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border2 }}>
              <MaterialCommunityIcons name="map-marker-distance" size={16} color={C.info} />
              <Text style={{ color: C.info, fontSize: f(13), fontWeight: '600' }}>~{distanceKm} km à vol d'oiseau</Text>
            </View>
          )}
        </Section>

        {/* Prix */}
        <Section title="TARIFICATION">
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1, backgroundColor: C.card2, borderRadius: 12, padding: 12, alignItems: 'center' }}>
              <Text style={{ color: C.muted, fontSize: f(10), marginBottom: 6 }}>Budget passager</Text>
              <Text style={{ color: C.warning, fontSize: f(22), fontWeight: '900' }}>{ride.passengerBudget?.toLocaleString()}</Text>
              <Text style={{ color: C.muted, fontSize: f(10), marginTop: 2 }}>FCFA</Text>
            </View>
            {ride.finalPrice ? (
              <View style={{ flex: 1, backgroundColor: `${C.success}10`, borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1, borderColor: `${C.success}25` }}>
                <Text style={{ color: C.muted, fontSize: f(10), marginBottom: 6 }}>Prix négocié</Text>
                <Text style={{ color: C.success, fontSize: f(22), fontWeight: '900' }}>{ride.finalPrice.toLocaleString()}</Text>
                <Text style={{ color: C.muted, fontSize: f(10), marginTop: 2 }}>FCFA</Text>
              </View>
            ) : null}
            {ride.vehicleTypeNeeded ? (
              <View style={{ flex: 1, backgroundColor: C.card2, borderRadius: 12, padding: 12, alignItems: 'center' }}>
                <Text style={{ color: C.muted, fontSize: f(10), marginBottom: 6 }}>Véhicule</Text>
                <Text style={{ color: C.fg, fontSize: f(15), fontWeight: '700' }}>{VEHICLE_LABELS[ride.vehicleTypeNeeded] || ride.vehicleTypeNeeded}</Text>
              </View>
            ) : null}
          </View>
        </Section>

        {/* Passager */}
        {ride.passenger && (
          <Section title="PASSAGER">
            <PersonCard person={ride.passenger} role="passenger" />
          </Section>
        )}

        {/* Chauffeur */}
        {ride.driver && (
          <Section title="CHAUFFEUR">
            <PersonCard person={ride.driver} role="driver" />
          </Section>
        )}

        {/* Offres en cours (vue passager) */}
        {!isDriver && activeOffers.length > 0 && (
          <Section title={`OFFRES REÇUES (${activeOffers.length})`}>
            {activeOffers.map((offer, idx) => (
              <View key={offer.id} style={{
                flexDirection: 'row', alignItems: 'center', gap: 12,
                paddingVertical: 12,
                borderBottomWidth: idx < activeOffers.length - 1 ? 1 : 0,
                borderBottomColor: C.border,
              }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: `${C.accent}20`, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: C.accent, fontWeight: '800', fontSize: f(14) }}>{offer.driver?.name?.[0]?.toUpperCase() || '?'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.fg, fontWeight: '600', fontSize: f(14) }}>{offer.driver?.name || 'Chauffeur'}</Text>
                  {offer.message ? <Text style={{ color: C.muted, fontSize: f(11), fontStyle: 'italic', marginTop: 2 }}>"{offer.message}"</Text> : null}
                  {offer.round > 1 ? <Text style={{ color: C.warning, fontSize: f(11), marginTop: 2 }}>Tour {offer.round} de négociation</Text> : null}
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={{ color: C.accent, fontSize: f(18), fontWeight: '800' }}>{offer.price?.toLocaleString()}</Text>
                  <Text style={{ color: C.muted, fontSize: f(10) }}>FCFA</Text>
                  <View style={{ backgroundColor: offer.status === 'COUNTER_OFFERED' ? `${C.warning}20` : `${C.success}15`, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, marginTop: 4 }}>
                    <Text style={{ color: offer.status === 'COUNTER_OFFERED' ? C.warning : C.success, fontSize: f(10), fontWeight: '600' }}>
                      {offer.status === 'COUNTER_OFFERED' ? 'Contre-offre' : 'En attente'}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </Section>
        )}

        {/* Offres actives vues par le chauffeur */}
        {isDriver && ride.status === 'PENDING' && activeOffers.length > 0 && (
          <Section title="OFFRES EN COURS">
            {activeOffers.map((offer, idx) => {
              const isMine = offer.driverId === user?.id;
              return (
                <View key={offer.id} style={{
                  flexDirection: 'row', alignItems: 'center', gap: 12,
                  paddingVertical: 10,
                  borderBottomWidth: idx < activeOffers.length - 1 ? 1 : 0,
                  borderBottomColor: C.border,
                }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: isMine ? C.accent : C.muted, fontWeight: '600', fontSize: f(13) }}>
                      {isMine ? 'Ma proposition' : `Chauffeur concurrent (${idx + 1})`}
                    </Text>
                    {offer.status === 'COUNTER_OFFERED' && isMine && (
                      <Text style={{ color: C.warning, fontSize: f(11), marginTop: 2 }}>Contre-offre du passager</Text>
                    )}
                  </View>
                  <Text style={{ color: isMine ? C.accent : C.muted, fontSize: f(16), fontWeight: '800' }}>
                    {offer.price?.toLocaleString()} F
                  </Text>
                </View>
              );
            })}
          </Section>
        )}

        {/* Formulaire d'offre pour chauffeur */}
        {canOffer && (
          <Section title="PROPOSER UN PRIX">
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.card2, borderRadius: 12, borderWidth: 1, borderColor: C.border2, paddingHorizontal: 12, marginBottom: 10 }}>
              <Text style={{ color: C.muted, fontSize: f(12), fontWeight: '600', marginRight: 6 }}>FCFA</Text>
              <TextInput
                style={{ flex: 1, color: C.fg, fontSize: f(16), fontWeight: '700', paddingVertical: 12 }}
                placeholder="Mon prix"
                placeholderTextColor={C.muted}
                keyboardType="numeric"
                value={offerPrice}
                onChangeText={setOfferPrice}
              />
            </View>
            <View style={{ backgroundColor: C.card2, borderRadius: 12, borderWidth: 1, borderColor: C.border2, paddingHorizontal: 12, marginBottom: 14 }}>
              <TextInput
                style={{ color: C.fg, fontSize: f(13), paddingVertical: 10 }}
                placeholder="Message au passager (optionnel)"
                placeholderTextColor={C.muted}
                value={offerMsg}
                onChangeText={setOfferMsg}
              />
            </View>
            <TouchableOpacity
              onPress={handleOffer}
              disabled={!offerPrice || submitting}
              style={{ backgroundColor: C.accent, borderRadius: 14, paddingVertical: 14, alignItems: 'center', opacity: (!offerPrice || submitting) ? 0.5 : 1 }}
            >
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: f(15) }}>
                {submitting ? 'Envoi en cours…' : '📤 Envoyer mon offre'}
              </Text>
            </TouchableOpacity>
          </Section>
        )}

        {/* Rejoindre une course acceptée */}
        {canRejoin && (
          <TouchableOpacity
            onPress={() => navigation.navigate('RideInProgress', { ride, rideId: ride.id })}
            style={{ backgroundColor: C.info, borderRadius: 18, paddingVertical: 16, alignItems: 'center', marginBottom: 12, flexDirection: 'row', justifyContent: 'center', gap: 10 }}
          >
            <MaterialCommunityIcons name="car-arrow-right" size={22} color="#fff" />
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: f(16) }}>Rejoindre la course</Text>
          </TouchableOpacity>
        )}

        {/* Annuler (passager) */}
        {canCancel && (
          <TouchableOpacity
            onPress={handleCancelRide}
            style={{ backgroundColor: `${C.danger}12`, borderRadius: 18, paddingVertical: 15, alignItems: 'center', borderWidth: 1, borderColor: `${C.danger}30` }}
          >
            <Text style={{ color: C.danger, fontWeight: '700', fontSize: f(15) }}>✕ Annuler la recherche</Text>
          </TouchableOpacity>
        )}

      </ScrollView>
    </ScreenLayout>
  );
}
