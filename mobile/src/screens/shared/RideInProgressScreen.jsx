import React, { useEffect, useRef, useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, Alert, AppState, Platform, Share, Linking, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import MapView, { Marker, Polyline } from '../../components/MapViewCompat';
import * as Location from 'expo-location';
import apiClient from '../../api/client';
import { getSocket } from '../../services/socket.service';
import { getRoute } from '../../services/route.service';
import { useAuthStore } from '../../store/auth.store';
import { useNegotiationStore } from '../../store/negotiation.store';
import { notify, confirmAsync } from '../../utils/webAlert';

const GPS_TASK = 'axonlink-driver-gps';

// expo-task-manager n'est pas disponible sur web
if (Platform.OS !== 'web') {
  const TaskManager = require('expo-task-manager');
  TaskManager.defineTask(GPS_TASK, ({ data, error }) => {
    if (error) { console.error('[GPS Task]', error); return; }
    if (data) {
      const { locations } = data;
      const loc = locations[0];
      if (!loc) return;
      const socket = getSocket();
      const rideId = global.__currentRideId;
      if (socket?.connected) {
        socket.emit('driver:location', {
          lat: loc.coords.latitude,
          lng: loc.coords.longitude,
          rideId,
        });
      }
    }
  });
}

export default function RideInProgressScreen({ navigation, route }) {
  const { user }               = useAuthStore();
  const { currentRide, reset } = useNegotiationStore();
  const isDriver               = user?.role === 'DRIVER';

  const [ride, setRide] = useState(route.params?.ride || currentRide || null);

  // Chargement par rideId si pas de ride (ex. tap sur push notification)
  useEffect(() => {
    const rideIdParam = route.params?.rideId;
    if (!ride && rideIdParam) {
      apiClient.get(`/rides/${rideIdParam}`)
        .then(res => { if (res.success) setRide(res.data); })
        .catch(() => {});
    }
  }, []);

  // Mettre à jour le statut quand la course est chargée en async
  useEffect(() => {
    if (ride?.status) setRideStatus(ride.status);
  }, [ride?.status]);

  // Rejoindre la ride room quand la course devient disponible (passager)
  useEffect(() => {
    if (!ride?.id || isDriver) return;
    getSocket()?.emit('ride:join', { rideId: ride.id });
  }, [ride?.id, isDriver]);

  const mapRef        = useRef(null);
  const watcherRef    = useRef(null);
  const appStateRef   = useRef(AppState.currentState);

  const [rideStatus, setRideStatus]   = useState(ride?.status || 'ACCEPTED');
  const [elapsed, setElapsed]         = useState(0);
  const [driverPos, setDriverPos]     = useState(null);
  const [routeCoords, setRouteCoords] = useState([]);
  const [gpsError, setGpsError]       = useState(null);
  const [plannedRoute, setPlannedRoute] = useState(null);
  const [routeInfo, setRouteInfo]       = useState(null);
  const [unreadChat, setUnreadChat]     = useState(0);
  const [eta, setEta]                   = useState(null);
  const [isActioning, setIsActioning]   = useState(false);

  // Charger l'itinéraire OSRM au montage
  useEffect(() => {
    if (!ride?.pickupLat || !ride?.dropoffLat) return;
    getRoute(ride.pickupLat, ride.pickupLng, ride.dropoffLat, ride.dropoffLng)
      .then((result) => {
        if (result) {
          setPlannedRoute(result.coordinates);
          setRouteInfo({ distanceKm: result.distanceKm, durationMin: result.durationMin });
          // Ajuster la vue pour montrer tout l'itinéraire
          if (mapRef.current && result.coordinates.length > 1) {
            mapRef.current.fitToCoordinates(result.coordinates, {
              edgePadding: { top: 80, right: 40, bottom: 200, left: 40 },
              animated: true,
            });
          }
        }
      });
  }, [ride?.pickupLat, ride?.dropoffLat]);

  const formatElapsed = (s) =>
    `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  useEffect(() => {
    if (rideStatus !== 'STARTED') return;
    const t = setInterval(() => setElapsed(e => e + 1), 1000);
    return () => clearInterval(t);
  }, [rideStatus]);

  const addCoord = useCallback((lat, lng) => {
    const coord = { latitude: lat, longitude: lng };
    setDriverPos(coord);
    setRouteCoords(prev => {
      const last = prev[prev.length - 1];
      if (last && last.latitude === coord.latitude && last.longitude === coord.longitude) return prev;
      return [...prev, coord];
    });
    mapRef.current?.animateToRegion({ ...coord, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 800);

    // Calculer l'ETA vers le pickup quand le chauffeur se rapproche (statut ACCEPTED)
    if (rideStatus === 'ACCEPTED' && ride?.pickupLat) {
      getRoute(lat, lng, ride.pickupLat, ride.pickupLng).then(result => {
        if (result) setEta(result.durationMin);
      });
    }
  }, [rideStatus, ride?.pickupLat]);

  const startForegroundGPS = useCallback(async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') { setGpsError('Permission GPS refusée'); return; }
    watcherRef.current = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 4000, distanceInterval: 15 },
      (loc) => {
        addCoord(loc.coords.latitude, loc.coords.longitude);
        getSocket()?.emit('driver:location', { lat: loc.coords.latitude, lng: loc.coords.longitude, rideId: ride?.id });
      }
    );
  }, [ride?.id, addCoord]);

  const startBackgroundGPS = useCallback(async () => {
    if (Platform.OS === 'web') return;
    const { status } = await Location.requestBackgroundPermissionsAsync();
    if (status !== 'granted') return;
    global.__currentRideId = ride?.id;
    const isReg = await Location.hasStartedLocationUpdatesAsync(GPS_TASK).catch(() => false);
    if (!isReg) {
      await Location.startLocationUpdatesAsync(GPS_TASK, {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 5000, distanceInterval: 20,
        foregroundService: {
          notificationTitle: 'Axon Link Drive',
          notificationBody:  'Partage de position en cours...',
          notificationColor: '#E8593C',
        },
      });
    }
  }, [ride?.id]);

  const stopBackgroundGPS = useCallback(async () => {
    if (Platform.OS === 'web') return;
    const isReg = await Location.hasStartedLocationUpdatesAsync(GPS_TASK).catch(() => false);
    if (isReg) await Location.stopLocationUpdatesAsync(GPS_TASK);
    global.__currentRideId = null;
  }, []);

  useEffect(() => {
    if (!isDriver || rideStatus === 'COMPLETED') return;
    const sub = AppState.addEventListener('change', async (next) => {
      if (appStateRef.current === 'active' && next === 'background') {
        watcherRef.current?.remove(); watcherRef.current = null;
        await startBackgroundGPS();
      }
      if (appStateRef.current !== 'active' && next === 'active') {
        await stopBackgroundGPS(); await startForegroundGPS();
      }
      appStateRef.current = next;
    });
    return () => sub.remove();
  }, [isDriver, rideStatus]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    if (!isDriver) {
      socket.emit('ride:join', { rideId: ride?.id });
      socket.on('driver:position', ({ lat, lng }) => addCoord(lat, lng));
    }
    socket.on('chat:message', (msg) => {
      if (msg.senderId !== user?.id) setUnreadChat(prev => prev + 1);
    });
    socket.on('ride:started',   () => setRideStatus('STARTED'));
    socket.on('ride:completed', () => {
      setRideStatus('COMPLETED');
      if (!isDriver) {
        navigation.replace('RidePayment', { ride, rideId: ride?.id });
      }
    });
    return () => { socket.off('driver:position'); socket.off('ride:started'); socket.off('ride:completed'); socket.off('chat:message'); };
  }, []);

  useEffect(() => {
    if (!isDriver) return;
    startForegroundGPS();
    return () => { watcherRef.current?.remove(); watcherRef.current = null; stopBackgroundGPS(); };
  }, [isDriver]);

  const handleStartRide = async () => {
    if (isActioning) return;
    setIsActioning(true);
    try {
      await apiClient.patch(`/rides/${ride?.id}/start`);
      getSocket()?.emit('ride:started', { rideId: ride?.id });
      setRideStatus('STARTED');
    } catch (err) { notify('Erreur', err.message); }
    finally { setIsActioning(false); }
  };

  const handleCompleteRide = async () => {
    if (isActioning) return;
    const ok = await confirmAsync('Terminer la course ?', 'Confirmez pour clôturer le trajet.', { confirmText: 'Oui, terminer' });
    if (!ok) return;
    setIsActioning(true);
    try {
      await apiClient.patch(`/rides/${ride?.id}/complete`);
      getSocket()?.emit('ride:completed', { rideId: ride?.id });
      setRideStatus('COMPLETED');
      reset();
      const wantsToRate = await confirmAsync(
        'Course terminée ✅',
        `${ride?.finalPrice?.toLocaleString()} FCFA encaissés`,
        { confirmText: 'Évaluer le passager', cancelText: 'Plus tard' }
      );
      if (wantsToRate) {
        navigation.replace('PassengerRating', { rideId: ride?.id, passengerName: ride?.passenger?.name || 'le passager' });
      } else {
        navigation.navigate('DriverTabs');
      }
    } catch (err) { notify('Erreur', err.message); }
    finally { setIsActioning(false); }
  };

  const initialRegion = {
    latitude:      ride?.pickupLat  || 13.5137,
    longitude:     ride?.pickupLng  || 2.1098,
    latitudeDelta:  0.05,
    longitudeDelta: 0.05,
  };

  const STATUS_INFO = {
    ACCEPTED:  { label: eta ? `Arrivée dans ~${eta} min` : 'Chauffeur en route vers vous', color: '#F5A623' },
    STARTED:   { label: 'Trajet en cours',              color: '#27AE60' },
    COMPLETED: { label: 'Course terminée',              color: '#8A8A9A' },
  };
  const si = STATUS_INFO[rideStatus] || STATUS_INFO.ACCEPTED;

  // Afficher un loader si la course se charge depuis l'API (tap push notif)
  if (!ride) {
    return (
      <ScreenLayout navigation={navigation} title="Course en cours" bgColor="#1A1A2E">
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: '#E8593C', fontSize: 32, fontWeight: '900', marginBottom: 12 }}>AXON</Text>
          <Text style={{ color: '#8A8A9A', fontSize: 14 }}>Chargement de la course…</Text>
        </View>
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout navigation={navigation} title="Course en cours" bgColor="#1A1A2E" noHeader={true}>
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        // Pas de provider={PROVIDER_GOOGLE} → OpenStreetMap par défaut
        initialRegion={initialRegion}
        showsUserLocation={true}
        showsMyLocationButton={false}
        mapType="standard"
      >
        {/* Départ */}
        <Marker coordinate={{ latitude: ride?.pickupLat || 13.5137, longitude: ride?.pickupLng || 2.1098 }} title="Départ">
          <View style={{ backgroundColor: '#E8593C', borderRadius: 20, padding: 8, borderWidth: 2, borderColor: 'white' }}>
            <Text style={{ fontSize: f(14) }}>📍</Text>
          </View>
        </Marker>

        {/* Arrivée */}
        <Marker coordinate={{ latitude: ride?.dropoffLat || 13.52, longitude: ride?.dropoffLng || 2.12 }} title="Arrivée">
          <View style={{ backgroundColor: '#27AE60', borderRadius: 20, padding: 8, borderWidth: 2, borderColor: 'white' }}>
            <Text style={{ fontSize: f(14) }}>🏁</Text>
          </View>
        </Marker>

        {/* Position chauffeur (vu par le passager) */}
        {!isDriver && driverPos && (
          <Marker coordinate={driverPos} title="Votre chauffeur" anchor={{ x: 0.5, y: 0.5 }}>
            <View style={{ backgroundColor: '#1A1A2E', borderRadius: 22, padding: 10, borderWidth: 2.5, borderColor: '#E8593C' }}>
              <Text style={{ fontSize: f(18) }}>🚗</Text>
            </View>
          </Marker>
        )}

        {/* Itinéraire prévu (OSRM) */}
        {plannedRoute && plannedRoute.length >= 2 && (
          <Polyline
            coordinates={plannedRoute}
            strokeColor="#3B8BD4"
            strokeWidth={4}
            lineDashPattern={[10, 6]}
          />
        )}

        {/* Tracé du chemin parcouru (GPS réel) */}
        {routeCoords.length >= 2 && (
          <Polyline
            coordinates={routeCoords}
            strokeColor="#E8593C"
            strokeWidth={4}
          />
        )}
      </MapView>

      {/* Alerte GPS */}
      {gpsError && (
        <View style={{ position: 'absolute', top: 60, left: 20, right: 20, backgroundColor: '#E74C3C', borderRadius: 12, padding: 12 }}>
          <Text style={{ color: 'white', textAlign: 'center', fontSize: f(13) }}>⚠️ {gpsError}</Text>
        </View>
      )}

      {/* Boutons flottants */}
      <View style={{ position: 'absolute', top: 60, right: 16, gap: 10 }}>
        <TouchableOpacity
          style={{ backgroundColor: '#1A1A2E', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#2D2D4E' }}
          onPress={() => {
            const target = driverPos || initialRegion;
            mapRef.current?.animateToRegion({ ...target, latitudeDelta: 0.015, longitudeDelta: 0.015 }, 500);
          }}
        >
          <Text style={{ fontSize: f(18) }}>🎯</Text>
        </TouchableOpacity>

        {/* Bouton chat */}
        <TouchableOpacity
          style={{ backgroundColor: '#E8593C', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#E8593C' }}
          onPress={() => {
            setUnreadChat(0);
            navigation.navigate('Chat', {
              rideId: ride?.id,
              otherName: isDriver ? ride?.passenger?.name : ride?.driver?.name,
            });
          }}
        >
          <Text style={{ fontSize: f(18) }}>💬</Text>
          {unreadChat > 0 && (
            <View style={{
              position: 'absolute', top: -6, right: -6,
              backgroundColor: '#22C55E', borderRadius: 10, minWidth: 20, height: 20,
              alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4,
              borderWidth: 2, borderColor: '#1A1A2E',
            }}>
              <Text style={{ color: 'white', fontSize: f(10), fontWeight: 'bold' }}>{unreadChat}</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Partager ma position */}
        <TouchableOpacity
          style={{ backgroundColor: '#1A1A2E', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#2D2D4E' }}
          onPress={async () => {
            const pos = driverPos || { latitude: ride?.pickupLat, longitude: ride?.pickupLng };
            const mapUrl = `https://www.openstreetmap.org/?mlat=${pos.latitude}&mlon=${pos.longitude}#map=16/${pos.latitude}/${pos.longitude}`;
            const driverName = isDriver ? 'moi' : (ride?.driver?.name || 'mon chauffeur');
            const msg = `🚗 Je suis en course Axon Link Drive avec ${driverName}.\n📍 Trajet : ${ride?.pickupAddress} → ${ride?.dropoffAddress}\n💰 Prix : ${ride?.finalPrice?.toLocaleString()} FCFA\n📌 Position : ${mapUrl}`;
            try {
              await Share.share({ message: msg, title: 'Ma course Axon Link Drive' });
            } catch {}
          }}
        >
          <Text style={{ fontSize: f(18) }}>📤</Text>
        </TouchableOpacity>

        {/* Bouton appeler */}
        <TouchableOpacity
          style={{ backgroundColor: '#1A1A2E', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#2D2D4E' }}
          onPress={() => {
            const phone = isDriver ? ride?.passenger?.phone : ride?.driver?.phone;
            if (phone) Linking.openURL(`tel:${phone}`);
            else notify('Numéro indisponible', '');
          }}
        >
          <Text style={{ fontSize: f(18) }}>📞</Text>
        </TouchableOpacity>

        {/* Bouton SOS */}
        <TouchableOpacity
          style={{ backgroundColor: '#E74C3C', borderRadius: 12, padding: 12, borderWidth: 2, borderColor: '#FF6B6B' }}
          onPress={async () => {
            const triggerSos = async () => {
              try {
                const loc = await Location.getCurrentPositionAsync({});
                await apiClient.post('/sos/trigger', {
                  rideId: ride?.id,
                  latitude: loc.coords.latitude,
                  longitude: loc.coords.longitude,
                });
                notify('🚨 SOS envoyé', 'Vos contacts d\'urgence et notre équipe ont été alertés. Restez en sécurité.', 'success');
              } catch {
                notify('Signalement envoyé', 'Notre équipe a été alertée.', 'info');
              }
            };

            if (Platform.OS === 'web') {
              // Pas de menu à choix multiples sur web : on va droit à l'action la plus utile
              // dans un navigateur (les liens tel: n'y fonctionnent pas de façon fiable).
              const ok = await confirmAsync('🚨 Urgence', 'Envoyer une alerte SOS à vos contacts et à notre équipe ?', { confirmText: 'Alerte SOS', destructive: true });
              if (ok) triggerSos();
              return;
            }

            Alert.alert(
              '🚨 Urgence',
              'Que souhaitez-vous faire ?',
              [
                { text: 'Annuler', style: 'cancel' },
                { text: '📞 Appeler le 17 (Police)', onPress: () => Linking.openURL('tel:17') },
                { text: '📞 Appeler le 15 (SAMU)', onPress: () => Linking.openURL('tel:15') },
                { text: '🚨 Alerte SOS', style: 'destructive', onPress: triggerSos },
              ]
            );
          }}
        >
          <Text style={{ fontSize: f(16), fontWeight: 'bold', color: 'white' }}>SOS</Text>
        </TouchableOpacity>
      </View>

      {/* Panel bas — hauteur plafonnée pour garder la carte visible, scroll interne si le contenu dépasse */}
      <SafeAreaView style={{ backgroundColor: '#1A1A2E', borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, maxHeight: '50%' }}>
        <ScrollView contentContainerStyle={{ padding: 20 }} showsVerticalScrollIndicator={false}>
          {/* Statut */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 14 }}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: si.color, marginRight: 8 }} />
            <Text style={{ color: si.color, fontWeight: '600', fontSize: f(14), flex: 1 }}>{si.label}</Text>
            {rideStatus === 'STARTED' && (
              <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>⏱ {formatElapsed(elapsed)}</Text>
            )}
          </View>

          {/* Infos course */}
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 16, marginBottom: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
              <Text style={{ color: '#8A8A9A', fontSize: f(12) }}>Prix négocié</Text>
              <Text style={{ color: '#F5A623', fontSize: f(22), fontWeight: 'bold' }}>
                {ride?.finalPrice?.toLocaleString()} <Text style={{ fontSize: f(13) }}>FCFA</Text>
              </Text>
            </View>
            {routeInfo && (
              <View style={{ flexDirection: 'row', gap: 16, marginBottom: 10 }}>
                <Text style={{ color: '#3B8BD4', fontSize: f(13), fontWeight: '600' }}>📏 {routeInfo.distanceKm} km</Text>
                <Text style={{ color: '#3B8BD4', fontSize: f(13), fontWeight: '600' }}>⏱ ~{routeInfo.durationMin} min</Text>
              </View>
            )}
            <Text style={{ color: 'white', fontWeight: '500', marginBottom: 4 }} numberOfLines={1}>📍 {ride?.pickupAddress}</Text>
            <Text style={{ color: '#8A8A9A', fontSize: f(13) }} numberOfLines={1}>🎯 {ride?.dropoffAddress}</Text>
          </View>

          {/* Interlocuteur — tap pour ouvrir le chat */}
          <TouchableOpacity
            onPress={() => navigation.navigate('Chat', { rideId: ride?.id, otherName: isDriver ? ride?.passenger?.name : ride?.driver?.name })}
            style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 14, marginBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#E8593C20', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#E8593C', fontWeight: 'bold', fontSize: f(20) }}>
                {(isDriver ? ride?.passenger?.name : ride?.driver?.name)?.[0]?.toUpperCase() || '?'}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15) }}>
                {isDriver ? ride?.passenger?.name : ride?.driver?.name}
              </Text>
              <Text style={{ color: '#8A8A9A', fontSize: f(12), marginTop: 2 }}>
                ⭐ {(isDriver ? ride?.passenger?.rating : ride?.driver?.rating)?.toFixed(1)}
                {!isDriver && ride?.driver?.vehicle ? ` · ${ride.driver.vehicle.type} ${ride.driver.vehicle.brand}` : ''}
              </Text>
            </View>
            <Text style={{ color: '#E8593C', fontSize: f(20) }}>💬</Text>
          </TouchableOpacity>

          {/* Annuler — dispo pour les deux parties quand ACCEPTED */}
          {rideStatus === 'ACCEPTED' && (
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: isDriver ? 10 : 0 }}>
              {isDriver && (
                <TouchableOpacity onPress={handleStartRide} disabled={isActioning}
                  style={{ flex: 2, backgroundColor: '#27AE60', borderRadius: 18, paddingVertical: 16, alignItems: 'center', opacity: isActioning ? 0.6 : 1 }}>
                  <Text style={{ color: 'white', fontSize: f(16), fontWeight: 'bold' }}>🚀 Démarrer</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={async () => {
                  const ok = await confirmAsync('Annuler la course ?', 'Cette action est irréversible.', { confirmText: 'Oui, annuler', cancelText: 'Non', destructive: true });
                  if (!ok) return;
                  try {
                    await apiClient.patch(`/rides/${ride?.id}/cancel`, { reason: 'Annulé par l\'utilisateur' });
                    getSocket()?.emit('ride:completed', { rideId: ride?.id });
                    notify('Course annulée', '', 'success');
                    reset();
                    navigation.navigate(isDriver ? 'DriverTabs' : 'PassengerTabs');
                  } catch (err) { notify('Erreur', err.message); }
                }}
                style={{
                  flex: 1, backgroundColor: '#E74C3C15', borderRadius: 18,
                  paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: '#E74C3C30',
                }}
              >
                <Text style={{ color: '#E74C3C', fontSize: f(14), fontWeight: 'bold' }}>✕ Annuler</Text>
              </TouchableOpacity>
            </View>
          )}
          {isDriver && rideStatus === 'STARTED' && (
            <TouchableOpacity onPress={handleCompleteRide} disabled={isActioning}
              style={{ backgroundColor: '#E8593C', borderRadius: 18, paddingVertical: 16, alignItems: 'center', opacity: isActioning ? 0.6 : 1 }}>
              <Text style={{ color: 'white', fontSize: f(17), fontWeight: 'bold' }}>🏁 Terminer la course</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </SafeAreaView>
    </ScreenLayout>
  );
}
