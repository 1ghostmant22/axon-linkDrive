import React, { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';

const QUICK_AMOUNTS = [500, 1000, 2000, 5000];

export default function WalletScreen({ navigation }) {
  const [balance, setBalance]   = useState(null);
  const [amount, setAmount]     = useState('');
  const [phone, setPhone]       = useState('');
  const [loading, setLoading]   = useState(true);
  const [topping, setTopping]   = useState(false);

  const fetchBalance = async () => {
    try {
      const res = await apiClient.get('/wallet/balance');
      if (res.success) setBalance(res.data.balance);
    } catch {}
    finally { setLoading(false); }
  };

  useEffect(() => { fetchBalance(); }, []);

  const topUp = async () => {
    const amt = parseInt(amount, 10);
    if (!amt || amt < 100) return Alert.alert('Montant invalide', 'Minimum 100 FCFA');
    setTopping(true);
    try {
      const res = await apiClient.post('/wallet/topup', { amount: amt, phone: phone || undefined });
      if (res.success) {
        setBalance(res.data.balance);
        setAmount('');
        Alert.alert('Rechargé !', `Votre solde est maintenant de ${res.data.balance.toLocaleString()} FCFA`);
      } else {
        Alert.alert('Erreur', res.message || 'Échec du rechargement');
      }
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de recharger pour le moment');
    } finally { setTopping(false); }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A1A2E' }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, gap: 12 }}>
          <TouchableOpacity onPress={() => navigation.goBack()}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#2D2D4E', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontSize: 18 }}>‹</Text>
          </TouchableOpacity>
          <Text style={{ color: 'white', fontSize: 20, fontWeight: 'bold' }}>Mon portefeuille</Text>
        </View>

        <ScrollView contentContainerStyle={{ padding: 20 }} keyboardShouldPersistTaps="handled">
          {/* Balance card */}
          <View style={{ backgroundColor: '#E8593C', borderRadius: 24, padding: 28, alignItems: 'center', marginBottom: 28, shadowColor: '#E8593C', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.35, shadowRadius: 16, elevation: 8 }}>
            <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13, marginBottom: 8, fontWeight: '500', letterSpacing: 0.5 }}>SOLDE DISPONIBLE</Text>
            {loading ? (
              <ActivityIndicator color="white" size="large" />
            ) : (
              <Text style={{ color: 'white', fontSize: 40, fontWeight: 'bold', letterSpacing: -1 }}>
                {balance !== null ? balance.toLocaleString() : '—'}
                <Text style={{ fontSize: 18, fontWeight: '400' }}> FCFA</Text>
              </Text>
            )}
          </View>

          {/* Top-up section */}
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 20, padding: 20, marginBottom: 16 }}>
            <Text style={{ color: 'white', fontSize: 16, fontWeight: '600', marginBottom: 16 }}>Recharger le solde</Text>

            {/* Quick amounts */}
            <Text style={{ color: '#8A8A9A', fontSize: 12, marginBottom: 10 }}>Montants rapides</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 18, flexWrap: 'wrap' }}>
              {QUICK_AMOUNTS.map(q => (
                <TouchableOpacity key={q} onPress={() => setAmount(String(q))}
                  style={{ flex: 1, minWidth: 70, paddingVertical: 10, borderRadius: 14, alignItems: 'center',
                    backgroundColor: amount === String(q) ? '#E8593C' : '#1A1A2E',
                    borderWidth: 1.5, borderColor: amount === String(q) ? '#E8593C' : '#3D3D5E' }}>
                  <Text style={{ color: amount === String(q) ? 'white' : '#8A8A9A', fontWeight: '600', fontSize: 13 }}>{q.toLocaleString()}</Text>
                  <Text style={{ color: amount === String(q) ? 'rgba(255,255,255,0.7)' : '#5A5A7A', fontSize: 10 }}>FCFA</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Custom amount */}
            <Text style={{ color: '#8A8A9A', fontSize: 12, marginBottom: 8 }}>Ou saisir un montant</Text>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              keyboardType="numeric"
              placeholder="Ex: 3000"
              placeholderTextColor="#5A5A7A"
              style={{ backgroundColor: '#1A1A2E', color: 'white', borderRadius: 14, padding: 14, fontSize: 16, borderWidth: 1.5, borderColor: '#3D3D5E', marginBottom: 16 }}
            />

            {/* Phone */}
            <Text style={{ color: '#8A8A9A', fontSize: 12, marginBottom: 8 }}>Numéro Mobile Money (optionnel)</Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              placeholder="+227 XX XX XX XX"
              placeholderTextColor="#5A5A7A"
              style={{ backgroundColor: '#1A1A2E', color: 'white', borderRadius: 14, padding: 14, fontSize: 15, borderWidth: 1.5, borderColor: '#3D3D5E', marginBottom: 20 }}
            />

            <TouchableOpacity onPress={topUp} disabled={topping || !amount}
              style={{ backgroundColor: amount ? '#E8593C' : '#3D3D5E', borderRadius: 16, padding: 16, alignItems: 'center' }}>
              {topping ? (
                <ActivityIndicator color="white" />
              ) : (
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: 15 }}>
                  Recharger {amount ? `${parseInt(amount || 0).toLocaleString()} FCFA` : ''}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Info */}
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 16, flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
            <Text style={{ fontSize: 18 }}>ℹ️</Text>
            <Text style={{ color: '#8A8A9A', fontSize: 12, flex: 1, lineHeight: 18 }}>
              Le solde peut être utilisé pour payer vos courses directement. Les recharges via Mobile Money (Airtel Money, Moov) sont traitées sous quelques minutes.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
