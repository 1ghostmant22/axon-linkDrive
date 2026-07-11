import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';
import { notify } from '../../utils/webAlert';

const QUICK_AMOUNTS = [500, 1000, 2000, 5000];

export default function WalletScreen({ navigation }) {
  const [balance, setBalance]         = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [amount, setAmount]           = useState('');
  const [phone, setPhone]             = useState('');
  const [loading, setLoading]         = useState(true);
  const [topping, setTopping]         = useState(false);

  const fetchBalance = async () => {
    try {
      const res = await apiClient.get('/wallet/balance');
      if (res.success) {
        setBalance(res.data.balance);
        setTransactions(res.data.transactions || []);
      }
    } catch {}
    finally { setLoading(false); }
  };

  useEffect(() => { fetchBalance(); }, []);

  const topUp = async () => {
    const amt = parseInt(amount, 10);
    if (!amt || amt < 100) return notify('Montant invalide', 'Minimum 100 FCFA');
    setTopping(true);
    try {
      const res = await apiClient.post('/wallet/topup', { amount: amt, phone: phone || undefined });
      if (res.success) {
        setAmount('');
        notify('Rechargé !', `${amt.toLocaleString()} FCFA ajoutés à votre portefeuille`, 'success');
        fetchBalance();
      } else {
        notify('Erreur', res.message || 'Échec du rechargement');
      }
    } catch (e) {
      notify('Erreur', 'Impossible de recharger pour le moment');
    } finally { setTopping(false); }
  };

  const TX_COLORS = {
    TOPUP:         { color: '#22C55E', prefix: '+', label: 'Recharge' },
    TOPUP_PENDING: { color: '#F59E0B', prefix: '+', label: 'Recharge en cours' },
    CREDIT:        { color: '#22C55E', prefix: '+', label: 'Crédit' },
    DEBIT:         { color: '#E74C3C', prefix: '-', label: 'Débit' },
  };

  return (
    <ScreenLayout navigation={navigation} title="Mon Portefeuille" bgColor="#1A1A2E">
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, gap: 12 }}>
          <TouchableOpacity onPress={() => navigation.goBack()}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#2D2D4E', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontSize: f(18) }}>‹</Text>
          </TouchableOpacity>
          <Text style={{ color: 'white', fontSize: f(20), fontWeight: 'bold' }}>Mon portefeuille</Text>
        </View>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 100 }} keyboardShouldPersistTaps="handled">
          {/* Balance card */}
          <View style={{ backgroundColor: '#E8593C', borderRadius: 24, padding: 28, alignItems: 'center', marginBottom: 28, shadowColor: '#E8593C', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 16, elevation: 8 }}>
            <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: f(13), marginBottom: 8, fontWeight: '500', letterSpacing: 0.5 }}>SOLDE DISPONIBLE</Text>
            {loading ? (
              <ActivityIndicator color="white" size="large" />
            ) : (
              <Text style={{ color: 'white', fontSize: f(40), fontWeight: 'bold', letterSpacing: -1 }}>
                {balance !== null ? balance.toLocaleString() : '—'}
                <Text style={{ fontSize: f(18), fontWeight: '400' }}> FCFA</Text>
              </Text>
            )}
          </View>

          {/* Top-up section */}
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 20, padding: 20, marginBottom: 16 }}>
            <Text style={{ color: 'white', fontSize: f(16), fontWeight: '600', marginBottom: 16 }}>Recharger le solde</Text>

            {/* Quick amounts */}
            <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 10 }}>Montants rapides</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
              {QUICK_AMOUNTS.map(q => (
                <TouchableOpacity key={q} onPress={() => setAmount(String(q))}
                  style={{ flex: 1, minWidth: 70, paddingVertical: 10, borderRadius: 14, alignItems: 'center',
                    backgroundColor: amount === String(q) ? '#E8593C' : '#1A1A2E',
                    borderWidth: 1.5, borderColor: amount === String(q) ? '#E8593C' : '#3D3D5E' }}>
                  <Text style={{ color: amount === String(q) ? 'white' : '#8A8A9A', fontWeight: '600', fontSize: f(13) }}>{q.toLocaleString()}</Text>
                  <Text style={{ color: amount === String(q) ? 'rgba(255,255,255,0.7)' : '#5A5A7A', fontSize: f(10) }}>FCFA</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Custom amount */}
            <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 8 }}>Ou saisir un montant</Text>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              placeholder="Ex: 3000"
              placeholderTextColor="#5A5A7A"
              style={{ backgroundColor: '#1A1A2E', color: 'white', borderRadius: 14, padding: 14, fontSize: f(16), borderWidth: 1.5, borderColor: '#3D3D5E', marginBottom: 16 }}
            />

            {/* Phone */}
            <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 8 }}>Numéro Mobile Money (optionnel)</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="+227 XX XX XX XX"
              placeholderTextColor="#5A5A7A"
              style={{ backgroundColor: '#1A1A2E', color: 'white', borderRadius: 14, padding: 14, fontSize: f(15), borderWidth: 1.5, borderColor: '#3D3D5E', marginBottom: 20 }}
            />

            <TouchableOpacity onPress={topUp} disabled={topping || !amount}
              style={{ backgroundColor: amount ? '#E8593C' : '#3D3D5E', borderRadius: 16, padding: 16, alignItems: 'center' }}>
              {topping ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(15) }}>
                  Recharger {amount ? `${parseInt(amount || 0).toLocaleString()} FCFA` : ''}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Transactions */}
          {transactions.length > 0 && (
            <View style={{ backgroundColor: '#2D2D4E', borderRadius: 20, overflow: 'hidden', marginBottom: 16 }}>
              <View style={{ padding: 16, paddingBottom: 8 }}>
                <Text style={{ color: 'white', fontSize: f(15), fontWeight: '600' }}>Historique</Text>
              </View>
              {transactions.map((tx, i) => {
                const style = TX_COLORS[tx.type] || { color: '#8A8A9A', prefix: '', label: tx.type };
                const date = new Date(tx.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
                return (
                  <View key={tx.id} style={{ paddingHorizontal: 16, paddingVertical: 12,
                    borderTopWidth: i === 0 ? 0 : 1, borderTopColor: '#1A1A2E30',
                    flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ width: 38, height: 38, borderRadius: 19,
                      backgroundColor: style.color + '18', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: f(18) }}>{tx.type.startsWith('TOPUP') ? '💳' : tx.type === 'CREDIT' ? '💰' : '💸'}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: 'white', fontSize: f(13), fontWeight: '500' }} numberOfLines={1}>{tx.label}</Text>
                      <Text style={{ color: '#8A8A9A', fontSize: f(11), marginTop: 2 }}>{date}</Text>
                    </View>
                    <Text style={{ color: style.color, fontSize: f(15), fontWeight: 'bold' }}>
                      {style.prefix}{Math.abs(tx.amount).toLocaleString()} F
                    </Text>
                  </View>
                );
              })}
            </View>
          )}

          {/* Info */}
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
            <Text style={{ fontSize: f(18) }}>ℹ️</Text>
            <Text style={{ color: '#8A8A9A', fontSize: f(12), flex: 1, lineHeight: f(18) }}>
              Le solde peut être utilisé pour payer vos courses directement. Les recharges via Mobile Money (Airtel Money, Moov) sont traitées sous quelques minutes.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenLayout>
  );
}
