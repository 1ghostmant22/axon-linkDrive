import React, { useState, useRef } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Alert,
  StyleSheet, ActivityIndicator, ScrollView,
  Animated, Dimensions, Image, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../../store/auth.store';
import { f } from '../../theme/fonts';
import { connectSocket } from '../../services/socket.service';
import apiClient from '../../api/client';
import PhoneInput, { withCountryCode } from '../../components/PhoneInput';
import Toast from 'react-native-toast-message';

const { width } = Dimensions.get('window');

const C = {
  bg:       '#08080F',
  card:     '#0F0F1C',
  card2:    '#141425',
  accent:   '#E8593C',
  accent2:  '#FF6B4A',
  fg:       '#F0F0FA',
  muted:    '#5A5A72',
  border:   '#1A1A2E',
  border2:  '#252540',
};

export default function LoginScreen({ navigation }) {
  const [mode,     setMode]     = useState('password');
  const [phone,    setPhone]    = useState('');
  const [password, setPassword] = useState('');
  const [code,     setCode]     = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [focused,  setFocused]  = useState(null);

  const { sendOtp, verifyOtp, setUser } = useAuthStore();

  const handlePasswordLogin = async () => {
    if (phone.replace(/\D/g, '').length < 8) return Alert.alert('Numéro invalide', 'Entrez un numéro valide.');
    if (!password)                           return Alert.alert('Champ manquant', 'Entrez votre mot de passe.');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/login-password', { phone: withCountryCode(phone), password });
      if (res?.success) {
        Toast.show({
          type: 'success',
          text1: 'Connexion réussie !',
          text2: `Bon retour, ${res.user?.name?.split(' ')[0] || ''} 👋`,
          visibilityTime: 2500,
        });
        await AsyncStorage.setItem('auth_token', res.token);
        await AsyncStorage.setItem('user_data', JSON.stringify(res.user));
        setUser(res.user);
        connectSocket();
        if (res.needsProfile) navigation.replace('ProfileSetup');
      } else {
        Alert.alert('Identifiants incorrects', res?.message || 'Numéro ou mot de passe invalide.');
      }
    } catch (e) {
      const detail = e?.errors?.[0]?.message;
      Alert.alert('Erreur', detail || e?.message || 'Impossible de se connecter.');
    } finally { setLoading(false); }
  };

  const handleSendOtp = async () => {
    if (phone.replace(/\D/g, '').length < 8) return Alert.alert('Numéro invalide', 'Entrez un numéro valide.');
    setLoading(true);
    try {
      const res = await sendOtp(withCountryCode(phone));
      if (res?.success) {
        setMode('otp-code');
        if (__DEV__ && res.devCode) Alert.alert('Code OTP (dev)', `Code : ${res.devCode}`);
      } else {
        Alert.alert('Erreur', res?.message || 'Impossible d\'envoyer le code.');
      }
    } catch (e) {
      const detail = e?.errors?.[0]?.message;
      Alert.alert('Erreur', detail || e?.message || 'Une erreur est survenue.');
    } finally { setLoading(false); }
  };

  const handleVerifyOtp = async () => {
    if (code.length !== 6) return Alert.alert('Code invalide', 'Le code doit contenir 6 chiffres.');
    setLoading(true);
    try {
      const res = await verifyOtp(withCountryCode(phone), code);
      if (res?.success) {
        connectSocket();
        if (res.needsProfile) navigation.replace('ProfileSetup');
      } else {
        Alert.alert('Code incorrect', res?.message || 'Vérifiez le code reçu.');
      }
    } catch (e) {
      Alert.alert('Erreur', e?.message || 'Une erreur est survenue.');
    } finally { setLoading(false); }
  };

  const webInputReset = Platform.OS === 'web'
    ? { outlineStyle: 'none', backgroundColor: 'transparent', borderWidth: 0, borderStyle: 'none' }
    : {};

  const inputStyle = (name) => [
    s.input,
    focused === name && s.inputFocused,
  ];

  const loginBody = (
    <>
        {/* ── Logo ── */}
        <View style={s.logoSection}>
          <Image
            source={require('../../assets/logo.png')}
            style={s.logoImg}
            resizeMode="contain"
          />
          <Text style={s.tagline}>Négociez votre course à Niamey</Text>
        </View>

        {/* ── Carte formulaire ── */}
        <View style={s.card}>

          {/* Titre */}
          <Text style={s.cardTitle}>
            {mode === 'otp-code' ? 'Vérification' : 'Connexion'}
          </Text>
          <Text style={s.cardSub}>
            {mode === 'otp-code'
              ? `Code envoyé au ${phone}`
              : 'Accédez à votre compte'}
          </Text>

          {/* ── Onglets ── */}
          {mode !== 'otp-code' && (
            <View style={s.tabs}>
              {[
                { key: 'password', label: '🔑 Mot de passe' },
                { key: 'otp-phone', label: '📱 Code SMS' },
              ].map(t => (
                <TouchableOpacity
                  key={t.key}
                  style={[s.tab, mode === t.key && s.tabActive]}
                  onPress={() => { setMode(t.key); setCode(''); }}
                  activeOpacity={0.8}
                >
                  <Text style={[s.tabText, mode === t.key && s.tabTextActive]}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* ── Formulaire mot de passe ── */}
          {mode === 'password' && (
            <>
              <PhoneInput
                value={phone}
                onChangeText={setPhone}
                containerStyle={s.phoneInput}
              />

              <View style={inputStyle('pwd')}>
                <Text style={s.inputIcon}>🔒</Text>
                <TextInput
                  style={[s.inputText, { flex: 1 }, webInputReset]}
                  placeholder="Mot de passe"
                  placeholderTextColor={C.muted}
                  secureTextEntry={!showPwd}
                  value={password}
                  onChangeText={setPassword}
                  autoCapitalize="none"
                  onFocus={() => setFocused('pwd')}
                  onBlur={() => setFocused(null)}
                />
                <TouchableOpacity onPress={() => setShowPwd(v => !v)} style={s.eyeBtn}>
                  <Text style={s.eyeIcon}>{showPwd ? '🙈' : '👁️'}</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={[s.btn, loading && s.btnOff]}
                onPress={handlePasswordLogin}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.btnText}>Se connecter →</Text>}
              </TouchableOpacity>
            </>
          )}

          {/* ── Formulaire OTP : saisie numéro ── */}
          {mode === 'otp-phone' && (
            <>
              <PhoneInput
                value={phone}
                onChangeText={setPhone}
                containerStyle={s.phoneInput}
              />

              <TouchableOpacity
                style={[s.btn, loading && s.btnOff]}
                onPress={handleSendOtp}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.btnText}>Envoyer le code SMS →</Text>}
              </TouchableOpacity>
            </>
          )}

          {/* ── OTP : saisie code ── */}
          {mode === 'otp-code' && (
            <>
              <View style={[inputStyle('code'), { justifyContent: 'center' }]}>
                <TextInput
                  style={[s.inputText, s.codeInput, webInputReset]}
                  placeholder="• • • • • •"
                  placeholderTextColor={C.muted}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={code}
                  onChangeText={setCode}
                  autoFocus
                  onFocus={() => setFocused('code')}
                  onBlur={() => setFocused(null)}
                />
              </View>

              <TouchableOpacity
                style={[s.btn, loading && s.btnOff]}
                onPress={handleVerifyOtp}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.btnText}>Valider le code →</Text>}
              </TouchableOpacity>

              <TouchableOpacity
                style={s.ghost}
                onPress={() => { setMode('otp-phone'); setCode(''); }}
              >
                <Text style={s.ghostText}>← Changer de numéro</Text>
              </TouchableOpacity>
            </>
          )}

        </View>

        {/* ── Séparateur + Inscription ── */}
        {mode !== 'otp-code' && (
          <View style={s.footer}>
            <View style={s.sep}>
              <View style={s.sepLine} />
              <Text style={s.sepText}>Nouveau sur la plateforme ?</Text>
              <View style={s.sepLine} />
            </View>

            <TouchableOpacity
              style={s.registerBtn}
              onPress={() => navigation.navigate('Register')}
              activeOpacity={0.85}
            >
              <Text style={s.registerBtnText}>✨  Créer un compte</Text>
            </TouchableOpacity>
          </View>
        )}

        <Text style={s.version}>Axon Link Drive • Niamey, Niger</Text>
    </>
  );

  if (Platform.OS === 'web') {
    return (
      <div style={{ height: '100vh', overflowY: 'auto', backgroundColor: C.bg, boxSizing: 'border-box' }}>
        <div style={{ padding: '20px', paddingBottom: '40px', position: 'relative' }}>
          <View style={s.bgCircle1} />
          <View style={s.bgCircle2} />
          {loginBody}
        </div>
      </div>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.bgCircle1} />
      <View style={s.bgCircle2} />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView style={{ flex: 1 }} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {loginBody}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },

  /* cercles déco */
  bgCircle1: {
    position: 'absolute', width: 300, height: 300, borderRadius: 150,
    backgroundColor: `${C.accent}08`, top: -80, right: -80,
  },
  bgCircle2: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    backgroundColor: `${C.accent}05`, bottom: 100, left: -60,
  },

  scroll: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },

  /* logo */
  logoSection: { alignItems: 'center', marginBottom: 28, marginTop: 10 },
  logoImg:     { width: 240, height: 120 },
  tagline:     { color: C.muted, fontSize: f(14), marginTop: 6, letterSpacing: 1 },

  /* carte */
  card: {
    backgroundColor: C.card,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: C.border2,
    marginBottom: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 10,
  },
  cardTitle: { color: C.fg,   fontSize: f(24), fontWeight: '700', marginBottom: 5 },
  cardSub:   { color: C.muted, fontSize: f(15), marginBottom: 22 },

  /* onglets */
  tabs: {
    flexDirection: 'row',
    backgroundColor: C.card2,
    borderRadius: 14,
    padding: 4,
    marginBottom: 22,
    borderWidth: 1,
    borderColor: C.border,
  },
  tab:          { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 11 },
  tabActive:    { backgroundColor: C.accent },
  tabText:      { color: C.muted, fontSize: f(15), fontWeight: '600' },
  tabTextActive:{ color: '#fff', fontSize: f(15), fontWeight: '700' },

  /* champs */
  phoneInput: { marginBottom: 16 },
  input: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card2,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: C.border2,
    paddingHorizontal: 16,
    paddingVertical: 18,
    minHeight: 64,
    marginBottom: 16,
  },
  inputFocused: {
    borderColor: C.accent,
    backgroundColor: `${C.accent}08`,
  },
  inputIcon: { fontSize: f(20), marginRight: 12 },
  inputText:  { color: C.fg, fontSize: f(18), flex: 1 },
  eyeBtn:     { padding: 6 },
  eyeIcon:    { fontSize: f(20) },
  codeInput:  { fontSize: f(32), letterSpacing: 18, textAlign: 'center', flex: 1 },

  /* bouton principal */
  btn: {
    backgroundColor: C.accent,
    borderRadius: 16,
    paddingVertical: 20,
    alignItems: 'center',
    marginTop: 6,
    shadowColor: C.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 6,
  },
  btnOff:  { opacity: 0.55, shadowOpacity: 0 },
  btnText: { color: '#fff', fontSize: f(18), fontWeight: '700', letterSpacing: 0.3 },

  /* ghost */
  ghost:     { alignItems: 'center', paddingVertical: 16, marginTop: 4 },
  ghostText: { color: C.muted, fontSize: f(15) },

  /* footer */
  footer: { marginBottom: 8 },
  sep:    { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  sepLine:{ flex: 1, height: 1, backgroundColor: C.border2 },
  sepText:{ color: C.muted, fontSize: f(13), paddingHorizontal: 10, textAlign: 'center' },

  registerBtn: {
    borderWidth: 1.5,
    borderColor: C.border2,
    borderRadius: 16,
    paddingVertical: 18,
    alignItems: 'center',
    backgroundColor: C.card,
  },
  registerBtnText: { color: C.fg, fontSize: f(17), fontWeight: '600' },

  version: { color: C.muted, fontSize: f(13), textAlign: 'center', marginTop: 18 },
});
