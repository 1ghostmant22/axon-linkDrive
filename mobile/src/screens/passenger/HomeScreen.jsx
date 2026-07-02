import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, Alert, ActivityIndicator, Keyboard } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker } from 'react-native-maps';
import * as Location from 'expo-location';
import { useNegotiationStore } from '../../store/negotiation.store';
import { useAuthStore } from '../../store/auth.store';
import { searchAddress, reverseGeocode } from '../../services/geocoding.service';
import { getRoute } from '../../services/route.service';
import apiClient from '../../api/client';

const NIAMEY = { latitude: 13.5137, longitude: 2.1098, latitudeDelta: 0.06, longitudeDelta: 0.06 };

export default function PassengerHomeScreen({ navigation, route }) {
  const { user } = useAuthStore();
  const { createRide } = useNegotiationStore();
  const mapRef = useRef(null);
  const prefill = route?.params?.prefill;

  const [budget, setBudget] = useState(prefill?.budget || '');
  const [pickupText, setPickupText] = useState(prefill?.pickupText || '');
  const [dropoffText, setDropoffText] = useState(prefill?.dropoffText || '');
  const [pickupCoord, setPickupCoord] = useState(prefill?.pickupCoord || null);
  const [dropoffCoord, setDropoffCoord] = useState(prefill?.dropoffCoord || null);
  const [suggestions, setSuggestions] = useState([]);
  const [activeField, setActiveField] = useState(null); // 'pickup' | 'dropoff'
  const [routeInfo, setRouteInfo] = useState(null);
  const [loading, setLoading] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(true);
  const [suggestedPrice, setSuggestedPrice] = useState(null);
  const [promoCode, setPromoCode] = useState('');
  const [promoResult, setPromoResult] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [vehicleType, setVehicleType] = useState(null);
  const [announcement, setAnnouncement] = useState(null);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const searchTimeout = useRef(null);

  useEffect(() => {
    apiClient.get('/announcements/latest').then(res => { if (res.success && res.data) setAnnouncement(res.data); }).catch(() => {});
  }, []);

  const fetchEstimate = async (pickup, dropoff, vType) => {
    try {
      const res = await apiClient.get('/rides/estimate', {
        params: { fromLat: pickup.lat, fromLng: pickup.lng, toLat: dropoff.lat, toLng: dropoff.lng, vehicleType: vType || 'sedan' },
      });
      if (res.success) return res.data;
    } catch {}
    return null;
  };

  // Charger adresses sauvegardées
  useEffect(() => {
    apiClient.get('/addresses').then(res => { if (res.success) setSavedAddresses(res.data); }).catch(() => {});
  }, []);

  // GPS réel au démarrage
  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') { setGpsLoading(false); return; }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = loc.coords;
      setPickupCoord({ lat: latitude, lng: longitude });
      mapRef.current?.animateToRegion({ latitude, longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 600);
      const geo = await reverseGeocode(latitude, longitude);
      setPickupText(geo.label);
      setGpsLoading(false);
    })();
  }, []);

  // Recherche d'adresse avec debounce
  const handleSearch = useCallback((text, field) => {
    if (field === 'pickup') setPickupText(text);
    else setDropoffText(text);
    setActiveField(field);

    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (text.length < 3) { setSuggestions([]); return; }

    searchTimeout.current = setTimeout(async () => {
      const results = await searchAddress(text);
      setSuggestions(results);
    }, 400);
  }, []);

  // Sélection d'une suggestion
  const selectSuggestion = (item) => {
    const coord = { lat: item.lat, lng: item.lng };
    if (activeField === 'pickup') {
      setPickupText(item.label);
      setPickupCoord(coord);
    } else {
      setDropoffText(item.label);
      setDropoffCoord(coord);
    }
    setSuggestions([]);
    setActiveField(null);
    Keyboard.dismiss();

    mapRef.current?.animateToRegion({
      latitude: item.lat, longitude: item.lng,
      latitudeDelta: 0.015, longitudeDelta: 0.015,
    }, 500);
  };

  // Calculer l'itinéraire quand les deux points sont définis
  useEffect(() => {
    if (!pickupCoord || !dropoffCoord) { setRouteInfo(null); return; }
    getRoute(pickupCoord.lat, pickupCoord.lng, dropoffCoord.lat, dropoffCoord.lng)
      .then(async result => {
        if (result) {
          setRouteInfo(result);
          const est = await fetchEstimate(pickupCoord, dropoffCoord, vehicleType);
          const price = est ? { min: est.min, max: est.max } : { min: Math.round(result.distanceKm * 300 / 50) * 50 + 200, max: Math.round(result.distanceKm * 420 / 50) * 50 + 300 };
          setSuggestedPrice(price);
          if (!budget) setBudget(String(price.min));
          mapRef.current?.fitToCoordinates(
            [{ latitude: pickupCoord.lat, longitude: pickupCoord.lng }, { latitude: dropoffCoord.lat, longitude: dropoffCoord.lng }],
            { edgePadding: { top: 60, right: 40, bottom: 40, left: 40 }, animated: true }
          );
        }
      });
  }, [pickupCoord, dropoffCoord]);

  const validatePromoCode = async () => {
    if (!promoCode.trim()) return;
    setPromoError('');
    try {
      const res = await apiClient.post('/promo/validate', { code: promoCode.trim(), budget: parseInt(budget) || 0 });
      if (res.success) setPromoResult(res.data);
    } catch (err) {
      setPromoError(err.message || 'Code invalide');
      setPromoResult(null);
    }
  };

  const handleCreate = async () => {
    if (!budget || !pickupText || !dropoffText) return Alert.alert('Champs manquants', 'Remplissez tous les champs');
    if (!pickupCoord || !dropoffCoord) return Alert.alert('Adresses invalides', 'Sélectionnez des adresses dans la liste de suggestions');
    setLoading(true);
    try {
      const res = await createRide({
        pickupAddress: pickupText,
        dropoffAddress: dropoffText,
        pickupLat: pickupCoord.lat,
        pickupLng: pickupCoord.lng,
        dropoffLat: dropoffCoord.lat,
        dropoffLng: dropoffCoord.lng,
        passengerBudget: parseInt(budget),
        vehicleTypeNeeded: vehicleType || undefined,
      });
      // Appliquer le promo si validé
      if (res.success && promoResult) {
        try { await apiClient.post('/promo/apply', { promoId: promoResult.promoId, rideId: res.data.id, discount: promoResult.discount }); }
        catch {}
      }
      if (res.success) navigation.navigate('Negotiation');
    } catch (err) { Alert.alert('Erreur', err.message); }
    finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A1A2E' }}>
      {/* Bannière annonce */}
      {announcement && !announcementDismissed && (
        <View style={{ backgroundColor: '#E8593C15', borderBottomWidth: 1, borderBottomColor: '#E8593C30', paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ fontSize: 16 }}>📢</Text>
          <Text style={{ color: '#EEEEF5', fontSize: 13, flex: 1 }} numberOfLines={2}>{announcement.title}: {announcement.body}</Text>
          <TouchableOpacity onPress={() => setAnnouncementDismissed(true)}>
            <Text style={{ color: '#E8593C', fontSize: 18, fontWeight: 'bold' }}>×</Text>
          </TouchableOpacity>
        </View>
      )}
      {/* Carte */}
      <MapView
        ref={mapRef}
        style={{ width: '100%', height: 220 }}
        initialRegion={NIAMEY}
        showsUserLocation
        showsMyLocationButton={false}
      >
        {pickupCoord && (
          <Marker coordinate={{ latitude: pickupCoord.lat, longitude: pickupCoord.lng }} title="Départ">
            <View style={{ backgroundColor: '#E8593C', borderRadius: 20, padding: 6, borderWidth: 2, borderColor: 'white' }}>
              <Text style={{ fontSize: 12 }}>📍</Text>
            </View>
          </Marker>
        )}
        {dropoffCoord && (
          <Marker coordinate={{ latitude: dropoffCoord.lat, longitude: dropoffCoord.lng }} title="Arrivée">
            <View style={{ backgroundColor: '#27AE60', borderRadius: 20, padding: 6, borderWidth: 2, borderColor: 'white' }}>
              <Text style={{ fontSize: 12 }}>🏁</Text>
            </View>
          </Marker>
        )}
      </MapView>

      {/* Formulaire */}
      <View style={{ flex: 1, padding: 16 }}>
        <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold', marginBottom: 2 }}>
          Bonjour, {user?.name || 'Passager'}
        </Text>
        <Text style={{ color: '#8A8A9A', fontSize: 13, marginBottom: 10 }}>Où allez-vous ?</Text>

        {/* Raccourcis adresses sauvegardées */}
        {savedAddresses.length > 0 && (
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            {savedAddresses.slice(0, 3).map(addr => (
              <TouchableOpacity
                key={addr.id}
                onPress={() => {
                  setDropoffText(addr.address);
                  setDropoffCoord({ lat: addr.lat, lng: addr.lng });
                  setSuggestions([]);
                }}
                style={{ flex: 1, backgroundColor: '#2D2D4E', borderRadius: 12, padding: 10, alignItems: 'center', borderWidth: 1, borderColor: '#3D3D5E' }}
              >
                <Text style={{ fontSize: 18, marginBottom: 2 }}>
                  {addr.label === 'HOME' ? '🏠' : addr.label === 'WORK' ? '💼' : '📍'}
                </Text>
                <Text style={{ color: '#8A8A9A', fontSize: 10, fontWeight: '600' }} numberOfLines={1}>
                  {addr.label === 'HOME' ? 'Maison' : addr.label === 'WORK' ? 'Bureau' : addr.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Pickup */}
        <View style={{ backgroundColor: '#2D2D4E', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 10 }}>
          <Text style={{ color: '#8A8A9A', fontSize: 11, marginBottom: 4 }}>📍 Lieu de départ</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <TextInput
              style={{ flex: 1, color: 'white', fontSize: 14 }}
              placeholder={gpsLoading ? 'Localisation...' : 'Ex: Rond-point Maourey'}
              placeholderTextColor="#8A8A9A"
              value={pickupText}
              onChangeText={(t) => handleSearch(t, 'pickup')}
              onFocus={() => setActiveField('pickup')}
            />
            {gpsLoading && <ActivityIndicator size="small" color="#E8593C" />}
          </View>
        </View>

        {/* Dropoff */}
        <View style={{ backgroundColor: '#2D2D4E', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 10 }}>
          <Text style={{ color: '#8A8A9A', fontSize: 11, marginBottom: 4 }}>🏁 Destination</Text>
          <TextInput
            style={{ color: 'white', fontSize: 14 }}
            placeholder="Ex: Grand Marché de Niamey"
            placeholderTextColor="#8A8A9A"
            value={dropoffText}
            onChangeText={(t) => handleSearch(t, 'dropoff')}
            onFocus={() => setActiveField('dropoff')}
          />
        </View>

        {/* Suggestions autocomplete */}
        {suggestions.length > 0 && (
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 14, marginBottom: 10, maxHeight: 180, overflow: 'hidden' }}>
            <FlatList
              data={suggestions}
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => selectSuggestion(item)}
                  style={{ paddingHorizontal: 14, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#1A1A2E' }}
                >
                  <Text style={{ color: 'white', fontSize: 13 }}>{item.label}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        {/* Info itinéraire */}
        {routeInfo && (
          <View style={{ flexDirection: 'row', gap: 16, marginBottom: 10, paddingHorizontal: 4 }}>
            <Text style={{ color: '#3B8BD4', fontSize: 13, fontWeight: '600' }}>📏 {routeInfo.distanceKm} km</Text>
            <Text style={{ color: '#3B8BD4', fontSize: 13, fontWeight: '600' }}>⏱ ~{routeInfo.durationMin} min</Text>
          </View>
        )}

        {/* Type de véhicule */}
        <View style={{ marginBottom: 10 }}>
          <Text style={{ color: '#8A8A9A', fontSize: 11, marginBottom: 8 }}>🚗 Type de véhicule (optionnel)</Text>
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {[
              { key: null,       label: 'Tous',     emoji: '🔀' },
              { key: 'MOTO',     label: 'Moto',     emoji: '🏍️' },
              { key: 'TRICYCLE', label: 'Tricycle',  emoji: '🛺' },
              { key: 'SEDAN',    label: 'Berline',   emoji: '🚗' },
              { key: 'SUV',      label: 'SUV',       emoji: '🚙' },
            ].map(v => (
              <TouchableOpacity
                key={String(v.key)}
                onPress={() => setVehicleType(v.key)}
                style={{
                  flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 12,
                  backgroundColor: vehicleType === v.key ? '#E8593C20' : '#2D2D4E',
                  borderWidth: 1.5, borderColor: vehicleType === v.key ? '#E8593C' : 'transparent',
                }}
              >
                <Text style={{ fontSize: 14 }}>{v.emoji}</Text>
                <Text style={{ color: vehicleType === v.key ? '#E8593C' : '#8A8A9A', fontSize: 9, marginTop: 2, fontWeight: '600' }}>{v.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Code promo */}
        <View style={{ backgroundColor: '#2D2D4E', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 10 }}>
          <Text style={{ color: '#8A8A9A', fontSize: 11, marginBottom: 4 }}>🏷️ Code promo (optionnel)</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              style={{ flex: 1, color: 'white', fontSize: 14, fontWeight: '600', letterSpacing: 1 }}
              placeholder="Ex: NIAMEY20"
              placeholderTextColor="#8A8A9A"
              value={promoCode}
              onChangeText={(t) => { setPromoCode(t); setPromoResult(null); setPromoError(''); }}
              autoCapitalize="characters"
            />
            {promoCode.trim().length > 0 && !promoResult && (
              <TouchableOpacity onPress={validatePromoCode}
                style={{ backgroundColor: '#E8593C', borderRadius: 10, paddingHorizontal: 14, justifyContent: 'center' }}>
                <Text style={{ color: 'white', fontSize: 12, fontWeight: 'bold' }}>OK</Text>
              </TouchableOpacity>
            )}
          </View>
          {promoResult && (
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
              <Text style={{ color: '#22C55E', fontSize: 12, fontWeight: '600' }}>
                ✅ {promoResult.description} (-{promoResult.discount?.toLocaleString()} F)
              </Text>
            </View>
          )}
          {promoError ? <Text style={{ color: '#E74C3C', fontSize: 11, marginTop: 4 }}>{promoError}</Text> : null}
        </View>

        {/* Budget */}
        <View style={{ backgroundColor: '#2D2D4E', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 20 }}>
          <Text style={{ color: '#8A8A9A', fontSize: 11, marginBottom: 4 }}>💰 Votre budget (FCFA)</Text>
          <TextInput
            style={{ color: '#E8593C', fontSize: 22, fontWeight: 'bold' }}
            placeholder="Ex: 1500"
            placeholderTextColor="#8A8A9A"
            keyboardType="numeric"
            value={budget}
            onChangeText={setBudget}
          />
          {suggestedPrice ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
              <Text style={{ color: '#22C55E', fontSize: 11 }}>
                💡 Prix estimé : {suggestedPrice.min.toLocaleString()} – {suggestedPrice.max.toLocaleString()} FCFA
              </Text>
            </View>
          ) : (
            <Text style={{ color: '#8A8A9A', fontSize: 11, marginTop: 4 }}>Les chauffeurs voient votre budget et font des offres</Text>
          )}
        </View>

        {/* Bouton */}
        <TouchableOpacity
          onPress={handleCreate}
          disabled={loading}
          style={{
            backgroundColor: '#E8593C',
            borderRadius: 18,
            paddingVertical: 16,
            alignItems: 'center',
            opacity: loading ? 0.7 : 1,
          }}
        >
          <Text style={{ color: 'white', fontSize: 17, fontWeight: 'bold' }}>
            {loading ? 'Recherche de chauffeurs...' : '🚗 Trouver un chauffeur'}
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}
