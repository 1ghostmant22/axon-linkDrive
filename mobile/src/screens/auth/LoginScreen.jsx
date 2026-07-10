import React, { useState, useRef, useEffect, useMemo } from 'react';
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

const ACCENT  = '#E8593C';
const ACCENT2 = '#FF6B4A';
const BG      = '#08080F';
const CARD    = '#0F0F1C';
const CARD2   = '#141425';
const FG      = '#F0F0FA';
const MUTED   = '#5A5A72';
const BORDER2 = '#252540';

// ─── Particule flottante ──────────────────────────────────────
function Particle({ x, size, color, duration, delay, startY }) {
  const y       = useRef(new Animated.Value(startY)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale   = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.timing(opacity, { toValue: 0.7, duration: 400, useNativeDriver: true }),
          Animated.spring(scale,   { toValue: 1, tension: 80, friction: 6, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(y,       { toValue: startY - height * 0.7, duration, useNativeDriver: true }),
          Animated.timing(opacity, {
            toValue: 0, duration,
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(y,     { toValue: startY, duration: 0, useNativeDriver: true }),
          Animated.timing(scale, { toValue: 0.4,    duration: 0, useNativeDriver: true }),
        ]),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: x,
        top: 0,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity,
        transform: [{ translateY: y }, { scale }],
      }}
    />
  );
}

// ─── Anneau pulsant ───────────────────────────────────────────
function PulseRing({ size, color, delay = 0 }) {
  const scale   = useRef(new Animated.Value(0.6)).current;
  const opacity = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.parallel([
          Animated.timing(scale,   { toValue: 1.6, duration: 1800, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0,   duration: 1800, useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(scale,   { toValue: 0.6, duration: 0, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.5, duration: 0, useNativeDriver: true }),
        ]),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size, height: size,
        borderRadius: size / 2,
        borderWidth: 1.5,
        borderColor: color,
        opacity,
        transform: [{ scale }],
      }}
    />
  );
}

