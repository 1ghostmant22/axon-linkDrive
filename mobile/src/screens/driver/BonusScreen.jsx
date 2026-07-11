import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ScrollView, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';

const CampaignCard = ({ campaign }) => {
  const progress  = campaign.myProgress || 0;
  const target    = campaign.targetTrips;
  const pct       = Math.min((progress / target) * 100, 100);
  const now       = new Date();
  const end       = new Date(campaign.endDate);
  const daysLeft  = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
  const completed = campaign.completed;
  const paid      = campaign.paid;

  return (
    <View style={{
      backgroundColor: '#2D2D4E', borderRadius: 20, padding: 18, marginBottom: 14,
      borderWidth: completed ? 1.5 : 0, borderColor: completed ? '#22C55E' : 'transparent',
    }}>
      {completed && !paid && (
        <View style={{ backgroundColor: '#22C55E20', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start', marginBottom: 10 }}>
          <Text style={{ color: '#22C55E', fontSize: f(12), fontWeight: '700' }}>🎉 BONUS DÉBLOQUÉ — En attente de paiement</Text>
        </View>
      )}
      {paid && (
        <View style={{ backgroundColor: '#3B8BD420', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start', marginBottom: 10 }}>
          <Text style={{ color: '#3B8BD4', fontSize: f(12), fontWeight: '700' }}>✅ PAYÉ</Text>
        </View>
      )}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
        <Text style={{ color: 'white', fontWeight: '700', fontSize: f(16), flex: 1 }}>{campaign.title}</Text>
        <View style={{ backgroundColor: '#E8593C20', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 }}>
          <Text style={{ color: '#E8593C', fontWeight: 'bold', fontSize: f(14) }}>
            {campaign.bonusAmount.toLocaleString()} F
          </Text>
        </View>
      </View>

      {campaign.description ? (
        <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 14 }}>{campaign.description}</Text>
      ) : null}

      {/* Barre de progression */}
      <View style={{ marginBottom: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
          <Text style={{ color: '#8A8A9A', fontSize: f(12) }}>{progress} / {target} courses</Text>
          <Text style={{ color: completed ? '#22C55E' : '#E8593C', fontSize: f(12), fontWeight: '600' }}>{Math.round(pct)}%</Text>
        </View>
        <View style={{ backgroundColor: '#3D3D5E', borderRadius: 8, height: 10 }}>
          <View style={{
            height: 10, borderRadius: 8,
            width: `${pct}%`,
            backgroundColor: completed ? '#22C55E' : '#E8593C',
          }} />
        </View>
      </View>

      <Text style={{ color: daysLeft <= 3 ? '#E74C3C' : '#8A8A9A', fontSize: f(11), marginTop: 4 }}>
        ⏳ {daysLeft > 0 ? `${daysLeft} jour${daysLeft > 1 ? 's' : ''} restant${daysLeft > 1 ? 's' : ''}` : 'Terminé'}
      </Text>
    </View>
  );
};

export default function BonusScreen({ navigation }) {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]         = useState(false);

  const fetchCampaigns = useCallback(async () => {
    setError(false);
    try {
      const res = await apiClient.get('/bonus/campaigns');
      if (res.success) setCampaigns(res.data);
      else setError(true);
    } catch { setError(true); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { fetchCampaigns(); }, []);

  const active    = campaigns.filter(c => !c.completed && !c.paid);
  const unlocked  = campaigns.filter(c => c.completed && !c.paid);
  const completed = campaigns.filter(c => c.paid);

  return (
    <ScreenLayout navigation={navigation} title="Bonus" bgColor="#1A1A2E">
      <ScrollView
        style={{ flex: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchCampaigns(); }} tintColor="#E8593C" />}
      >
        <View style={{ padding: 20, paddingBottom: 100 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 12 }}>
            <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>← Retour</Text>
          </TouchableOpacity>

          <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 2 }}>Bonus & Défis</Text>
          <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 24 }}>Atteignez vos objectifs et gagnez des primes</Text>

          {loading ? (
            <ActivityIndicator color="#E8593C" size="large" style={{ marginTop: 40 }} />
          ) : error ? (
            <View style={{ alignItems: 'center', marginTop: 60 }}>
              <Text style={{ fontSize: f(40), marginBottom: 16 }}>📡</Text>
              <Text style={{ color: 'white', fontSize: f(16), fontWeight: '700', marginBottom: 8 }}>Connexion impossible</Text>
              <Text style={{ color: '#8A8A9A', textAlign: 'center', marginBottom: 20 }}>Impossible de charger vos bonus.</Text>
              <TouchableOpacity
                onPress={fetchCampaigns}
                style={{ backgroundColor: '#E8593C', borderRadius: 14, paddingVertical: 12, paddingHorizontal: 28 }}
              >
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(14) }}>🔄 Réessayer</Text>
              </TouchableOpacity>
            </View>
          ) : campaigns.length === 0 ? (
            <View style={{ alignItems: 'center', marginTop: 60 }}>
              <Text style={{ fontSize: f(48), marginBottom: 16 }}>🎯</Text>
              <Text style={{ color: 'white', fontSize: f(18), fontWeight: '600', marginBottom: 8 }}>Aucune campagne en cours</Text>
              <Text style={{ color: '#8A8A9A', textAlign: 'center' }}>Des défis seront bientôt disponibles. Revenez plus tard !</Text>
            </View>
          ) : (
            <>
              {unlocked.length > 0 && (
                <>
                  <Text style={{ color: '#22C55E', fontWeight: '700', fontSize: f(13), marginBottom: 10, letterSpacing: 1 }}>
                    🎉 BONUS DÉBLOQUÉS ({unlocked.length})
                  </Text>
                  {unlocked.map(c => <CampaignCard key={c.id} campaign={c} />)}
                </>
              )}
              {active.length > 0 && (
                <>
                  <Text style={{ color: '#8A8A9A', fontWeight: '700', fontSize: f(13), marginBottom: 10, letterSpacing: 1 }}>
                    🎯 EN COURS ({active.length})
                  </Text>
                  {active.map(c => <CampaignCard key={c.id} campaign={c} />)}
                </>
              )}
              {completed.length > 0 && (
                <>
                  <Text style={{ color: '#8A8A9A', fontWeight: '700', fontSize: f(13), marginBottom: 10, letterSpacing: 1, marginTop: 8 }}>
                    ✅ COMPLÉTÉS ({completed.length})
                  </Text>
                  {completed.map(c => <CampaignCard key={c.id} campaign={c} />)}
                </>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </ScreenLayout>
  );
}
