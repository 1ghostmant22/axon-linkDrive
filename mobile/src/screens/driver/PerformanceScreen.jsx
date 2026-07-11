import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl, Dimensions } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';

const W = Dimensions.get('window').width;

const StatBadge = ({ label, value, sub, color, emoji }) => (
  <View style={{ flex: 1, backgroundColor: '#2D2D4E', borderRadius: 16, padding: 14, alignItems: 'center' }}>
    <Text style={{ fontSize: f(20), marginBottom: 4 }}>{emoji}</Text>
    <Text style={{ color: color || 'white', fontSize: f(22), fontWeight: 'bold' }}>{value}</Text>
    {sub && <Text style={{ color: '#8A8A9A', fontSize: f(10), marginTop: 2 }}>{sub}</Text>}
    <Text style={{ color: '#8A8A9A', fontSize: f(11), marginTop: 4, textAlign: 'center' }}>{label}</Text>
  </View>
);

const BarChart = ({ data, height = 100 }) => {
  const max = Math.max(...data.map(d => d.amount), 1);
  const barW = (W - 80) / data.length - 6;
  return (
    <View style={{ height: height + 40, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
      {data.map((d, i) => {
        const h = Math.max((d.amount / max) * height, 4);
        return (
          <View key={i} style={{ alignItems: 'center', width: barW }}>
            <Text style={{ color: '#8A8A9A', fontSize: f(9), marginBottom: 3 }}>
              {d.amount > 0 ? `${(d.amount / 1000).toFixed(0)}k` : ''}
            </Text>
            <View style={{ width: barW - 4, height: h, borderRadius: 6, backgroundColor: d.amount > 0 ? '#E8593C' : '#3D3D5E' }} />
            <Text style={{ color: '#8A8A9A', fontSize: f(10), marginTop: 5 }}>{d.day || d.month}</Text>
          </View>
        );
      })}
    </View>
  );
};

const HourChart = ({ data }) => {
  const max = Math.max(...data, 1);
  const peaks = [6, 7, 8, 12, 13, 17, 18, 19, 20];
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 60, gap: 2 }}>
        {data.map((v, h) => (
          <View key={h} style={{
            flex: 1, height: Math.max((v / max) * 60, 2),
            borderRadius: 3,
            backgroundColor: peaks.includes(h) ? '#F5A623' : '#3D3D5E',
          }} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
        {[0, 6, 12, 18, 23].map(h => (
          <Text key={h} style={{ color: '#8A8A9A', fontSize: f(10) }}>{h}h</Text>
        ))}
      </View>
      <Text style={{ color: '#8A8A9A', fontSize: f(11), marginTop: 8 }}>
        🟡 Heures de pointe habituelles
      </Text>
    </View>
  );
};

export default function PerformanceScreen({ navigation }) {
  const [data, setData]         = useState(null);
  const [loading, setLoading]   = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab]           = useState('week'); // week | month
  const [error, setError]       = useState(null);

  const fetchStats = useCallback(async () => {
    setError(null);
    try {
      const res = await apiClient.get('/driver-stats');
      if (res.success) setData(res.data);
      else setError('Données indisponibles.');
    } catch { setError('Impossible de charger vos statistiques.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { fetchStats(); }, []);

  if (loading) return (
    <ScreenLayout navigation={navigation} title="Performance" bgColor="#1A1A2E">
      <ActivityIndicator color="#E8593C" size="large" />
    </ScreenLayout>
  );

  if (error && !data) return (
    <ScreenLayout navigation={navigation} title="Performance" bgColor="#1A1A2E">
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 }}>
        <Text style={{ fontSize: 40, marginBottom: 16 }}>📡</Text>
        <Text style={{ color: 'white', fontSize: f(16), fontWeight: '700', marginBottom: 8, textAlign: 'center' }}>Connexion impossible</Text>
        <Text style={{ color: '#8A8A9A', fontSize: f(14), textAlign: 'center', marginBottom: 24 }}>{error}</Text>
        <TouchableOpacity
          onPress={() => { setLoading(true); fetchStats(); }}
          style={{ backgroundColor: '#E8593C', borderRadius: 16, paddingVertical: 14, paddingHorizontal: 32 }}
        >
          <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(15) }}>🔄 Réessayer</Text>
        </TouchableOpacity>
      </View>
    </ScreenLayout>
  );

  const s = data?.summary;

  return (
    <ScreenLayout navigation={navigation} title="Performance" bgColor="#1A1A2E">
      <ScrollView
        style={{ flex: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchStats(); }} tintColor="#E8593C" />}
      >
        <View style={{ padding: 20, paddingBottom: 100 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 12 }}>
            <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>← Retour</Text>
          </TouchableOpacity>

          <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 2 }}>Mes performances</Text>
          <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 22 }}>Statistiques détaillées de votre activité</Text>

          {/* KPIs principaux */}
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
            <StatBadge emoji="✅" label="Taux complétion" value={`${s?.completionRate}%`}
              color={s?.completionRate >= 80 ? '#22C55E' : '#F5A623'} />
            <StatBadge emoji="🤝" label="Taux acceptation" value={`${s?.acceptanceRate}%`}
              color={s?.acceptanceRate >= 70 ? '#22C55E' : '#F5A623'} />
            <StatBadge emoji="⭐" label="Note moyenne" value={s?.avgRating || '—'}
              color={s?.avgRating >= 4 ? '#F5A623' : '#E74C3C'} sub={`${s?.reviewCount} avis`} />
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 22 }}>
            <StatBadge emoji="🚗" label="Cette semaine" value={s?.ridesThisWeek} color="#3B8BD4" />
            <StatBadge emoji="📅" label="Ce mois" value={s?.ridesThisMonth} color="#E8593C"
              sub={s?.monthGrowth > 0 ? `+${s?.monthGrowth}%` : s?.monthGrowth < 0 ? `${s?.monthGrowth}%` : '='} />
            <StatBadge emoji="🏆" label="Total courses" value={s?.totalRides} color="#8B5CF6" />
          </View>

          {/* Graphes */}
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
            {['week', 'month'].map(t => (
              <TouchableOpacity key={t} onPress={() => setTab(t)}
                style={{ flex: 1, paddingVertical: 10, borderRadius: 12, alignItems: 'center',
                  backgroundColor: tab === t ? '#E8593C' : '#2D2D4E' }}>
                <Text style={{ color: tab === t ? 'white' : '#8A8A9A', fontWeight: '600', fontSize: f(13) }}>
                  {t === 'week' ? '7 jours' : '6 mois'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 18, padding: 18, marginBottom: 16 }}>
            <Text style={{ color: 'white', fontWeight: '600', marginBottom: 14 }}>
              {tab === 'week' ? 'Revenus des 7 derniers jours' : 'Revenus des 6 derniers mois'}
            </Text>
            {tab === 'week' && data?.daily && <BarChart data={data.daily} />}
            {tab === 'month' && data?.monthly && <BarChart data={data.monthly} />}
          </View>

          {/* Heures de pointe */}
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 18, padding: 18, marginBottom: 16 }}>
            <Text style={{ color: 'white', fontWeight: '600', marginBottom: 4 }}>Heures d'activité (30 jours)</Text>
            <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 14 }}>
              Heure de pointe : {s?.peakHour}
            </Text>
            {data?.hourDistribution && <HourChart data={data.hourDistribution} />}
          </View>

          {/* Avis récents */}
          {data?.recentReviews?.length > 0 && (
            <View style={{ backgroundColor: '#2D2D4E', borderRadius: 18, padding: 18, marginBottom: 24 }}>
              <Text style={{ color: 'white', fontWeight: '600', marginBottom: 14 }}>Derniers avis</Text>
              {data.recentReviews.map((r, i) => (
                <View key={i} style={{ borderBottomWidth: i < data.recentReviews.length - 1 ? 1 : 0, borderBottomColor: '#3D3D5E', paddingVertical: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                    <Text style={{ color: 'white', fontWeight: '600', fontSize: f(13) }}>{r.passenger?.name}</Text>
                    <Text style={{ color: '#F5A623' }}>{'⭐'.repeat(r.score)}</Text>
                  </View>
                  {r.comment && <Text style={{ color: '#8A8A9A', fontSize: f(13) }}>{r.comment}</Text>}
                  {r.tags?.length > 0 && (
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                      {r.tags.map((tag, j) => (
                        <View key={j} style={{ backgroundColor: '#3D3D5E', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
                          <Text style={{ color: '#8A8A9A', fontSize: f(11) }}>{tag}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </ScreenLayout>
  );
}
