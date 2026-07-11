import React, { useState, useEffect, useRef, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, ActivityIndicator, Keyboard, ScrollView, Platform, Animated } from 'react-native';
import { notify } from '../../utils/webAlert';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';
import { f } from '../../theme/fonts';
import MapView, { Marker } from '../../components/MapViewCompat';
import * as Location from 'expo-location';
import { useNegotiationStore } from '../../store/negotiation.store';
import { useAuthStore } from '../../store/auth.store';
import { searchAddress, reverseGeocode } from '../../services/geocoding.service';
import { getRoute } from '../../services/route.service';
import apiClient from '../../api/client';

const NIAMEY = { latitude: 13.5137, longitude: 2.1098, latitudeDelta: 0.06, longitudeDelta: 0.06 };

export default function PassengerHomeScreen({ navigation, route }) {
  const { user, logout } = useAuthStore();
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
  const [gpsError, setGpsError] = useState('');
  const [suggestedPrice, setSuggestedPrice] = useState(null);
  const [promoCode, setPromoCode] = useState('');
  const [promoResult, setPromoResult] = useState(null);
  const [promoError, setPromoError] = useState('');
  const [savedAddresses, setSavedAddresses] = useState([]);
  const [vehicleType, setVehicleType] = useState(null);
  const [announcement, setAnnouncement] = useState(null);
  const [announcementDismissed, setAnnouncementDismissed] = useState(false);
  const [gpsRetry, setGpsRetry] = useState(0);
  const [showSidebar, setShowSidebar] = useState(false);
  const sidebarAnim = useRef(new Animated.Value(-300)).current;
  const searchTimeout = useRef(null);
  const activeFieldRef = useRef(null); // ref stable pour selectSuggestion (évite le reset du onBlur)

  // Démarre l'animation après que showSidebar soit true et la vue montée
  useEffect(() => {
    if (showSidebar) {
      sidebarAnim.setValue(-300);
      Animated.timing(sidebarAnim, { toValue: 0, duration: 260, useNativeDriver: false }).start();
    }
  }, [showSidebar]);

  const openSidebar = () => setShowSidebar(true);
  const closeSidebar = () => {
    Animated.timing(sidebarAnim, { toValue: -300, duration: 220, useNativeDriver: false }).start(() => setShowSidebar(false));
  };

  useEffect(() => {
    apiClient.get('/announcements/latest').then(res => { if (res.success && res.data) setAnnouncement(res.data); }).catch(() => {});
  }, []);

  const fetchEstimate = async (pickup, dropoff, vType) => {
    try {
      const res = await apiClient.get('/rides/estimate', {
        params: { fromLat: pickup.lat, fromLng: pickup.lng, toLat: dropoff.lat, toLng: dropoff.lng, vehicleType: vType || 'SEDAN' },
      });
      if (res.success) return res.data;
    } catch {}
    return null;
  };

  // Charger adresses sauvegardées
  useEffect(() => {
    apiClient.get('/addresses').then(res => { if (res.success) setSavedAddresses(res.data); }).catch(() => {});
  }, []);

  // GPS réel au démarrage (et à chaque retry)
  useEffect(() => {
    if (prefill?.pickupText && gpsRetry === 0) { setGpsLoading(false); return; }

    const applyCoords = async (latitude, longitude) => {
      setGpsError('');
      setPickupCoord({ lat: latitude, lng: longitude });
      mapRef.current?.animateToRegion(
        { latitude, longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 600
      );
      try {
        const geo = await reverseGeocode(latitude, longitude);
        setPickupText(geo.label || 'Ma position');
      } catch {
        setPickupText('Ma position');
      }
    };

    if (Platform.OS === 'web') {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGpsError('GPS non supporté par ce navigateur.');
        setGpsLoading(false);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            await applyCoords(pos.coords.latitude, pos.coords.longitude);
          } catch (e) {
            setPickupText('Ma position');
          } finally {
            setGpsLoading(false);
          }
        },
        (err) => {
          // Au démarrage automatique : échec silencieux, l'utilisateur tape son adresse
          // Seulement si l'utilisateur a cliqué manuellement sur 📍 : afficher l'erreur
          if (gpsRetry > 0) {
            const msgs = {
              1: 'Permission refusée — cliquez sur 🔒 dans la barre d\'adresse → Localisation → Autoriser.',
              2: 'Position introuvable sur cet appareil.',
              3: 'GPS indisponible sur ce PC — entrez votre adresse manuellement.',
            };
            setGpsError(msgs[err.code] || `Erreur GPS (${err.code}): ${err.message}`);
          }
          setGpsLoading(false);
        },
        { timeout: 5000, maximumAge: Infinity, enableHighAccuracy: false }
      );
      return;
    }

    // Native (iOS / Android)
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') { setGpsLoading(false); return; }
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        await applyCoords(loc.coords.latitude, loc.coords.longitude);
      } catch (err) {
        console.warn('[GPS native]', err?.message);
      } finally {
        setGpsLoading(false);
      }
    })();
  }, [gpsRetry]);

  // Recherche d'adresse avec debounce
  const handleSearch = useCallback((text, field) => {
    if (field === 'pickup') { setPickupText(text); setPickupCoord(null); }
    else { setDropoffText(text); setDropoffCoord(null); }
    setActiveField(field);
    activeFieldRef.current = field;

    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    if (text.length < 3) { setSuggestions([]); return; }

    searchTimeout.current = setTimeout(async () => {
      const results = await searchAddress(text);
      setSuggestions(results);
    }, 400);
  }, []);

  // Sélection d'une suggestion
  const selectSuggestion = (item) => {
    const field = activeFieldRef.current || activeField;
    const coord = { lat: item.lat, lng: item.lng };
    if (field === 'pickup') {
      setPickupText(item.label);
      setPickupCoord(coord);
    } else {
      setDropoffText(item.label);
      setDropoffCoord(coord);
    }
    setSuggestions([]);
    setActiveField(null);
    activeFieldRef.current = null;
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
    if (!budget || !pickupText || !dropoffText) return notify('Champs manquants', 'Remplissez tous les champs');
    if (parseInt(budget) < 100) return notify('Budget trop faible', 'Le budget minimum est de 100 FCFA');
    if (!pickupCoord || !dropoffCoord) return notify('Adresses invalides', 'Sélectionnez des adresses dans la liste de suggestions');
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
    } catch (err) { notify('Erreur', err.message); }
    finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A1A2E', position: 'relative' }}>
      {/* Bannière annonce */}
      {announcement && !announcementDismissed && (
        <View style={{ backgroundColor: '#E8593C15', borderBottomWidth: 1, borderBottomColor: '#E8593C30', paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={{ fontSize: f(16) }}>📢</Text>
          <Text style={{ color: '#EEEEF5', fontSize: f(13), flex: 1 }} numberOfLines={2}>{announcement.title}: {announcement.body}</Text>
          <TouchableOpacity onPress={() => setAnnouncementDismissed(true)}>
            <Text style={{ color: '#E8593C', fontSize: f(18), fontWeight: 'bold' }}>×</Text>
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
              <Text style={{ fontSize: f(12) }}>📍</Text>
            </View>
          </Marker>
        )}
        {dropoffCoord && (
          <Marker coordinate={{ latitude: dropoffCoord.lat, longitude: dropoffCoord.lng }} title="Arrivée">
            <View style={{ backgroundColor: '#27AE60', borderRadius: 20, padding: 6, borderWidth: 2, borderColor: 'white' }}>
              <Text style={{ fontSize: f(12) }}>🏁</Text>
            </View>
          </Marker>
        )}
      </MapView>

      {/* Formulaire */}
      <View style={{ flex: 1 }}>
        {/* En-tête fixe */}
        <View style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity
            onPress={openSidebar}
            style={{ width: 46, height: 46, backgroundColor: '#E8593C', borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: f(22), color: 'white' }}>☰</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 1 }}>
              Bonjour, {user?.name?.split(' ')[0] || 'Passager'} 👋
            </Text>
            <Text style={{ color: '#9A9AB0', fontSize: f(15) }}>Où allez-vous ?</Text>
          </View>
        </View>

        {/* Suggestions autocomplete */}
        {suggestions.length > 0 && (
          <View style={{ marginHorizontal: 20, backgroundColor: '#1E1E38', borderRadius: 16, maxHeight: 240, overflow: 'hidden', zIndex: 99, borderWidth: 1.5, borderColor: '#3A3A5A', shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.5, shadowRadius: 12, elevation: 12 }}>
            <FlatList
              data={suggestions}
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => selectSuggestion(item)}
                  style={{ paddingHorizontal: 18, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: '#2A2A4A', flexDirection: 'row', alignItems: 'center', gap: 12 }}
                >
                  <Text style={{ fontSize: f(18) }}>{activeField === 'pickup' ? '📍' : '🏁'}</Text>
                  <Text style={{ color: 'white', fontSize: f(16), flex: 1 }}>{item.label}</Text>
                </TouchableOpacity>
              )}
            />
          </View>
        )}

        {/* Contenu scrollable */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 20 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Raccourcis adresses sauvegardées */}
          {savedAddresses.length > 0 && (
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14, marginTop: 10 }}>
              {savedAddresses.slice(0, 3).map(addr => (
                <TouchableOpacity
                  key={addr.id}
                  onPress={() => {
                    setDropoffText(addr.address);
                    setDropoffCoord({ lat: addr.lat, lng: addr.lng });
                    setSuggestions([]);
                  }}
                  style={{ flex: 1, backgroundColor: '#1E1E38', borderRadius: 16, padding: 14, alignItems: 'center', borderWidth: 1.5, borderColor: '#3A3A5A' }}
                >
                  <Text style={{ fontSize: f(24), marginBottom: 4 }}>
                    {addr.label === 'HOME' ? '🏠' : addr.label === 'WORK' ? '💼' : '📍'}
                  </Text>
                  <Text style={{ color: '#9A9AB0', fontSize: f(13), fontWeight: '600' }} numberOfLines={1}>
                    {addr.label === 'HOME' ? 'Maison' : addr.label === 'WORK' ? 'Bureau' : addr.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Bloc départ + destination */}
          <View style={{ marginBottom: 12, marginTop: savedAddresses.length > 0 ? 0 : 8 }}>
            {/* Pickup */}
            <View style={[
              { backgroundColor: '#12122A', borderRadius: 18, borderWidth: 1.5, borderColor: '#2A2A4A', paddingHorizontal: 16, paddingVertical: 14, marginBottom: 6 },
              activeField === 'pickup' && { borderColor: '#E8593C80', backgroundColor: '#170E0A' },
            ]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#E8593C20', alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialCommunityIcons name="map-marker" size={20} color="#E8593C" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#6B6B80', fontSize: f(11), fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 3 }}>Départ</Text>
                  <TextInput
                    style={{ color: 'white', fontSize: f(15), minHeight: 22 }}
                    placeholder={gpsLoading ? 'Localisation en cours…' : 'Votre adresse de départ'}
                    placeholderTextColor={gpsLoading ? '#E8593C70' : '#4A4A6A'}
                    value={pickupText}
                    onChangeText={(t) => handleSearch(t, 'pickup')}
                    onFocus={() => { setActiveField('pickup'); activeFieldRef.current = 'pickup'; }}
                    onBlur={() => setActiveField(null)}
                  />
                </View>
                {gpsLoading ? (
                  <ActivityIndicator size="small" color="#E8593C" />
                ) : pickupText ? (
                  <TouchableOpacity onPress={() => { setPickupText(''); setPickupCoord(null); setSuggestions([]); }}
                    style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#2A2A4A', alignItems: 'center', justifyContent: 'center' }}>
                    <MaterialCommunityIcons name="close" size={16} color="#9A9AB0" />
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity onPress={() => { setGpsLoading(true); setGpsRetry(n => n + 1); }}
                    style={{ width: 40, height: 40, borderRadius: 14, backgroundColor: '#E8593C18', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: '#E8593C40' }}>
                    <MaterialCommunityIcons name="crosshairs-gps" size={20} color="#E8593C" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Erreur GPS */}
            {gpsError ? (
              <View style={{ backgroundColor: '#E8593C15', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 6, borderWidth: 1, borderColor: '#E8593C40' }}>
                <Text style={{ color: '#E8593C', fontSize: f(12) }}>⚠️ {gpsError}</Text>
              </View>
            ) : null}

            {/* Connecteur */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginLeft: 35, marginBottom: 6 }}>
              <View style={{ width: 2, height: 14, backgroundColor: '#2A2A4A', marginLeft: 18 }} />
            </View>

            {/* Dropoff */}
            <View style={[
              { backgroundColor: '#12122A', borderRadius: 18, borderWidth: 1.5, borderColor: '#2A2A4A', paddingHorizontal: 16, paddingVertical: 14 },
              activeField === 'dropoff' && { borderColor: '#22C55E80', backgroundColor: '#0A170E' },
            ]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: '#22C55E20', alignItems: 'center', justifyContent: 'center' }}>
                  <MaterialCommunityIcons name="map-marker-check" size={20} color="#22C55E" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: '#6B6B80', fontSize: f(11), fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 3 }}>Destination</Text>
                  <TextInput
                    style={{ color: 'white', fontSize: f(15), minHeight: 22 }}
                    placeholder="Où allez-vous ?"
                    placeholderTextColor="#4A4A6A"
                    value={dropoffText}
                    onChangeText={(t) => handleSearch(t, 'dropoff')}
                    onFocus={() => { setActiveField('dropoff'); activeFieldRef.current = 'dropoff'; }}
                    onBlur={() => setActiveField(null)}
                  />
                </View>
              </View>
            </View>
          </View>

          {/* Info itinéraire */}
          {routeInfo && (
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#3B82F615', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: '#3B82F630' }}>
                <MaterialCommunityIcons name="map-marker-distance" size={16} color="#3B82F6" />
                <Text style={{ color: '#3B82F6', fontSize: f(14), fontWeight: '700' }}>{routeInfo.distanceKm} km</Text>
              </View>
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#8B5CF615', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, borderWidth: 1, borderColor: '#8B5CF630' }}>
                <MaterialCommunityIcons name="clock-fast" size={16} color="#8B5CF6" />
                <Text style={{ color: '#8B5CF6', fontSize: f(14), fontWeight: '700' }}>~{routeInfo.durationMin} min</Text>
              </View>
            </View>
          )}

          {/* Type de véhicule */}
          <View style={{ marginBottom: 14 }}>
            <Text style={{ color: '#9A9AB0', fontSize: f(13), fontWeight: '700', marginBottom: 10, textTransform: 'uppercase', letterSpacing: 0.8 }}>Type de véhicule</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {[
                { key: null,       label: 'Tous',     icon: 'tune-variant',      color: '#8B5CF6' },
                { key: 'MOTO',     label: 'Moto',     icon: 'motorbike',         color: '#F59E0B' },
                { key: 'TRICYCLE', label: 'Tricycle', icon: 'rickshaw',          color: '#10B981' },
                { key: 'SEDAN',    label: 'Berline',  icon: 'car-side',          color: '#3B82F6' },
                { key: 'SUV',      label: 'SUV',      icon: 'car-estate',        color: '#E8593C' },
              ].map(v => {
                const active = vehicleType === v.key;
                return (
                  <TouchableOpacity
                    key={String(v.key)}
                    onPress={() => setVehicleType(v.key)}
                    style={{
                      flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 18,
                      backgroundColor: active ? `${v.color}22` : '#12122A',
                      borderWidth: 2, borderColor: active ? v.color : '#2A2A4A',
                    }}
                  >
                    <View style={{ width: 36, height: 36, borderRadius: 12, backgroundColor: active ? `${v.color}30` : '#1E1E38', alignItems: 'center', justifyContent: 'center', marginBottom: 5 }}>
                      <MaterialCommunityIcons name={v.icon} size={20} color={active ? v.color : '#6B6B80'} />
                    </View>
                    <Text style={{ color: active ? v.color : '#9A9AB0', fontSize: f(11), fontWeight: '700' }}>{v.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Code promo */}
          <View style={{ backgroundColor: '#12122A', borderRadius: 20, borderWidth: 1.5, borderColor: activeField === 'promo' ? '#E8593C70' : '#2A2A4A', paddingHorizontal: 18, paddingVertical: 16, marginBottom: 12 }}>
            <Text style={{ color: '#9A9AB0', fontSize: f(14), fontWeight: '600', marginBottom: 10 }}>🏷️ Code promo (optionnel)</Text>
            <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <TextInput
                style={{ flex: 1, color: 'white', fontSize: f(18), fontWeight: '700', letterSpacing: 3, minHeight: 28 }}
                placeholder="Ex: NIAMEY20"
                placeholderTextColor="#4A4A6A"
                value={promoCode}
                onChangeText={(t) => { setPromoCode(t); setPromoResult(null); setPromoError(''); }}
                autoCapitalize="characters"
                onFocus={() => setActiveField('promo')}
                onBlur={() => setActiveField(null)}
              />
              {promoCode.trim().length > 0 && !promoResult && (
                <TouchableOpacity onPress={validatePromoCode}
                  style={{ backgroundColor: '#E8593C', borderRadius: 14, paddingHorizontal: 18, paddingVertical: 10 }}>
                  <Text style={{ color: 'white', fontSize: f(15), fontWeight: 'bold' }}>Valider</Text>
                </TouchableOpacity>
              )}
            </View>
            {promoResult && (
              <Text style={{ color: '#22C55E', fontSize: f(14), fontWeight: '600', marginTop: 8 }}>
                ✅ {promoResult.description} (-{promoResult.discount?.toLocaleString()} F)
              </Text>
            )}
            {promoError ? <Text style={{ color: '#E74C3C', fontSize: f(14), marginTop: 8 }}>{promoError}</Text> : null}
          </View>

          {/* Budget */}
          <View style={{ backgroundColor: '#12122A', borderRadius: 20, borderWidth: 1.5, borderColor: activeField === 'budget' ? '#E8593C70' : '#2A2A4A', paddingHorizontal: 18, paddingVertical: 16, marginBottom: 18 }}>
            <Text style={{ color: '#9A9AB0', fontSize: f(14), fontWeight: '600', marginBottom: 10 }}>💰 Votre budget (FCFA)</Text>
            <TextInput
              style={{ color: '#E8593C', fontSize: f(34), fontWeight: 'bold', minHeight: 44 }}
              placeholder="1 500"
              placeholderTextColor="#3A3A5A"
              keyboardType="numeric"
              value={budget}
              onChangeText={setBudget}
              onFocus={() => setActiveField('budget')}
              onBlur={() => setActiveField(null)}
            />
            {suggestedPrice ? (
              <Text style={{ color: '#22C55E', fontSize: f(14), fontWeight: '600', marginTop: 6 }}>
                💡 Prix estimé : {suggestedPrice.min.toLocaleString()} – {suggestedPrice.max.toLocaleString()} FCFA
              </Text>
            ) : (
              <Text style={{ color: '#5A5A7A', fontSize: f(13), marginTop: 6 }}>Les chauffeurs voient votre budget et font des offres</Text>
            )}
          </View>

          {/* Bouton */}
          <TouchableOpacity
            onPress={handleCreate}
            disabled={loading}
            style={{
              backgroundColor: '#E8593C',
              borderRadius: 20,
              paddingVertical: 22,
              alignItems: 'center',
              marginBottom: 80,
              shadowColor: '#E8593C',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.45,
              shadowRadius: 14,
              elevation: 10,
              opacity: loading ? 0.7 : 1,
            }}
          >
            <Text style={{ color: 'white', fontSize: f(19), fontWeight: 'bold', letterSpacing: 0.3 }}>
              {loading ? '⏳ Recherche...' : '🚗  Trouver un chauffeur'}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* FAB Chatbot */}
      <TouchableOpacity
        onPress={() => navigation.navigate('Chatbot')}
        style={{
          position: 'absolute',
          bottom: 24,
          right: 20,
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: '#E8593C',
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#E8593C',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.5,
          shadowRadius: 10,
          elevation: 8,
        }}
      >
        <Text style={{ fontSize: f(26) }}>✨</Text>
      </TouchableOpacity>

      {/* Sidebar gauche */}
      {showSidebar && (
        <>
          {/* Overlay semi-transparent */}
          <TouchableOpacity
            activeOpacity={1}
            onPress={closeSidebar}
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#00000075', zIndex: 300 }}
          />
          {/* Panneau coulissant */}
          <Animated.View style={{
            position: 'absolute', top: 0, left: 0, bottom: 0, width: 290, zIndex: 301,
            backgroundColor: '#0D0D1A', borderRightWidth: 1, borderRightColor: '#1E1E3A',
            transform: [{ translateX: sidebarAnim }],
          }}>
            {/* Entête utilisateur */}
            <View style={{ backgroundColor: '#12122A', paddingHorizontal: 22, paddingTop: 52, paddingBottom: 22, borderBottomWidth: 1, borderBottomColor: '#1E1E3A' }}>
              <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#E8593C25', alignItems: 'center', justifyContent: 'center', marginBottom: 12, borderWidth: 2, borderColor: '#E8593C50' }}>
                <Text style={{ color: '#E8593C', fontSize: f(24), fontWeight: '800' }}>{user?.name?.[0]?.toUpperCase() || '?'}</Text>
              </View>
              <Text style={{ color: '#EEEEF5', fontSize: f(17), fontWeight: '700' }}>{user?.name || 'Passager'}</Text>
              <Text style={{ color: '#6B6B80', fontSize: f(13), marginTop: 2 }}>{user?.phone || ''}</Text>
            </View>

            {/* Items — scrollables si la liste dépasse l'écran */}
            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              {[
                { icon: '💰', label: 'Portefeuille',          onNav: () => navigation.navigate('PassengerWallet') },
                { icon: '📅', label: 'Courses programmées',    onNav: () => navigation.navigate('ScheduledRides') },
                { icon: '📍', label: 'Adresses sauvegardées',  onNav: () => navigation.navigate('SavedAddresses') },
                { icon: '🔔', label: 'Notifications',          onNav: () => navigation.navigate('Notifications') },
                { icon: '🕘', label: 'Historique des trajets', onNav: () => navigation.navigate('History') },
                { icon: '🤝', label: 'Parrainage',             onNav: () => navigation.navigate('Referral') },
                { icon: '🔒', label: 'Contacts d\'urgence',    onNav: () => navigation.navigate('EmergencyContacts') },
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
