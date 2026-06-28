import React, { useState, useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, TextInput, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import { getSocket } from '../../services/socket.service';

const PLANS = [
  { key: 'WEEKLY',  label: 'Hebdomadaire', price: 1500, duration: '7 jours',  badge: null },
  { key: 'MONTHLY', label: 'Mensuel',      price: 5000, duration: '30 jours', badge: 'Meilleur rapport' },
];

export default function SubscriptionScreen() {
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
      socket.on('subscription:activated', ({ plan, endDate, message }) => {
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
    } finally { setLoading(false); }
  };

  const handleSubscribe = async () => {
    if (!phone || phone.length < 8) return Alert.alert('Entrez votre numéro Mobile Money');
    setPaying(true);
    try {
      const res = await apiClient.post('/subscriptions/initiate', { plan: selectedPlan, phone });
      if (res.success) {
        setPaymentId(res.data.paymentId);
        Alert.alert(
          'Confirmez sur votre téléphone',
          `Une demande de paiement de ${PLANS.find(p => p.key === selectedPlan)?.price} FCFA a été envoyée au ${phone}. Confirmez dans votre app Mobile Money.`,
          [{ text: 'OK', onPress: startPolling }]
        );
      }
    } catch (err) {
      Alert.alert('Erreur', err.message || 'Impossible d\'initier le paiement');
    } finally { setPaying(false); }
  };

  const startPolling = () => {
    if (!paymentId) return;
    let attempts = 0;
    pollingRef.current = setInterval(async () => {
      attempts++;
      try {
        const res = await apiClient.post(`/subscriptions/verify/${paymentId}`);
        if (res.data?.status === 'SUCCESS') {
          clearInterval(pollingRef.current);
          await fetchSubscription();
          Alert.alert('🎉 Abonnement activé !', 'Vous pouvez maintenant accéder aux courses.');
        }
      } catch {}
      if (attempts >= 12) { // 2 min max
        clearInterval(pollingRef.current);
        Alert.alert('Délai dépassé', 'Vérifiez votre paiement et contactez le support si nécessaire.');
      }
    }, 10000); // Vérifier toutes les 10s
  };

  if (loading) return (
    <SafeAreaView className="flex-1 bg-secondary items-center justify-center">
      <ActivityIndicator size="large" color="#E8593C" />
    </SafeAreaView>
  );

  return (
    <SafeAreaView className="flex-1 bg-secondary">
      <ScrollView className="flex-1 px-4 pt-4">
        <Text className="text-white text-xl font-bold mb-1">Mon Abonnement</Text>

        {/* Statut actuel */}
        {isActive ? (
          <View className="bg-success/20 border border-success rounded-2xl p-4 mb-6">
            <Text className="text-success font-bold text-lg">✅ Abonnement actif</Text>
            <Text className="text-success mt-1">
              {subscription?.plan === 'WEEKLY' ? 'Hebdomadaire' : 'Mensuel'} — expire dans{' '}
              <Text className="font-bold">{daysLeft} jour{daysLeft > 1 ? 's' : ''}</Text>
            </Text>
            <Text className="text-muted text-xs mt-2">
              Fin le {new Date(subscription?.endDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
            </Text>
          </View>
        ) : (
          <View className="bg-danger/20 border border-danger rounded-2xl p-4 mb-6">
            <Text className="text-danger font-bold">⚠️ Aucun abonnement actif</Text>
            <Text className="text-muted text-sm mt-1">Abonnez-vous pour accéder aux courses disponibles</Text>
          </View>
        )}

        {/* Choix du plan */}
        <Text className="text-white font-bold text-base mb-3">Choisir un plan</Text>
        {PLANS.map((plan) => (
          <TouchableOpacity
            key={plan.key}
            className={`rounded-2xl p-4 mb-3 border-2 ${selectedPlan === plan.key ? 'border-primary bg-primary/10' : 'border-secondary-light bg-secondary-light'}`}
            onPress={() => setSelectedPlan(plan.key)}
          >
            <View className="flex-row justify-between items-start">
              <View className="flex-1">
                <View className="flex-row items-center gap-2 mb-1">
                  <Text className="text-white font-bold">{plan.label}</Text>
                  {plan.badge && (
                    <View className="bg-accent px-2 py-0.5 rounded-full">
                      <Text className="text-secondary text-xs font-bold">{plan.badge}</Text>
                    </View>
                  )}
                </View>
                <Text className="text-muted text-sm">{plan.duration} d'accès complet</Text>
              </View>
              <View className="items-end">
                <Text className="text-accent text-2xl font-bold">{plan.price.toLocaleString()}</Text>
                <Text className="text-muted text-xs">FCFA</Text>
              </View>
            </View>
            {selectedPlan === plan.key && (
              <View className="w-5 h-5 bg-primary rounded-full absolute top-4 right-4 items-center justify-center">
                <Text className="text-white text-xs">✓</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}

        {/* Paiement MyNita */}
        <Text className="text-white font-bold text-base mb-3 mt-2">Payer via Mobile Money (MyNita)</Text>
        <View className="bg-secondary-light rounded-2xl px-4 py-3 mb-4">
          <Text className="text-muted text-xs mb-1">Votre numéro Mobile Money</Text>
          <TextInput
            className="text-white text-lg"
            placeholder="+227 XX XX XX XX"
            placeholderTextColor="#8A8A9A"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />
        </View>

        <View className="bg-secondary-light rounded-xl p-3 mb-6 flex-row gap-3">
          <Text className="text-2xl">📱</Text>
          <Text className="text-muted text-xs flex-1">
            Après confirmation, vous recevrez une notification MyNita sur votre téléphone.
            Approuvez le paiement dans votre app Mobile Money pour activer l'abonnement.
          </Text>
        </View>

        <TouchableOpacity
          className="bg-primary rounded-2xl py-4 items-center mb-8"
          onPress={handleSubscribe}
          disabled={paying}
        >
          {paying
            ? <ActivityIndicator color="white" />
            : <Text className="text-white text-lg font-bold">
                Payer {PLANS.find(p => p.key === selectedPlan)?.price.toLocaleString()} FCFA
              </Text>
          }
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
