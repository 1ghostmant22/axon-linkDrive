import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Alert,
  StyleSheet, ActivityIndicator, ScrollView,
  Animated, Dimensions, Image, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../../store/auth.store';
import { f } from '../../theme/fonts';
import { connectSocket } from '../../services/socket.service';
import apiClient from '../../api/client';
import PhoneInput, { withCountryCode } from '../../components/PhoneInput';
import Toast from 'react-native-toast-message';

const { width, height } = Dimensions.get('window');

const C = {
  bg:      '#08080F',
  card:    '#0F0F1C',
  card2:   '#141425',
  accent:  '#E8593C',
  accent2: '#FF6B4A',
  fg:      '#F0F0FA',
  muted:   '#5A5A72',
  border:  '#1A1A2E',
  border2: '#252540',
};

// ── Orbe animé ────────────────────────────────────────────────
function Orb({ style, duration = 6000, delay = 0 }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(y, { toValue: -18, duration: duration / 2, useNativeDriver: true }),
        Animated.timing(y, { toValue: 0,   duration: duration / 2, useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, []);
  return <Animated.View style={[style, { transform: [{ translateY: y }] }]} />;
}

export default function LoginScreen({ navigation }) {
  const [mode,     setMode]     = useState('password');
  const [phone,    setPhone]    = useState('');
  const [password, setPassword] = useState('');
  const [code,     setCode]     = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [focused,  setFocused]  = useState(null);

  // Animations
  const cardY     = useRef(new Animated.Value(60)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.7)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const btnScale  = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(logoScale,   { toValue: 1,    tension: 60, friction: 8,  useNativeDriver: true }),
      Animated.timing(logoOpacity, { toValue: 1,    duration: 500,             useNativeDriver: true }),
    ]).start();
    Animated.parallel([
      Animated.timing(cardOpacity, { toValue: 1, duration: 500, delay: 200,    useNativeDriver: true }),
      Animated.spring(cardY,       { toValue: 0, tension: 50, friction: 10, delay: 200, useNativeDriver: true }),
    ]).start();
  }, []);

  const onPressIn  = () => Animated.spring(btnScale, { toValue: 0.96, useNativeDriver: true }).start();
  const onPressOut = () => Animated.spring(btnScale, { toValue: 1,    useNativeDriver: true }).start();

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
        Alert.alert('Erreur', res?.message || "Impossible d'envoyer le code.");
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

  const webReset = Platform.OS === 'web'
    ? { outlineStyle: 'none', backgroundColor: 'transparent', borderWidth: 0 }
    : {};

  const inputStyle = (name) => [
    s.input,
    focused === name && s.inputFocused,
  ];

  const body = (
    <>
      {/* ── Logo ── */}
      <Animated.View style={[s.logoSection, {
        opacity: logoOpacity,
        transform: [{ scale: logoScale }],
      }]}>
        <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" />
        <Text style={s.tagline}>Négociez votre course à Niamey</Text>
      </Animated.View>

      {/* ── Carte ── */}
      <Animated.View style={[s.card, {
        opacity: cardOpacity,
        transform: [{ translateY: cardY }],
      }]}>
        <Text style={s.cardTitle}>
          {mode === 'otp-code' ? 'Vérification' : 'Connexion'}
        </Text>
        <Text style={s.cardSub}>
          {mode === 'otp-code'
            ? `Code envoyé au ${phone}`
            : 'Accédez à votre compte'}
        </Text>

        {/* Onglets */}
        {mode !== 'otp-code' && (
          <View style={s.tabs}>
            {[
              { key: 'password',  label: '🔑  Mot de passe' },
              { key: 'otp-phone', label: '📱  Code SMS' },
            ].map(t => (
              <TouchableOpacity
                key={t.key}
                style={[s.tab, mode === t.key && s.tabActive]}
                onPress={() => { setMode(t.key); setCode(''); }}
                activeOpacity={0.8}
              >
                <Text style={[s.tabText, mode === t.key && s.tabTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Mot de passe */}
        {mode === 'password' && (
          <>
            <PhoneInput value={phone} onChangeText={setPhone} containerStyle={s.phoneInput} />

            <View style={inputStyle('pwd')}>
              <Text style={s.inputIcon}>🔒</Text>
              <TextInput
                style={[s.inputText, { flex: 1 }, webReset]}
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

            <Animated.View style={{ transform: [{ scale: btnScale }] }}>
              <TouchableOpacity
                style={[s.btn, loading && s.btnOff]}
                onPress={handlePasswordLogin}
                onPressIn={onPressIn}
                onPressOut={onPressOut}
                disabled={loading}
                activeOpacity={1}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.btnText}>Se connecter  →</Text>}
              </TouchableOpacity>
            </Animated.View>
          </>
        )}

        {/* OTP - numéro */}
        {mode === 'otp-phone' && (
          <>
            <PhoneInput value={phone} onChangeText={setPhone} containerStyle={s.phoneInput} />
            <Animated.View style={{ transform: [{ scale: btnScale }] }}>
              <TouchableOpacity
                style={[s.btn, loading && s.btnOff]}
                onPress={handleSendOtp}
                onPressIn={onPressIn}
                onPressOut={onPressOut}
                disabled={loading}
                activeOpacity={1}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.btnText}>Envoyer le code SMS  →</Text>}
              </TouchableOpacity>
            </Animated.View>
          </>
        )}

        {/* OTP - code */}
        {mode === 'otp-code' && (
          <>
            <View style={[inputStyle('code'), { justifyContent: 'center' }]}>
              <TextInput
                style={[s.inputText, s.codeInput, webReset]}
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
            <Animated.View style={{ transform: [{ scale: btnScale }] }}>
              <TouchableOpacity
                style={[s.btn, loading && s.btnOff]}
                onPress={handleVerifyOtp}
                onPressIn={onPressIn}
                onPressOut={onPressOut}
                disabled={loading}
                activeOpacity={1}
              >
                {loading
                  ? <ActivityIndicator color="#fff" size="small" />
                  : <Text style={s.btnText}>Valider le code  →</Text>}
              </TouchableOpacity>
            </Animated.View>
            <TouchableOpacity style={s.ghost} onPress={() => { setMode('otp-phone'); setCode(''); }}>
              <Text style={s.ghostText}>← Changer de numéro</Text>
            </TouchableOpacity>
          </>
        )}
      </Animated.View>

      {/* Inscription */}
      {mode !== 'otp-code' && (
        <Animated.View style={[s.footer, { opacity: cardOpacity }]}>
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
        </Animated.View>
      )}

      <Text style={s.version}>Axon Link Drive • Niamey, Niger</Text>
    </>
  );

  if (Platform.OS === 'web') {
    return (
      <div style={{ height: '100vh', overflowY: 'auto', backgroundColor: C.bg }}>
        <div style={{ padding: '20px', paddingBottom: '40px', position: 'relative' }}>
          <Orb style={s.orb1} duration={7000} delay={0} />
          <Orb style={s.orb2} duration={9000} delay={1500} />
          {body}
        </div>
      </div>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="light" />

      {/* Orbes flottants */}
      <Orb style={s.orb1} duration={7000} delay={0} />
      <Orb style={s.orb2} duration={9000} delay={1500} />
      <Orb style={s.orb3} duration={11000} delay={800} />

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {body}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: C.bg },
  scroll: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 40 },

  /* Orbes */
  orb1: {
    position: 'absolute', width: 320, height: 320, borderRadius: 160,
    backgroundColor: `${C.accent}0D`, top: -80, right: -80,
  },
  orb2: {
    position: 'absolute', width: 220, height: 220, borderRadius: 110,
    backgroundColor: '#3B8BD408', bottom: 100, left: -70,
  },
  orb3: {
    position: 'absolute', width: 160, height: 160, borderRadius: 80,
    backgroundColor: `${C.accent}06`, top: height * 0.4, left: -30,
  },

  /* Logo */
  logoSection: { alignItems: 'center', marginBottom: 28, marginTop: 10 },
  logo:        { width: width * 0.72, height: 120 },
  tagline:     { color: C.muted, fontSize: f(14), marginTop: 8, letterSpacing: 1.1 },

  /* Carte */
  card: {
    backgroundColor: C.card,
    borderRadius: 28,
    padding: 24,
    borderWidth: 1.5,
    borderColor: C.border2,
    marginBottom: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 14,
  },
  cardTitle: { color: C.fg,   fontSize: f(24), fontWeight: '800', marginBottom: 4 },
  cardSub:   { color: C.muted, fontSize: f(15), marginBottom: 22 },

  /* Onglets */
  tabs: {
    flexDirection: 'row', backgroundColor: C.card2,
    borderRadius: 16, padding: 4, marginBottom: 22,
    borderWidth: 1, borderColor: C.border,
  },
  tab:           { flex: 1, paddingVertical: 13, alignItems: 'center', borderRadius: 13 },
  tabActive:     { backgroundColor: C.accent },
  tabText:       { color: C.muted, fontSize: f(15), fontWeight: '600' },
  tabTextActive: { color: '#fff',  fontSize: f(15), fontWeight: '700' },

  /* Champs */
  phoneInput: { marginBottom: 16 },
  input: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.card2,
    borderRadius: 18, borderWidth: 1.5, borderColor: C.border2,
    paddingHorizontal: 16, paddingVertical: 18, minHeight: 64, marginBottom: 16,
  },
  inputFocused:  { borderColor: C.accent, backgroundColor: `${C.accent}0A` },
  inputIcon:     { fontSize: f(20), marginRight: 12 },
  inputText:     { color: C.fg, fontSize: f(18), flex: 1 },
  eyeBtn:        { padding: 6 },
  eyeIcon:       { fontSize: f(20) },
  codeInput:     { fontSize: f(32), letterSpacing: 18, textAlign: 'center', flex: 1 },

  /* Bouton principal */
  btn: {
    backgroundColor: C.accent, borderRadius: 18,
    paddingVertical: 20, alignItems: 'center', marginTop: 6,
    shadowColor: C.accent,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 8,
  },
  btnOff:  { opacity: 0.55, shadowOpacity: 0 },
  btnText: { color: '#fff', fontSize: f(18), fontWeight: '800', letterSpacing: 0.3 },

  /* Ghost */
  ghost:     { alignItems: 'center', paddingVertical: 16, marginTop: 4 },
  ghostText: { color: C.muted, fontSize: f(15) },

  /* Footer */
  footer:  { marginBottom: 8 },
  sep:     { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  sepLine: { flex: 1, height: 1, backgroundColor: C.border2 },
  sepText: { color: C.muted, fontSize: f(13), paddingHorizontal: 10, textAlign: 'center' },

  registerBtn: {
    borderWidth: 1.5, borderColor: C.border2, borderRadius: 18,
    paddingVertical: 18, alignItems: 'center', backgroundColor: C.card,
  },
  registerBtnText: { color: C.fg, fontSize: f(17), fontWeight: '600' },

  version: { color: '#2A2A40', fontSize: f(13), textAlign: 'center', marginTop: 18 },
});
