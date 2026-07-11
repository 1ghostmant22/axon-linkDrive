import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Share, ActivityIndicator, ScrollView } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';
import { notify } from '../../utils/webAlert';

export default function ReferralScreen({ navigation }) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [code, setCode]       = useState('');
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    apiClient.get('/referral/me')
      .then(res => { if (res.success) setData(res.data); })
      .finally(() => setLoading(false));
  }, []);

  const handleShare = async () => {
    if (!data) return;
    try { await Share.share({ message: data.shareMessage }); } catch {}
  };

  const handleApply = async () => {
    if (!code.trim()) return notify('Entrez un code', '');
    setApplying(true);
    try {
      const res = await apiClient.post('/referral/apply', { code: code.trim() });
      notify('Succès ✅', res.message, 'success');
      setCode('');
    } catch (err) {
      notify('Erreur', err.message || 'Code invalide');
    } finally { setApplying(false); }
  };

  if (loading) return (
    <ScreenLayout navigation={navigation} title="Parrainage" bgColor="#1A1A2E">
      <ActivityIndicator color="#E8593C" size="large" />
    </ScreenLayout>
  );

  return (
    <ScreenLayout navigation={navigation} title="Parrainage" bgColor="#1A1A2E">
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 8 }}>
          <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>← Retour</Text>
        </TouchableOpacity>
        <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 4 }}>Parrainage</Text>
        <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 24 }}>Invitez vos amis et gagnez des bonus</Text>

        {/* Mon code */}
        <View style={{
          backgroundColor: '#2D2D4E', borderRadius: 20, padding: 24, alignItems: 'center',
          marginBottom: 20, borderWidth: 1, borderColor: '#E8593C30',
        }}>
          <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 8 }}>Mon code de parrainage</Text>
          <Text style={{ color: '#E8593C', fontSize: f(32), fontWeight: 'bold', letterSpacing: 4 }}>
            {data?.code || '...'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 16, marginTop: 16 }}>
            <View style={{ alignItems: 'center' }}>
              <Text style={{ color: 'white', fontSize: f(20), fontWeight: 'bold' }}>{data?.referralCount || 0}</Text>
              <Text style={{ color: '#8A8A9A', fontSize: f(11) }}>Filleuls</Text>
            </View>
            <View style={{ width: 1, backgroundColor: '#3D3D5E' }} />
            <View style={{ alignItems: 'center' }}>
              <Text style={{ color: '#22C55E', fontSize: f(20), fontWeight: 'bold' }}>{data?.totalBonus?.toLocaleString() || 0}</Text>
              <Text style={{ color: '#8A8A9A', fontSize: f(11) }}>FCFA gagnés</Text>
            </View>
          </View>
        </View>

        {/* Partager */}
        <TouchableOpacity
          onPress={handleShare}
          style={{ backgroundColor: '#E8593C', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginBottom: 20 }}
        >
          <Text style={{ color: 'white', fontSize: f(16), fontWeight: 'bold' }}>📤 Partager mon code</Text>
        </TouchableOpacity>

        {/* Comment ça marche */}
        <View style={{ backgroundColor: '#2D2D4E', borderRadius: 18, padding: 18, marginBottom: 20 }}>
          <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15), marginBottom: 12 }}>Comment ça marche ?</Text>
          {[
            { step: '1', text: 'Partagez votre code avec un ami', emoji: '📱' },
            { step: '2', text: 'Votre ami s\'inscrit avec votre code', emoji: '✅' },
            { step: '3', text: `Vous recevez ${data?.bonusPerReferral || 500} FCFA sur votre wallet`, emoji: '💰' },
          ].map(s => (
            <View key={s.step} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 10 }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: '#E8593C15', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontSize: f(16) }}>{s.emoji}</Text>
              </View>
              <Text style={{ color: '#8A8A9A', fontSize: f(13), flex: 1 }}>{s.text}</Text>
            </View>
          ))}
        </View>

        {/* Appliquer un code */}
        <View style={{ backgroundColor: '#2D2D4E', borderRadius: 18, padding: 18 }}>
          <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15), marginBottom: 12 }}>J'ai un code de parrainage</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <TextInput
              style={{
                flex: 1, backgroundColor: '#1A1A2E', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12,
                color: 'white', fontSize: f(16), fontWeight: 'bold', textAlign: 'center', letterSpacing: 2,
                borderWidth: 1, borderColor: '#2D2D4E', textTransform: 'uppercase',
              }}
              placeholder="CODE"
              placeholderTextColor="#8A8A9A"
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              maxLength={8}
            />
            <TouchableOpacity
              onPress={handleApply}
              disabled={applying}
              style={{ backgroundColor: '#22C55E', borderRadius: 12, paddingHorizontal: 20, justifyContent: 'center', opacity: applying ? 0.6 : 1 }}
            >
              <Text style={{ color: 'white', fontWeight: 'bold' }}>{applying ? '...' : 'Appliquer'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </ScreenLayout>
  );
}
