import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/auth.store';

const STATUS_CONFIG = {
  COMPLETED:  { label: 'Terminée',   color: '#27AE60', bg: '#27AE6018' },
  CANCELLED:  { label: 'Annulée',    color: '#E74C3C', bg: '#E74C3C18' },
  PENDING:    { label: 'En attente', color: '#F5A623', bg: '#F5A62318' },
  NEGOTIATING:{ label: 'Négociation',color: '#F5A623', bg: '#F5A62318' },
  ACCEPTED:   { label: 'Acceptée',   color: '#3B8BD4', bg: '#3B8BD418' },
  STARTED:    { label: 'En cours',   color: '#27AE60', bg: '#27AE6018' },
};

const RideCard = ({ ride, isDriver, onPress, onRepeat }) => {
  const cfg = STATUS_CONFIG[ride.status] || STATUS_CONFIG.PENDING;
  const date = new Date(ride.createdAt).toLocaleDateString('fr-FR', { day:'numeric', month:'short', year:'numeric' });

  return (
    <TouchableOpacity onPress={onPress}
      style={{ backgroundColor:'#2D2D4E', borderRadius:18, padding:16, marginBottom:12 }}>
      <View style={{ flexDirection:'row', justifyContent:'space-between', alignItems:'flex-start', marginBottom:10 }}>
        <View style={{ flex:1, marginRight:12 }}>
          <Text style={{ color:'white', fontWeight:'600', fontSize:14, marginBottom:3 }} numberOfLines={1}>📍 {ride.pickupAddress}</Text>
          <Text style={{ color:'#8A8A9A', fontSize:13 }} numberOfLines={1}>🎯 {ride.dropoffAddress}</Text>
        </View>
        <View style={{ backgroundColor: cfg.bg, paddingHorizontal:10, paddingVertical:4, borderRadius:12 }}>
          <Text style={{ color: cfg.color, fontSize:11, fontWeight:'600' }}>{cfg.label}</Text>
        </View>
      </View>

      <View style={{ flexDirection:'row', justifyContent:'space-between', alignItems:'center' }}>
        <View>
          <Text style={{ color:'#8A8A9A', fontSize:11 }}>{date}</Text>
          {isDriver && ride.passenger && (
            <Text style={{ color:'#8A8A9A', fontSize:11, marginTop:2 }}>👤 {ride.passenger.name}</Text>
          )}
          {!isDriver && ride.driver && (
            <Text style={{ color:'#8A8A9A', fontSize:11, marginTop:2 }}>🚗 {ride.driver.name}</Text>
          )}
        </View>
        <View style={{ alignItems:'flex-end' }}>
          {ride.finalPrice ? (
            <Text style={{ color:'#F5A623', fontSize:18, fontWeight:'bold' }}>{ride.finalPrice.toLocaleString()} <Text style={{ fontSize:12 }}>FCFA</Text></Text>
          ) : (
            <Text style={{ color:'#8A8A9A', fontSize:13 }}>Budget: {ride.passengerBudget.toLocaleString()} FCFA</Text>
          )}
        </View>
      </View>

      {/* Note si donnée */}
      {ride.review && (
        <View style={{ marginTop:10, paddingTop:10, borderTopWidth:1, borderTopColor:'#1A1A2E40', flexDirection:'row', alignItems:'center', gap:6 }}>
          <Text style={{ color:'#F5A623', fontSize:12 }}>{'⭐'.repeat(ride.review.score)}</Text>
          {ride.review.comment && <Text style={{ color:'#8A8A9A', fontSize:11, flex:1 }} numberOfLines={1}>"{ride.review.comment}"</Text>}
        </View>
      )}
      {/* Répéter ce trajet (passager, course terminée) */}
      {!isDriver && ride.status === 'COMPLETED' && onRepeat && (
        <TouchableOpacity
          onPress={(e) => { e.stopPropagation?.(); onRepeat(ride); }}
          style={{ marginTop:10, paddingTop:10, borderTopWidth:1, borderTopColor:'#1A1A2E40', alignItems:'center' }}
        >
          <Text style={{ color:'#E8593C', fontSize:12, fontWeight:'600' }}>🔄 Répéter ce trajet</Text>
        </TouchableOpacity>
      )}
    </TouchableOpacity>
  );
};

