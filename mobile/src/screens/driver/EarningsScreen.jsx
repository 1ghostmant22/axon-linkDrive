import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, RefreshControl, ActivityIndicator, Dimensions } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import { TouchableOpacity } from 'react-native';
import apiClient from '../../api/client';

const SCREEN_WIDTH = Dimensions.get('window').width;
const CHART_HEIGHT = 120;

const StatCard = ({ label, amount, rides, color, emoji }) => (
  <View style={{ flex: 1, backgroundColor: '#2D2D4E', borderRadius: 16, padding: 14, alignItems: 'center' }}>
    <Text style={{ fontSize: f(22), marginBottom: 6 }}>{emoji}</Text>
    <Text style={{ color, fontSize: f(20), fontWeight: 'bold' }}>{amount.toLocaleString()}</Text>
    <Text style={{ color: '#8A8A9A', fontSize: f(10) }}>FCFA</Text>
    <Text style={{ color: '#8A8A9A', fontSize: f(11), marginTop: 4 }}>{label}</Text>
    <Text style={{ color: '#8A8A9A', fontSize: f(10) }}>{rides} course{rides !== 1 ? 's' : ''}</Text>
  </View>
);

const MiniBarChart = ({ data }) => {
  const max = Math.max(...data.map(d => d.amount), 1);
  const barWidth = (SCREEN_WIDTH - 80) / data.length - 6;

  return (
    <View style={{ height: CHART_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingHorizontal: 4 }}>
      {data.map((d, i) => {
        const height = Math.max((d.amount / max) * (CHART_HEIGHT - 30), 4);
        return (
          <View key={i} style={{ alignItems: 'center', width: barWidth }}>
            <Text style={{ color: '#8A8A9A', fontSize: f(9), marginBottom: 4 }}>
              {d.amount > 0 ? `${(d.amount / 1000).toFixed(0)}k` : ''}
            </Text>
            <View style={{
              width: barWidth - 4, height, borderRadius: 6,
              backgroundColor: d.amount > 0 ? '#E8593C' : '#2D2D4E',
            }} />
            <Text style={{ color: '#8A8A9A', fontSize: f(10), marginTop: 6 }}>{d.day}</Text>
          </View>
        );
      })}
    </View>
  );
};

export default function EarningsScreen({ navigation }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchEarnings = useCallback(async () => {
    setError(null);
    try {
      const res = await apiClient.get('/wallet/earnings');
      if (res.success) setData(res.data);
      else setError('Données indisponibles.');
    } catch { setError('Impossible de charger vos gains.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { fetchEarnings(); }, []);

  if (loading) return (
    <ScreenLayout navigation={navigation} title="Mes Gains" bgColor="#1A1A2E">
      <ActivityIndicator color="#E8593C" size="large" />
    </ScreenLayout>
  );

  if (error && !data) return (
    <ScreenLayout navigation={navigation} title="Mes Gains" bgColor="#1A1A2E">
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <Text style={{ fontSize: 40, marginBottom: 16 }}>📡</Text>
        <Text style={{ color: 'white', fontSize: f(16), fontWeight: '700', marginBottom: 8, textAlign: 'center' }}>Connexion impossible</Text>
        <Text style={{ color: '#8A8A9A', fontSize: f(14), textAlign: 'center', marginBottom: 24 }}>{error}</Text>
        <TouchableOpacity
          onPress={() => { setLoading(true); fetchEarnings(); }}
          style={{ backgroundColor: '#E8593C', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 32 }}
        >
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(15) }}>🔄 Réessayer</Text>
        </TouchableOpacity>
      </View>
    </ScreenLayout>
  );

  return (
    <ScreenLayout navigation={navigation} title="Mes Gains" bgColor="#1A1A2E">
      <ScrollView
        style={{ flex: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchEarnings(); }} tintColor="#E8593C" />}
      >
        <View style={{ padding: 20, paddingBottom: 100 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 8 }}>
            <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>← Retour</Text>
          </TouchableOpacity>
          <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 4 }}>Mes gains</Text>
          <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 20 }}>Résumé de vos revenus</Text>

          {/* Solde actuel */}
          <View style={{
            backgroundColor: '#2D2D4E', borderRadius: 20, padding: 24, marginBottom: 20,
            borderWidth: 1, borderColor: '#E8593C30', alignItems: 'center',
          }}>
            <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 6 }}>Solde disponible</Text>
            <Text style={{ color: 'white', fontSize: f(38), fontWeight: 'bold' }}>
              {data?.balance?.toLocaleString() || '0'}
            </Text>
            <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>FCFA</Text>
            <View style={{ flexDirection: 'row', gap: 20, marginTop: 14 }}>
              <View style={{ alignItems: 'center' }}>
                <Text style={{ color: '#22C55E', fontSize: f(15), fontWeight: '600' }}>{data?.totalEarned?.toLocaleString()}</Text>
                <Text style={{ color: '#8A8A9A', fontSize: f(10) }}>Total gagné</Text>
              </View>
              <View style={{ width: 1, backgroundColor: '#3D3D5E' }} />
              <View style={{ alignItems: 'center' }}>
                <Text style={{ color: '#3B8BD4', fontSize: f(15), fontWeight: '600' }}>{data?.totalRides}</Text>
                <Text style={{ color: '#8A8A9A', fontSize: f(10) }}>Total courses</Text>
              </View>
            </View>
          </View>

          {/* Stats période */}
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
            <StatCard label="Aujourd'hui" amount={data?.today?.amount || 0} rides={data?.today?.rides || 0} color="#22C55E" emoji="📅" />
            <StatCard label="Cette semaine" amount={data?.week?.amount || 0} rides={data?.week?.rides || 0} color="#3B8BD4" emoji="📊" />
            <StatCard label="Ce mois" amount={data?.month?.amount || 0} rides={data?.month?.rides || 0} color="#E8593C" emoji="🏆" />
          </View>

          {/* Graphe 7 derniers jours */}
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 18, padding: 18, marginBottom: 20 }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15), marginBottom: 16 }}>7 derniers jours</Text>
            {data?.daily && <MiniBarChart data={data.daily} />}
          </View>

          {/* Actions */}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TouchableOpacity
              onPress={() => navigation.navigate('Wallet')}
              style={{ flex: 1, backgroundColor: '#E8593C', borderRadius: 16, paddingVertical: 16, alignItems: 'center' }}
            >
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(15) }}>💸 Retirer</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('History')}
              style={{ flex: 1, backgroundColor: '#2D2D4E', borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: '#3D3D5E' }}
            >
              <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15) }}>🗂️ Historique</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </ScreenLayout>
  );
}
