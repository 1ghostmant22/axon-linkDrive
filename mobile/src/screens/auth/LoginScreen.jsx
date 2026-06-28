import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../store/auth.store';

export default function LoginScreen({ navigation }) {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('phone');
  const { sendOtp, verifyOtp, isLoading } = useAuthStore();

  const handleSendOtp = async () => {
    if (!phone || phone.length < 8) return Alert.alert('Numero invalide');
    const res = await sendOtp(phone);
    if (res.success) {
      setStep('otp');
      if (res.devCode) Alert.alert('Dev OTP', res.devCode);
    }
  };

  const handleVerify = async () => {
    if (code.length !== 6) return Alert.alert('Code a 6 chiffres requis');
    const res = await verifyOtp(phone, code);
    if (res.success) navigation.replace(res.needsProfile ? 'ProfileSetupScreen' : 'MainTabs');
  };

  return (
    <SafeAreaView className="flex-1 bg-secondary">
      <KeyboardAvoidingView className="flex-1 justify-center px-6" behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View className="items-center mb-10">
          <Text className="text-primary text-4xl font-bold">AXON</Text>
          <Text className="text-white text-4xl font-bold">LINK Drive</Text>
          <Text className="text-muted text-sm mt-2">Negociez votre course</Text>
        </View>

        {step === 'phone' ? (
          <>
            <Text className="text-white text-lg font-bold mb-2">Votre numero de telephone</Text>
            <View className="bg-secondary-light rounded-2xl px-4 py-4 mb-4">
              <TextInput className="text-white text-xl" placeholder="+227 XX XX XX XX" placeholderTextColor="#8A8A9A"
                keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
            </View>
            <TouchableOpacity className="bg-primary rounded-2xl py-4 items-center" onPress={handleSendOtp} disabled={isLoading}>
              <Text className="text-white text-lg font-bold">{isLoading ? 'Envoi...' : 'Recevoir le code SMS'}</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text className="text-white text-lg font-bold mb-1">Code de verification</Text>
            <Text className="text-muted text-sm mb-4">Envoye au {phone}</Text>
            <View className="bg-secondary-light rounded-2xl px-4 py-4 mb-4">
              <TextInput className="text-white text-3xl text-center tracking-widest" placeholder="------"
                placeholderTextColor="#8A8A9A" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
            </View>
            <TouchableOpacity className="bg-primary rounded-2xl py-4 items-center mb-3" onPress={handleVerify} disabled={isLoading}>
              <Text className="text-white text-lg font-bold">{isLoading ? 'Verification...' : 'Valider'}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setStep('phone')}>
              <Text className="text-muted text-center">Changer de numero</Text>
            </TouchableOpacity>
          </>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