export default function HistoryScreen({ navigation }) {
  const { user }           = useAuthStore();
  const isDriver           = user?.role === 'DRIVER';
  const [rides, setRides]  = useState([]);
  const [loading, setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState('all');

  const fetchRides = useCallback(async () => {
    try {
      const endpoint = isDriver ? '/rides/my-driver-rides' : '/rides/my-rides';
      const res = await apiClient.get(endpoint, { params: { status: filter !== 'all' ? filter : undefined } });
      if (res.success) setRides(res.data || []);
    } catch {}
    finally { setLoading(false); setRefreshing(false); }
  }, [filter, isDriver]);

  useEffect(() => { fetchRides(); }, [fetchRides]);

  const FILTERS = [
    { key:'all',       label:'Toutes' },
    { key:'COMPLETED', label:'Terminées' },
    { key:'CANCELLED', label:'Annulées' },
    { key:'PENDING',   label:'En attente' },
  ];

  if (loading) return (
    <SafeAreaView style={{ flex:1, backgroundColor:'#1A1A2E', alignItems:'center', justifyContent:'center' }}>
      <ActivityIndicator size="large" color="#E8593C" />
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={{ flex:1, backgroundColor:'#1A1A2E' }}>
      <View style={{ padding:20, paddingBottom:0 }}>
        <Text style={{ color:'white', fontSize:22, fontWeight:'bold', marginBottom:16 }}>
          {isDriver ? 'Mes courses' : 'Mes trajets'}
        </Text>

        {/* Filtres */}
        <FlatList
          horizontal showsHorizontalScrollIndicator={false}
          data={FILTERS}
          keyExtractor={f => f.key}
          style={{ marginBottom:16 }}
          renderItem={({ item: f }) => (
            <TouchableOpacity onPress={() => setFilter(f.key)}
              style={{ paddingHorizontal:16, paddingVertical:8, borderRadius:20, marginRight:8, borderWidth:1.5,
                borderColor: filter === f.key ? '#E8593C' : '#2D2D4E',
                backgroundColor: filter === f.key ? '#E8593C18' : '#2D2D4E' }}>
              <Text style={{ color: filter === f.key ? '#E8593C' : '#8A8A9A', fontSize:13, fontWeight:'500' }}>{f.label}</Text>
            </TouchableOpacity>
          )}
        />
      </View>

      <FlatList
        data={rides}
        keyExtractor={r => r.id}
        contentContainerStyle={{ padding:20, paddingTop:0 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchRides(); }} tintColor="#E8593C" />}
        renderItem={({ item }) => (
          <RideCard ride={item} isDriver={isDriver}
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
                  pickupText: ride.pickupAddress,
                  dropoffText: ride.dropoffAddress,
                  pickupCoord: { lat: ride.pickupLat, lng: ride.pickupLng },
                  dropoffCoord: { lat: ride.dropoffLat, lng: ride.dropoffLng },
                  budget: String(ride.passengerBudget),
                },
              });
            } : undefined}
          />
        )}
        ListEmptyComponent={
          <View style={{ alignItems:'center', paddingTop:60 }}>
            <Text style={{ fontSize:48, marginBottom:12 }}>🗂️</Text>
            <Text style={{ color:'white', fontWeight:'600', marginBottom:6 }}>Aucune course</Text>
            <Text style={{ color:'#8A8A9A', textAlign:'center', fontSize:13 }}>
              {isDriver ? 'Vos courses apparaîtront ici' : 'Commandez votre première course depuis l\'accueil'}
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}
