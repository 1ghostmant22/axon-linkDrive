import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, RefreshControl, ActivityIndicator } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/auth.store';

const TX_STYLES = {
  CREDIT:             { color: '#22C55E', prefix: '+', emoji: '💰' },
  WITHDRAWAL:         { color: '#E74C3C', prefix: '',  emoji: '💸' },
  WITHDRAWAL_PENDING: { color: '#F59E0B', prefix: '',  emoji: '⏳' },
  WITHDRAWAL_FAILED:  { color: '#8A8A9A', prefix: '',  emoji: '❌' },
};

export default function WalletScreen({ navigation }) {
  const { user } = useAuthStore();
  const [wallet, setWallet]       = useState(null);
  const [loading, setLoading]     = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [amount, setAmount]       = useState('');
  const [phone, setPhone]         = useState(user?.phone || '');
  const [withdrawing, setWithdrawing] = useState(false);

  const fetchWallet = useCallback(async () => {
    try {
      const res = await apiClient.get('/wallet');
      if (res.success) setWallet(res.data);
      else Alert.alert('Erreur', 'Impossible de charger le wallet');
    } catch (err) {
      if (err.message) Alert.alert('Erreur', err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchWallet(); }, []);

  const handleWithdraw = async () => {
    const amt = parseInt(amount);
    if (!amt || amt < 1000) return Alert.alert('Erreur', 'Minimum 1 000 FCFA');
    if (!wallet || amt > wallet.balance) return Alert.alert('Erreur', 'Solde insuffisant');
    if (!phone || phone.length < 8) return Alert.alert('Erreur', 'Numéro invalide');

    Alert.alert(
      'Confirmer le retrait',
      `Retirer ${amt.toLocaleString()} FCFA vers ${phone} ?`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Confirmer', onPress: async () => {
          setWithdrawing(true);
          try {
            const res = await apiClient.post('/wallet/withdraw', { amount: amt, phone });
            Alert.alert('Succès ✅', res.message || 'Retrait initié');
            setShowWithdraw(false);
            setAmount('');
            fetchWallet();
          } catch (err) {
            Alert.alert('Erreur', err.message || 'Échec du retrait');
          } finally { setWithdrawing(false); }
        }},
      ]
    );
  };

  if (loading) {
    return (
      <ScreenLayout navigation={navigation} title="Portefeuille" bgColor="#1A1A2E">
        <ActivityIndicator color="#E8593C" size="large" />
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout navigation={navigation} title="Portefeuille" bgColor="#1A1A2E">
      <ScrollView
        style={{ flex: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchWallet(); }} tintColor="#E8593C" />}
      >
        {/* Header */}
        <View style={{ padding: 20, paddingBottom: 0 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 8 }}>
            <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>← Retour</Text>
          </TouchableOpacity>
          <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold' }}>Mon Wallet</Text>
        </View>

        {/* Balance card */}
        <View style={{ margin: 20, backgroundColor: '#2D2D4E', borderRadius: 24, padding: 24, borderWidth: 1, borderColor: '#E8593C30' }}>
          <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 8 }}>Solde disponible</Text>
          <Text style={{ color: 'white', fontSize: f(36), fontWeight: 'bold' }}>
            {wallet?.balance?.toLocaleString() || '0'} <Text style={{ fontSize: f(16), color: '#8A8A9A' }}>FCFA</Text>
          </Text>
          <View style={{ flexDirection: 'row', marginTop: 14, gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#8A8A9A', fontSize: f(11) }}>Total gagné</Text>
              <Text style={{ color: '#22C55E', fontSize: f(16), fontWeight: '600' }}>{wallet?.totalEarned?.toLocaleString() || '0'} F</Text>
            </View>
          </View>
        </View>

        {/* Withdraw button */}
        <View style={{ paddingHorizontal: 20, marginBottom: 20 }}>
          {!showWithdraw ? (
            <TouchableOpacity
              onPress={() => setShowWithdraw(true)}
              style={{ backgroundColor: '#E8593C', borderRadius: 16, paddingVertical: 16, alignItems: 'center' }}
            >
              <Text style={{ color: 'white', fontSize: f(16), fontWeight: 'bold' }}>💸 Retirer sur Mobile Money</Text>
            </TouchableOpacity>
          ) : (
            <View style={{ backgroundColor: '#2D2D4E', borderRadius: 20, padding: 20 }}>
              <Text style={{ color: 'white', fontSize: f(16), fontWeight: 'bold', marginBottom: 16 }}>Retrait Mobile Money</Text>

              <View style={{ marginBottom: 14 }}>
                <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 6 }}>Montant (FCFA)</Text>
                <TextInput
                  style={{ backgroundColor: '#1A1A2E', borderRadius: 12, padding: 14, color: '#E8593C', fontSize: f(20), fontWeight: 'bold', borderWidth: 1, borderColor: '#2D2D4E' }}
                  placeholder="Ex: 5000"
                  placeholderTextColor="#8A8A9A"
                  keyboardType="numeric"
                  value={amount}
                  onChangeText={setAmount}
                />
                <Text style={{ color: '#8A8A9A', fontSize: f(11), marginTop: 4 }}>Minimum : 1 000 FCFA</Text>
              </View>

              <View style={{ marginBottom: 20 }}>
                <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 6 }}>Numéro Mobile Money</Text>
                <TextInput
                  style={{ backgroundColor: '#1A1A2E', borderRadius: 12, padding: 14, color: 'white', fontSize: f(15), borderWidth: 1, borderColor: '#2D2D4E' }}
                  placeholder="+227 XX XX XX XX"
                  placeholderTextColor="#8A8A9A"
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={setPhone}
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                  onPress={() => { setShowWithdraw(false); setAmount(''); }}
                  style={{ flex: 1, backgroundColor: '#1A1A2E', borderRadius: 14, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: '#2D2D4E' }}
                >
                  <Text style={{ color: '#8A8A9A', fontWeight: '600' }}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleWithdraw}
                  disabled={withdrawing}
                  style={{ flex: 2, backgroundColor: '#E8593C', borderRadius: 14, paddingVertical: 14, alignItems: 'center', opacity: withdrawing ? 0.6 : 1 }}
                >
                  <Text style={{ color: 'white', fontWeight: 'bold' }}>
                    {withdrawing ? 'Traitement...' : 'Confirmer le retrait'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>

        {/* Transactions */}
        <View style={{ paddingHorizontal: 20, paddingBottom: 40 }}>
          <Text style={{ color: 'white', fontSize: f(16), fontWeight: 'bold', marginBottom: 14 }}>Historique</Text>
          {(!wallet?.transactions || wallet.transactions.length === 0) ? (
            <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 24, alignItems: 'center' }}>
              <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>Aucune transaction</Text>
            </View>
          ) : (
            wallet.transactions.map(tx => {
              const style = TX_STYLES[tx.type] || TX_STYLES.CREDIT;
              return (
                <View key={tx.id} style={{ backgroundColor: '#2D2D4E', borderRadius: 14, padding: 14, marginBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Text style={{ fontSize: f(22) }}>{style.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: 'white', fontSize: f(13), fontWeight: '500' }} numberOfLines={1}>{tx.label}</Text>
                    <Text style={{ color: '#8A8A9A', fontSize: f(11), marginTop: 2 }}>
                      {new Date(tx.createdAt).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>
                  <Text style={{ color: style.color, fontSize: f(15), fontWeight: 'bold' }}>
                    {style.prefix}{Math.abs(tx.amount).toLocaleString()} F
                  </Text>
                </View>
              );
            })
          )}
        </View>
      </ScrollView>
    </ScreenLayout>
  );
}
