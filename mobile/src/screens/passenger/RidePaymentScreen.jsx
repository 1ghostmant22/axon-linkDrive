import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, Alert,
  ActivityIndicator, ScrollView, Animated, Platform,
} from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';

const C = {
  bg:       '#08080F',
  card:     '#0F0F1C',
  card2:    '#141425',
  accent:   '#E8593C',
  fg:       '#F0F0FA',
  muted:    '#5A5A72',
  border:   '#1A1A2E',
  border2:  '#252540',
  success:  '#22C55E',
  warning:  '#F59E0B',
};

const OPERATORS = [
  { key: 'airtel',  label: 'Airtel Money',  emoji: '🔴', color: '#E8593C' },
  { key: 'moov',    label: 'Moov Money',    emoji: '🟡', color: '#F59E0B' },
  { key: 'zamani',  label: 'Zamani Cash',   emoji: '🟢', color: '#22C55E' },
];

export default function RidePaymentScreen({ navigation, route }) {
  const { ride, rideId } = route.params || {};
  const amount    = ride?.finalPrice || 0;
  const driverName = ride?.driver?.name || 'votre chauffeur';

  const [method,      setMethod]      = useState(null);   // 'wallet' | 'mobile_money' | 'cash'
  const [operator,    setOperator]    = useState(null);
  const [walletBalance, setBalance]   = useState(null);
  const [loading,     setLoading]     = useState(false);
  const [balLoading,  setBalLoading]  = useState(true);
  const [paid,        setPaid]        = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim,  { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 7, useNativeDriver: true }),
    ]).start();

    apiClient.get('/wallet/balance')
      .then(res => { if (res.success) setBalance(res.data.balance); })
      .catch(() => {})
      .finally(() => setBalLoading(false));
  }, []);

  const handlePay = async () => {
    if (!method) return Alert.alert('Méthode requise', 'Choisissez comment payer');
    if (method === 'mobile_money' && !operator)
      return Alert.alert('Opérateur requis', 'Choisissez un opérateur Mobile Money');

    setLoading(true);
    try {
      const res = await apiClient.post(`/rides/${ride?.id || rideId}/pay`, {
        method,
        operator: method === 'mobile_money' ? operator : undefined,
      });

      if (res.success) {
        setPaid(true);
        Animated.sequence([
          Animated.spring(scaleAnim, { toValue: 1.05, friction: 5, useNativeDriver: true }),
          Animated.spring(scaleAnim, { toValue: 1, friction: 5, useNativeDriver: true }),
        ]).start();
      } else {
        Alert.alert('Erreur', res.message || 'Paiement échoué');
      }
    } catch (e) {
      Alert.alert('Erreur', e?.message || 'Impossible de traiter le paiement');
    } finally { setLoading(false); }
  };

  const goToRating = () => {
    navigation.replace('Rating', {
      rideId: ride?.id || rideId,
      driverName,
      ride,
    });
  };

  if (paid) {
    return (
      <ScreenLayout navigation={navigation} title="Paiement">
        <Animated.View style={[s.successWrap, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}>
          <View style={s.successIcon}>
            <Text style={{ fontSize: f(48) }}>✅</Text>
          </View>
          <Text style={s.successTitle}>Paiement confirmé !</Text>
          <Text style={s.successSub}>
            {amount.toLocaleString()} FCFA
            {method === 'cash'
              ? ' payés en espèces'
              : method === 'wallet'
              ? ' débités de votre portefeuille'
              : ' via Mobile Money'}
          </Text>
          <Text style={s.successSub2}>Merci d'avoir voyagé avec Axon Link Drive</Text>
          <TouchableOpacity style={s.ratingBtn} onPress={goToRating}>
            <Text style={s.ratingBtnText}>⭐ Évaluer {driverName}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={s.skipBtn} onPress={() => navigation.replace('PassengerTabs')}>
            <Text style={s.skipText}>Plus tard</Text>
          </TouchableOpacity>
        </Animated.View>
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout navigation={navigation} title="Paiement">
      <ScrollView style={Platform.OS !== 'web' ? { flex: 1 } : undefined} contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={s.header}>
          <View style={s.amountBadge}>
            <Text style={s.amountLabel}>À payer</Text>
            <Text style={s.amountValue}>{amount.toLocaleString()}</Text>
            <Text style={s.amountUnit}>FCFA</Text>
          </View>
          <Text style={s.driverText}>Course avec {driverName}</Text>
        </View>

        {/* Méthodes de paiement */}
        <Text style={s.sectionTitle}>Comment souhaitez-vous payer ?</Text>

        {/* Portefeuille */}
        <TouchableOpacity
          style={[s.methodCard, method === 'wallet' && s.methodCardActive]}
          onPress={() => { setMethod('wallet'); setOperator(null); }}
          activeOpacity={0.8}
        >
          <View style={s.methodLeft}>
            <View style={[s.methodIcon, { backgroundColor: `${C.success}18` }]}>
              <Text style={{ fontSize: f(24) }}>👛</Text>
            </View>
            <View>
              <Text style={s.methodName}>Mon portefeuille</Text>
              {balLoading ? (
                <ActivityIndicator size="small" color={C.muted} />
              ) : (
                <Text style={[
                  s.methodSub,
                  walletBalance !== null && walletBalance >= amount ? { color: C.success } : { color: C.accent },
                ]}>
                  {walletBalance !== null ? `Solde : ${walletBalance.toLocaleString()} FCFA` : 'Solde indisponible'}
                  {walletBalance !== null && walletBalance < amount ? ' — insuffisant' : ''}
                </Text>
              )}
            </View>
          </View>
          <View style={[s.radio, method === 'wallet' && s.radioActive]}>
            {method === 'wallet' && <View style={s.radioDot} />}
          </View>
        </TouchableOpacity>

        {/* Mobile Money */}
        <TouchableOpacity
          style={[s.methodCard, method === 'mobile_money' && s.methodCardActive]}
          onPress={() => setMethod('mobile_money')}
          activeOpacity={0.8}
        >
          <View style={s.methodLeft}>
            <View style={[s.methodIcon, { backgroundColor: `${C.warning}18` }]}>
              <Text style={{ fontSize: f(24) }}>📱</Text>
            </View>
            <View>
              <Text style={s.methodName}>Mobile Money</Text>
              <Text style={s.methodSub}>Airtel · Moov · Zamani</Text>
            </View>
          </View>
          <View style={[s.radio, method === 'mobile_money' && s.radioActive]}>
            {method === 'mobile_money' && <View style={s.radioDot} />}
          </View>
        </TouchableOpacity>

        {/* Opérateurs (si mobile money sélectionné) */}
        {method === 'mobile_money' && (
          <View style={s.operatorsWrap}>
            {OPERATORS.map(op => (
              <TouchableOpacity
                key={op.key}
                style={[s.opCard, operator === op.key && { borderColor: op.color, backgroundColor: `${op.color}10` }]}
                onPress={() => setOperator(op.key)}
                activeOpacity={0.8}
              >
                <Text style={{ fontSize: f(22), marginBottom: 4 }}>{op.emoji}</Text>
                <Text style={[s.opLabel, operator === op.key && { color: op.color }]}>{op.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Espèces */}
        <TouchableOpacity
          style={[s.methodCard, method === 'cash' && s.methodCardActive]}
          onPress={() => { setMethod('cash'); setOperator(null); }}
          activeOpacity={0.8}
        >
          <View style={s.methodLeft}>
            <View style={[s.methodIcon, { backgroundColor: '#6B7280' + '18' }]}>
              <Text style={{ fontSize: f(24) }}>💵</Text>
            </View>
            <View>
              <Text style={s.methodName}>Espèces</Text>
              <Text style={s.methodSub}>Payez directement au chauffeur</Text>
            </View>
          </View>
          <View style={[s.radio, method === 'cash' && s.radioActive]}>
            {method === 'cash' && <View style={s.radioDot} />}
          </View>
        </TouchableOpacity>

        {/* Info wallet si insuffisant */}
        {method === 'wallet' && walletBalance !== null && walletBalance < amount && (
          <View style={s.warnBox}>
            <Text style={{ fontSize: f(16) }}>⚠️</Text>
            <Text style={s.warnText}>
              Solde insuffisant. Rechargez votre portefeuille ou choisissez une autre méthode.
            </Text>
          </View>
        )}

        {/* Bouton payer */}
        <TouchableOpacity
          style={[
            s.payBtn,
            (!method || (method === 'wallet' && walletBalance !== null && walletBalance < amount) || (method === 'wallet' && !balLoading && walletBalance === null) || loading) && s.payBtnOff,
          ]}
          onPress={handlePay}
          disabled={!method || (method === 'wallet' && walletBalance !== null && walletBalance < amount) || (method === 'wallet' && !balLoading && walletBalance === null) || loading}
          activeOpacity={0.85}
        >
          {loading
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.payBtnText}>
                {method === 'cash'
                  ? `Confirmer paiement en espèces`
                  : method === 'mobile_money'
                  ? `Payer ${amount.toLocaleString()} FCFA par Mobile Money`
                  : method === 'wallet'
                  ? `Payer ${amount.toLocaleString()} FCFA depuis le portefeuille`
                  : 'Choisir une méthode'}
              </Text>
          }
        </TouchableOpacity>

        <Text style={s.secureNote}>🔒 Paiement sécurisé Axon Link Drive</Text>
      </ScrollView>
    </ScreenLayout>
  );
}

const s = StyleSheet.create({
  safe:    { flex: 1, backgroundColor: C.bg },
  scroll:  { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40 },

  header: { alignItems: 'center', marginBottom: 32 },
  amountBadge: {
    width: 160, height: 160, borderRadius: 80,
    borderWidth: 2, borderColor: C.accent,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: `${C.accent}10`,
    shadowColor: C.accent, shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3, shadowRadius: 20, elevation: 8,
    marginBottom: 14,
  },
  amountLabel: { color: C.muted, fontSize: f(11), letterSpacing: 1.5, textTransform: 'uppercase', marginBottom: 2 },
  amountValue: { color: C.fg, fontSize: f(36), fontWeight: '900' },
  amountUnit:  { color: C.muted, fontSize: f(13), marginTop: 2 },
  driverText:  { color: C.muted, fontSize: f(14) },

  sectionTitle: { color: C.fg, fontSize: f(15), fontWeight: '700', marginBottom: 14 },

  methodCard: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.card, borderRadius: 16,
    borderWidth: 1.5, borderColor: C.border2,
    padding: 16, marginBottom: 12,
    justifyContent: 'space-between',
  },
  methodCardActive: { borderColor: C.accent, backgroundColor: `${C.accent}08` },
  methodLeft:  { flexDirection: 'row', alignItems: 'center', gap: 14, flex: 1 },
  methodIcon:  { width: 48, height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  methodName:  { color: C.fg, fontSize: f(15), fontWeight: '600' },
  methodSub:   { color: C.muted, fontSize: f(12), marginTop: 2 },

  radio: {
    width: 22, height: 22, borderRadius: 11,
    borderWidth: 2, borderColor: C.muted,
    alignItems: 'center', justifyContent: 'center',
  },
  radioActive: { borderColor: C.accent },
  radioDot:    { width: 10, height: 10, borderRadius: 5, backgroundColor: C.accent },

  operatorsWrap: { flexDirection: 'row', gap: 10, marginBottom: 12, marginTop: -4 },
  opCard: {
    flex: 1, backgroundColor: C.card2, borderRadius: 14,
    borderWidth: 1.5, borderColor: C.border2,
    padding: 12, alignItems: 'center',
  },
  opLabel: { color: C.muted, fontSize: f(11), fontWeight: '600', textAlign: 'center' },

  warnBox: {
    flexDirection: 'row', gap: 10, alignItems: 'flex-start',
    backgroundColor: `${C.accent}10`, borderRadius: 12,
    padding: 12, marginBottom: 12, borderWidth: 1, borderColor: `${C.accent}30`,
  },
  warnText: { color: C.accent, fontSize: f(12), flex: 1, lineHeight: f(18) },

  payBtn: {
    backgroundColor: C.accent, borderRadius: 16,
    paddingVertical: 16, alignItems: 'center', marginTop: 8,
    shadowColor: C.accent, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4, shadowRadius: 12, elevation: 8,
  },
  payBtnOff:  { opacity: 0.45, shadowOpacity: 0 },
  payBtnText: { color: '#fff', fontSize: f(15), fontWeight: '700' },

  secureNote: { color: C.muted, fontSize: f(11), textAlign: 'center', marginTop: 16 },

  /* Succès */
  successWrap: {
    flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32,
  },
  successIcon:  { marginBottom: 24 },
  successTitle: { color: C.fg, fontSize: f(26), fontWeight: '800', marginBottom: 8, textAlign: 'center' },
  successSub:   { color: C.success, fontSize: f(17), fontWeight: '600', textAlign: 'center' },
  successSub2:  { color: C.muted, fontSize: f(13), marginTop: 8, textAlign: 'center', marginBottom: 36 },

  ratingBtn: {
    backgroundColor: C.accent, borderRadius: 16, paddingVertical: 16,
    paddingHorizontal: 32, alignItems: 'center', width: '100%',
    shadowColor: C.accent, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,
    marginBottom: 12,
  },
  ratingBtnText: { color: '#fff', fontSize: f(15), fontWeight: '700' },
  skipBtn:       { paddingVertical: 12 },
  skipText:      { color: C.muted, fontSize: f(13) },
});
