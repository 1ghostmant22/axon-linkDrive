import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, TouchableOpacity, TextInput, Alert,
  ActivityIndicator, ScrollView, StyleSheet, Platform,
} from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';
import { getSocket } from '../../services/socket.service';

const C = {
  bg:      '#0D0D1A',
  card:    '#12121F',
  accent:  '#E8593C',
  fg:      '#EEEEF5',
  muted:   '#6B6B80',
  border:  '#1E1E3A',
  success: '#22C55E',
  danger:  '#EF4444',
};

const PLANS = [
  { key: 'WEEKLY',  label: 'Hebdomadaire', price: 1500, duration: '7 jours',  badge: null },
  { key: 'MONTHLY', label: 'Mensuel',      price: 5000, duration: '30 jours', badge: 'Meilleur rapport' },
];

export default function SubscriptionScreen({ navigation }) {
  const [subscription, setSubscription] = useState(null);
  const [isActive, setIsActive]         = useState(false);
  const [daysLeft, setDaysLeft]         = useState(0);
  const [selectedPlan, setSelectedPlan] = useState('MONTHLY');
  const [phone, setPhone]               = useState('');
  const [loading, setLoading]           = useState(false);
  const [paying, setPaying]             = useState(false);
  const [paymentId, setPaymentId]       = useState(null);
  const pollingRef = useRef(null);

  useEffect(() => {
    fetchSubscription();
    const socket = getSocket();
    if (socket) {
      socket.on('subscription:activated', ({ plan, message }) => {
        clearInterval(pollingRef.current);
        fetchSubscription();
        Alert.alert('🎉 Abonnement activé !', message || `Plan ${plan === 'WEEKLY' ? 'hebdomadaire' : 'mensuel'} actif.`);
      });
    }
    return () => {
      clearInterval(pollingRef.current);
      socket?.off('subscription:activated');
    };
  }, []);

  const fetchSubscription = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/subscriptions/me');
      if (res.success) {
        setSubscription(res.data.subscription);
        setIsActive(res.data.isActive);
        setDaysLeft(res.data.daysLeft);
      }
    } catch {
      Alert.alert('Erreur', 'Impossible de charger l\'abonnement. Vérifiez votre connexion.');
    } finally { setLoading(false); }
  };

  const handleSubscribe = async () => {
    if (!phone || phone.replace(/\s/g, '').length < 8)
      return Alert.alert('Numéro requis', 'Entrez votre numéro Mobile Money.');
    setPaying(true);
    try {
      const res = await apiClient.post('/subscriptions/initiate', { plan: selectedPlan, phone });
      if (res.success) {
        const pid = res.data.paymentId;
        setPaymentId(pid);
        const plan = PLANS.find(p => p.key === selectedPlan);
        Alert.alert(
          'Confirmez sur votre téléphone',
          `Une demande de ${plan.price.toLocaleString()} FCFA a été envoyée au ${phone}. Confirmez dans votre app Mobile Money.`,
          [{ text: 'OK', onPress: () => startPolling(pid) }]
        );
      }
    } catch (err) {
      Alert.alert('Erreur', err?.message || 'Impossible d\'initier le paiement');
    } finally { setPaying(false); }
  };

  const startPolling = (pid) => {
    if (!pid) return;
    let attempts = 0;
    pollingRef.current = setInterval(async () => {
      attempts++;
      try {
        const res = await apiClient.post(`/subscriptions/verify/${pid}`);
        if (res.data?.status === 'SUCCESS') {
          clearInterval(pollingRef.current);
          await fetchSubscription();
          Alert.alert('🎉 Abonnement activé !', 'Vous pouvez maintenant accéder aux courses.');
        }
      } catch {}
      if (attempts >= 12) {
        clearInterval(pollingRef.current);
        Alert.alert('Délai dépassé', 'Vérifiez votre paiement ou contactez le support.');
      }
    }, 10000);
  };

  if (loading) return (
    <ScreenLayout navigation={navigation} title="Abonnement" bgColor={C.bg}>
      <ActivityIndicator size="large" color={C.accent} />
    </ScreenLayout>
  );

  const selectedPlanData = PLANS.find(p => p.key === selectedPlan);

  return (
    <ScreenLayout navigation={navigation} title="Abonnement" bgColor={C.bg}>
      <ScrollView style={Platform.OS !== 'web' ? { flex: 1 } : undefined} contentContainerStyle={s.content}>
        <Text style={s.pageTitle}>Mon Abonnement</Text>

        {/* Statut */}
        {isActive ? (
          <View style={[s.statusBox, { borderColor: C.success, backgroundColor: `${C.success}18` }]}>
            <Text style={[s.statusTitle, { color: C.success }]}>✅ Abonnement actif</Text>
            <Text style={[s.statusSub, { color: C.success }]}>
              {subscription?.plan === 'WEEKLY' ? 'Hebdomadaire' : 'Mensuel'} — expire dans{' '}
              <Text style={{ fontWeight: '700' }}>{daysLeft} jour{daysLeft > 1 ? 's' : ''}</Text>
            </Text>
            <Text style={s.statusDate}>
              Fin le {new Date(subscription?.endDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
            </Text>
          </View>
        ) : (
          <View style={[s.statusBox, { borderColor: C.danger, backgroundColor: `${C.danger}18` }]}>
            <Text style={[s.statusTitle, { color: C.danger }]}>⚠️ Aucun abonnement actif</Text>
            <Text style={s.statusSub}>Abonnez-vous pour accéder aux courses disponibles</Text>
          </View>
        )}

        {/* Plans */}
        <Text style={s.sectionTitle}>Choisir un plan</Text>
        {PLANS.map(plan => {
          const sel = selectedPlan === plan.key;
          return (
            <TouchableOpacity
              key={plan.key}
              style={[s.planCard, sel && s.planCardSel]}
              onPress={() => setSelectedPlan(plan.key)}
              activeOpacity={0.8}
            >
              <View style={s.planRow}>
                <View style={{ flex: 1 }}>
                  <View style={s.planNameRow}>
                    <Text style={s.planName}>{plan.label}</Text>
                    {plan.badge && (
                      <View style={s.planBadge}>
                        <Text style={s.planBadgeText}>{plan.badge}</Text>
                      </View>
                    )}
                  </View>
                  <Text style={s.planDuration}>{plan.duration} d'accès complet</Text>
                </View>
                <View style={s.planPriceCol}>
                  <Text style={s.planPrice}>{plan.price.toLocaleString()}</Text>
                  <Text style={s.planCurrency}>FCFA</Text>
                </View>
              </View>
              {sel && (
                <View style={s.checkmark}>
                  <Text style={{ color: '#fff', fontSize: f(12) }}>✓</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}

        {/* Mobile Money */}
        <Text style={s.sectionTitle}>Payer via Mobile Money (MyNita)</Text>
        <View style={s.inputWrap}>
          <Text style={s.inputLabel}>Votre numéro Mobile Money</Text>
          <TextInput
            style={s.input}
            placeholder="+227 XX XX XX XX"
            placeholderTextColor={C.muted}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
        </View>

        <View style={s.infoBox}>
          <Text style={{ fontSize: f(22) }}>📱</Text>
          <Text style={s.infoText}>
            Après confirmation, vous recevrez une notification MyNita. Approuvez le paiement dans votre app Mobile Money pour activer l'abonnement.
          </Text>
        </View>

        <TouchableOpacity
          style={[s.btn, paying && s.btnDisabled]}
          onPress={handleSubscribe}
          disabled={paying}
          activeOpacity={0.8}
        >
          {paying
            ? <ActivityIndicator color="#fff" />
            : <Text style={s.btnText}>Payer {selectedPlanData?.price.toLocaleString()} FCFA</Text>}
        </TouchableOpacity>
      </ScrollView>
    </ScreenLayout>
  );
}

const s = StyleSheet.create({
  safe:         { flex: 1, backgroundColor: C.bg },
  content:      { padding: 20, paddingBottom: 40 },
  pageTitle:    { color: C.fg, fontSize: f(20), fontWeight: '700', marginBottom: 16 },

  statusBox:    { borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 20 },
  statusTitle:  { fontSize: f(16), fontWeight: '700', marginBottom: 4 },
  statusSub:    { color: C.muted, fontSize: f(13), marginTop: 2 },
  statusDate:   { color: C.muted, fontSize: f(12), marginTop: 6 },

  sectionTitle: { color: C.fg, fontWeight: '700', fontSize: f(15), marginBottom: 12, marginTop: 4 },

  planCard:     { backgroundColor: C.card, borderRadius: 16, padding: 16, marginBottom: 12, borderWidth: 2, borderColor: C.border, position: 'relative' },
  planCardSel:  { borderColor: C.accent, backgroundColor: `${C.accent}12` },
  planRow:      { flexDirection: 'row', alignItems: 'center' },
  planNameRow:  { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  planName:     { color: C.fg, fontWeight: '700', fontSize: f(15) },
  planBadge:    { backgroundColor: C.accent, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10 },
  planBadgeText:{ color: '#fff', fontSize: f(11), fontWeight: '700' },
  planDuration: { color: C.muted, fontSize: f(13) },
  planPriceCol: { alignItems: 'flex-end' },
  planPrice:    { color: C.accent, fontSize: f(24), fontWeight: '700' },
  planCurrency: { color: C.muted, fontSize: f(12) },
  checkmark:    { position: 'absolute', top: 14, right: 14, width: 22, height: 22, borderRadius: 11, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' },

  inputWrap:    { backgroundColor: C.card, borderRadius: 14, borderWidth: 1, borderColor: C.border, padding: 14, marginBottom: 14 },
  inputLabel:   { color: C.muted, fontSize: f(12), marginBottom: 6 },
  input:        { color: C.fg, fontSize: f(17) },

  infoBox:      { backgroundColor: C.card, borderRadius: 12, padding: 14, marginBottom: 20, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  infoText:     { color: C.muted, fontSize: f(12), flex: 1, lineHeight: f(18) },

  btn:          { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 16, alignItems: 'center' },
  btnDisabled:  { opacity: 0.6 },
  btnText:      { color: '#fff', fontSize: f(16), fontWeight: '700' },
});