// ─── Shimmer sur le bouton ────────────────────────────────────
function ShimmerBtn({ onPress, onPressIn, onPressOut, disabled, loading, children, style }) {
  const shimX   = useRef(new Animated.Value(-width)).current;
  const btnScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (loading) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimX, { toValue: -width, duration: 0,    useNativeDriver: true }),
        Animated.delay(2000),
        Animated.timing(shimX, { toValue: width,  duration: 900,  useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [loading]);

  const pressIn  = () => { Animated.spring(btnScale, { toValue: 0.96, useNativeDriver: true }).start(); onPressIn?.(); };
  const pressOut = () => { Animated.spring(btnScale, { toValue: 1,    useNativeDriver: true }).start(); onPressOut?.(); };

  return (
    <Animated.View style={[{ transform: [{ scale: btnScale }] }]}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={pressIn}
        onPressOut={pressOut}
        disabled={disabled}
        activeOpacity={1}
        style={[s.btn, disabled && s.btnOff, style]}
      >
        <Animated.View
          pointerEvents="none"
          style={[s.shimmer, { transform: [{ translateX: shimX }, { skewX: '-20deg' }] }]}
        />
        {loading
          ? <ActivityIndicator color="#fff" size="small" />
          : <Text style={s.btnText}>{children}</Text>}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Données particules ───────────────────────────────────────
const PARTICLES = Array.from({ length: 14 }, (_, i) => ({
  x:        Math.random() * width,
  size:     3 + Math.random() * 5,
  color:    i % 3 === 0 ? ACCENT : i % 3 === 1 ? `${ACCENT}80` : '#ffffff30',
  duration: 4000 + Math.random() * 5000,
  delay:    Math.random() * 3000,
  startY:   height * 0.5 + Math.random() * height * 0.5,
}));

// ─── Screen ───────────────────────────────────────────────────
export default function LoginScreen({ navigation }) {
  const [mode,     setMode]     = useState('password');
  const [phone,    setPhone]    = useState('');
  const [password, setPassword] = useState('');
  const [code,     setCode]     = useState('');
  const [showPwd,  setShowPwd]  = useState(false);
  const [loading,  setLoading]  = useState(false);
  const [focused,  setFocused]  = useState(null);

  const { sendOtp, verifyOtp, setUser } = useAuthStore();

  // Animations d'entrée
  const logoY       = useRef(new Animated.Value(-40)).current;
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale   = useRef(new Animated.Value(0.75)).current;
  const cardY       = useRef(new Animated.Value(80)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const formOpacity = useRef(new Animated.Value(0)).current;

  // Orbes de fond
  const orb1Y = useRef(new Animated.Value(0)).current;
  const orb2Y = useRef(new Animated.Value(0)).current;
  const orb3X = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Orbes fond
    Animated.loop(Animated.sequence([
      Animated.timing(orb1Y, { toValue: -22, duration: 7000, useNativeDriver: true }),
      Animated.timing(orb1Y, { toValue: 0,   duration: 7000, useNativeDriver: true }),
    ])).start();
    Animated.loop(Animated.sequence([
      Animated.delay(1200),
      Animated.timing(orb2Y, { toValue: 18,  duration: 9000, useNativeDriver: true }),
      Animated.timing(orb2Y, { toValue: 0,   duration: 9000, useNativeDriver: true }),
    ])).start();
    Animated.loop(Animated.sequence([
      Animated.timing(orb3X, { toValue: 15,  duration: 11000, useNativeDriver: true }),
      Animated.timing(orb3X, { toValue: -15, duration: 11000, useNativeDriver: true }),
    ])).start();

    // Entrée logo
    Animated.parallel([
      Animated.spring(logoY,       { toValue: 0, tension: 50, friction: 10, useNativeDriver: true }),
      Animated.timing(logoOpacity, { toValue: 1, duration: 600,             useNativeDriver: true }),
      Animated.spring(logoScale,   { toValue: 1, tension: 60, friction: 8,  useNativeDriver: true }),
    ]).start();

    // Entrée carte avec délai
    Animated.parallel([
      Animated.spring(cardY,       { toValue: 0, tension: 45, friction: 10, delay: 250, useNativeDriver: true }),
      Animated.timing(cardOpacity, { toValue: 1, duration: 500, delay: 250,             useNativeDriver: true }),
    ]).start();

    // Formulaire
    Animated.timing(formOpacity, { toValue: 1, duration: 400, delay: 550, useNativeDriver: true }).start();
  }, []);

  // ── Handlers ──────────────────────────────────────────────
  const handlePasswordLogin = async () => {
    if (phone.replace(/\D/g, '').length < 8) return Alert.alert('Numéro invalide', 'Entrez un numéro valide.');
    if (!password)                           return Alert.alert('Champ manquant',  'Entrez votre mot de passe.');
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/login-password', { phone: withCountryCode(phone), password });
      if (res?.success) {
        Toast.show({ type: 'success', text1: 'Connexion réussie !', text2: `Bon retour, ${res.user?.name?.split(' ')[0] || ''} 👋`, visibilityTime: 2500 });
        await AsyncStorage.setItem('auth_token', res.token);
        await AsyncStorage.setItem('user_data', JSON.stringify(res.user));
        setUser(res.user);
        connectSocket();
        if (res.needsProfile) navigation.replace('ProfileSetup');
      } else {
        Alert.alert('Identifiants incorrects', res?.message || 'Numéro ou mot de passe invalide.');
      }
    } catch (e) {
      Alert.alert('Erreur', e?.errors?.[0]?.message || e?.message || 'Impossible de se connecter.');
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
      Alert.alert('Erreur', e?.errors?.[0]?.message || e?.message || 'Une erreur est survenue.');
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

  const inp = (name) => [s.input, focused === name && s.inputFocused];

  // ── Rendu ─────────────────────────────────────────────────
  const content = (
    <>
      {/* ── Particules ── */}
      {PARTICLES.map((p, i) => <Particle key={i} {...p} />)}

      {/* ── Orbes fond ── */}
      <Animated.View style={[s.orb1, { transform: [{ translateY: orb1Y }] }]} />
      <Animated.View style={[s.orb2, { transform: [{ translateY: orb2Y }] }]} />
      <Animated.View style={[s.orb3, { transform: [{ translateX: orb3X }] }]} />

      {/* ── Logo + glow ── */}
      <Animated.View style={[s.logoWrap, {
        opacity: logoOpacity,
        transform: [{ translateY: logoY }, { scale: logoScale }],
      }]}>
        {/* Anneaux pulsants */}
        <View style={s.ringWrap} pointerEvents="none">
          <PulseRing size={180} color={`${ACCENT}60`} delay={0}    />
          <PulseRing size={180} color={`${ACCENT}40`} delay={600}  />
          <PulseRing size={180} color={`${ACCENT}25`} delay={1200} />
        </View>

        <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" />
        <Text style={s.tagline}>Négociez votre course à Niamey</Text>
      </Animated.View>

      {/* ── Carte ── */}
      <Animated.View style={[s.card, {
        opacity: cardOpacity,
        transform: [{ translateY: cardY }],
      }]}>
        {/* Bordure lumineuse */}
        <View style={s.cardGlow} pointerEvents="none" />

        <Animated.View style={{ opacity: formOpacity }}>
          <Text style={s.cardTitle}>
            {mode === 'otp-code' ? '🔐  Vérification' : '👋  Connexion'}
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

          {/* ── Mot de passe ── */}
          {mode === 'password' && (
            <>
              <PhoneInput value={phone} onChangeText={setPhone} containerStyle={s.phoneInput} />
              <View style={inp('pwd')}>
                <Text style={s.inputIcon}>🔒</Text>
                <TextInput
                  style={[s.inputText, { flex: 1 }, webReset]}
                  placeholder="Mot de passe"
                  placeholderTextColor={MUTED}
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
              <ShimmerBtn onPress={handlePasswordLogin} disabled={loading} loading={loading}>
                Se connecter  →
              </ShimmerBtn>
            </>
          )}

          {/* ── OTP numéro ── */}
          {mode === 'otp-phone' && (
            <>
              <PhoneInput value={phone} onChangeText={setPhone} containerStyle={s.phoneInput} />
              <ShimmerBtn onPress={handleSendOtp} disabled={loading} loading={loading}>
                Envoyer le code SMS  →
              </ShimmerBtn>
            </>
          )}

          {/* ── OTP code ── */}
          {mode === 'otp-code' && (
            <>
              <View style={[inp('code'), { justifyContent: 'center' }]}>
                <TextInput
                  style={[s.inputText, s.codeInput, webReset]}
                  placeholder="• • • • • •"
                  placeholderTextColor={MUTED}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={code}
                  onChangeText={setCode}
                  autoFocus
                  onFocus={() => setFocused('code')}
                  onBlur={() => setFocused(null)}
                />
              </View>
              <ShimmerBtn onPress={handleVerifyOtp} disabled={loading} loading={loading}>
                Valider le code  →
              </ShimmerBtn>
              <TouchableOpacity style={s.ghost} onPress={() => { setMode('otp-phone'); setCode(''); }}>
                <Text style={s.ghostText}>← Changer de numéro</Text>
              </TouchableOpacity>
            </>
          )}
        </Animated.View>
      </Animated.View>

      {/* ── Inscription ── */}
      {mode !== 'otp-code' && (
        <Animated.View style={[s.footer, { opacity: formOpacity }]}>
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
      <div style={{ height: '100vh', overflowY: 'auto', backgroundColor: BG, position: 'relative' }}>
        <div style={{ padding: '20px 20px 40px', position: 'relative', minHeight: '100%' }}>
          {content}
        </div>
      </div>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="light" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {content}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: BG },
  scroll: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40 },

  /* Orbes fond */
  orb1: {
    position: 'absolute', width: 380, height: 380, borderRadius: 190,
    backgroundColor: `${ACCENT}0E`, top: -100, right: -100,
  },
  orb2: {
    position: 'absolute', width: 260, height: 260, borderRadius: 130,
    backgroundColor: '#3B8BD40A', bottom: 60, left: -80,
  },
  orb3: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    backgroundColor: `${ACCENT}07`, top: height * 0.35, left: -50,
  },

  /* Logo */
  logoWrap: { alignItems: 'center', marginBottom: 28, marginTop: 8, position: 'relative' },
  ringWrap: {
    position: 'absolute', top: '50%', left: '50%',
    alignItems: 'center', justifyContent: 'center',
    width: 0, height: 0,
  },
  logo:    { width: width * 0.72, height: 118, zIndex: 1 },
  tagline: { color: MUTED, fontSize: f(14), marginTop: 10, letterSpacing: 1.1, zIndex: 1 },

  /* Carte */
  card: {
    backgroundColor: CARD,
    borderRadius: 28,
    padding: 24,
    borderWidth: 1.5,
    borderColor: BORDER2,
    marginBottom: 22,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.55,
    shadowRadius: 28,
    elevation: 16,
  },
  cardGlow: {
    position: 'absolute', top: 0, left: 0, right: 0, height: 1.5,
    backgroundColor: `${ACCENT}35`,
  },
  cardTitle: { color: FG,   fontSize: f(22), fontWeight: '800', marginBottom: 4 },
  cardSub:   { color: MUTED, fontSize: f(14), marginBottom: 20 },

  /* Onglets */
  tabs: {
    flexDirection: 'row', backgroundColor: CARD2,
    borderRadius: 16, padding: 4, marginBottom: 20,
    borderWidth: 1, borderColor: '#1A1A2E',
  },
  tab:           { flex: 1, paddingVertical: 13, alignItems: 'center', borderRadius: 13 },
  tabActive:     { backgroundColor: ACCENT },
  tabText:       { color: MUTED, fontSize: f(15), fontWeight: '600' },
  tabTextActive: { color: '#fff', fontSize: f(15), fontWeight: '700' },

  /* Champs */
  phoneInput: { marginBottom: 14 },
  input: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: CARD2, borderRadius: 16,
    borderWidth: 1.5, borderColor: BORDER2,
    paddingHorizontal: 16, paddingVertical: 17,
    minHeight: 62, marginBottom: 14,
  },
  inputFocused: { borderColor: ACCENT, backgroundColor: `${ACCENT}0C` },
  inputIcon:    { fontSize: f(19), marginRight: 12 },
  inputText:    { color: FG, fontSize: f(17), flex: 1 },
  eyeBtn:       { padding: 6 },
  eyeIcon:      { fontSize: f(19) },
  codeInput:    { fontSize: f(30), letterSpacing: 16, textAlign: 'center', flex: 1 },

  /* Bouton avec shimmer */
  btn: {
    backgroundColor: ACCENT, borderRadius: 18,
    paddingVertical: 20, alignItems: 'center', marginTop: 6,
    overflow: 'hidden',
    shadowColor: ACCENT,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 10,
  },
  btnOff:   { opacity: 0.55, shadowOpacity: 0 },
  btnText:  { color: '#fff', fontSize: f(17), fontWeight: '800', letterSpacing: 0.4 },
  shimmer: {
    position: 'absolute',
    top: 0, bottom: 0,
    width: 80,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },

  /* Ghost */
  ghost:     { alignItems: 'center', paddingVertical: 14, marginTop: 4 },
  ghostText: { color: MUTED, fontSize: f(14) },

  /* Footer */
  footer:  { marginBottom: 8 },
  sep:     { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  sepLine: { flex: 1, height: 1, backgroundColor: BORDER2 },
  sepText: { color: MUTED, fontSize: f(13), paddingHorizontal: 10, textAlign: 'center' },

  registerBtn: {
    borderWidth: 1.5, borderColor: BORDER2, borderRadius: 18,
    paddingVertical: 18, alignItems: 'center', backgroundColor: CARD,
  },
  registerBtnText: { color: FG, fontSize: f(16), fontWeight: '600' },

  version: { color: '#252540', fontSize: f(12), textAlign: 'center', marginTop: 20 },
});
