import React, { useState, useRef, useEffect } from 'react';
import { WebAnimatedBg, WEB_ANIMATED_CSS } from '../../components/WebAnimatedBg';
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
const BG      = '#08080F';
const CARD    = '#0F0F1C';
const CARD2   = '#141425';
const FG      = '#F0F0FA';
const MUTED   = '#5A5A72';
const BORDER2 = '#252540';

// CSS spécifique au login (entrées, bouton, animations de carte)
const LOGIN_CSS = `
  @keyframes axon-card-in { from{opacity:0;transform:translateY(40px)} to{opacity:1;transform:translateY(0)} }
  @keyframes axon-logo-in { from{opacity:0;transform:scale(0.8)}       to{opacity:1;transform:scale(1)}    }
  @keyframes axon-form-in { from{opacity:0}                             to{opacity:1}                       }
  @keyframes axon-shimmer { 0%{transform:translateX(-100%) skewX(-18deg)} 100%{transform:translateX(300%) skewX(-18deg)} }
  .axon-card-in     { animation:axon-card-in 0.55s cubic-bezier(.22,1,.36,1) 0.25s both; }
  .axon-logo-in     { animation:axon-logo-in 0.55s cubic-bezier(.22,1,.36,1) both; }
  .axon-form-in     { animation:axon-form-in 0.4s ease 0.55s both; }
  .axon-logo-in img { border-radius:10px; }
  .axon-btn-shimmer {
    position:absolute; inset:0;
    background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.18) 50%,transparent 60%);
    animation:axon-shimmer 3s ease-in-out 1.5s infinite;
    pointer-events:none;
  }
`;

// ─────────────────────────────────────────────────────────────
//  NATIVE : particules légères (6 au lieu de 14)
// ─────────────────────────────────────────────────────────────
const NATIVE_PARTICLES = [
  { x: width * 0.08,  startY: height * 0.85, size: 4, dur: 6000, delay: 0    },
  { x: width * 0.25,  startY: height * 0.75, size: 3, dur: 7500, delay: 800  },
  { x: width * 0.45,  startY: height * 0.90, size: 5, dur: 5500, delay: 1600 },
  { x: width * 0.65,  startY: height * 0.80, size: 3, dur: 8000, delay: 400  },
  { x: width * 0.80,  startY: height * 0.70, size: 4, dur: 6500, delay: 1200 },
  { x: width * 0.92,  startY: height * 0.88, size: 3, dur: 7000, delay: 2000 },
];

function NativeParticle({ x, startY, size, dur, delay }) {
  const y   = useRef(new Animated.Value(startY)).current;
  const op  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.timing(op, { toValue: 0.7,  duration: 500,          useNativeDriver: true }),
      Animated.parallel([
        Animated.timing(y,  { toValue: startY - height * 0.65, duration: dur, useNativeDriver: true }),
        Animated.timing(op, { toValue: 0,                      duration: dur, useNativeDriver: true }),
      ]),
      Animated.timing(y,  { toValue: startY, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <Animated.View style={{
      position: 'absolute', left: x, top: 0,
      width: size, height: size, borderRadius: size / 2,
      backgroundColor: ACCENT,
      opacity: op,
      transform: [{ translateY: y }],
    }} />
  );
}

function NativePulseRing({ delay = 0 }) {
  const scale = useRef(new Animated.Value(0.5)).current;
  const op    = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(scale, { toValue: 1.8, duration: 1800, useNativeDriver: true }),
        Animated.timing(op,    { toValue: 0,   duration: 1800, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(scale, { toValue: 0.5, duration: 0, useNativeDriver: true }),
        Animated.timing(op,    { toValue: 0.5, duration: 0, useNativeDriver: true }),
      ]),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);

  return (
    <Animated.View pointerEvents="none" style={{
      position: 'absolute',
      width: 170, height: 170, borderRadius: 85,
      borderWidth: 1.5, borderColor: `${ACCENT}55`,
      opacity: op, transform: [{ scale }],
    }} />
  );
}

// ─────────────────────────────────────────────────────────────
//  Bouton shimmer (natif)
// ─────────────────────────────────────────────────────────────
function ShimmerBtn({ onPress, disabled, loading, children }) {
  const shimX    = useRef(new Animated.Value(-width)).current;
  const btnScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (loading) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(shimX, { toValue: -width, duration: 0,    useNativeDriver: true }),
      Animated.delay(2500),
      Animated.timing(shimX, { toValue: width,  duration: 850,  useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [loading]);

  const pi = () => Animated.spring(btnScale, { toValue: 0.96, useNativeDriver: true }).start();
  const po = () => Animated.spring(btnScale, { toValue: 1,    useNativeDriver: true }).start();

  return (
    <Animated.View style={{ transform: [{ scale: btnScale }] }}>
      <TouchableOpacity
        onPress={onPress}
        onPressIn={pi}
        onPressOut={po}
        disabled={disabled}
        activeOpacity={1}
        style={[s.btn, disabled && s.btnOff]}
      >
        {!loading && (
          <Animated.View
            pointerEvents="none"
            style={[s.shimmer, { transform: [{ translateX: shimX }, { skewX: '-18deg' }] }]}
          />
        )}
        {loading
          ? <ActivityIndicator color="#fff" size="small" />
          : <Text style={s.btnText}>{children}</Text>}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─────────────────────────────────────────────────────────────
//  Screen principal
// ─────────────────────────────────────────────────────────────
export default function LoginScreen({ navigation }) {
  const [mode,    setMode]    = useState('password');
  const [phone,   setPhone]   = useState('');
  const [password,setPassword]= useState('');
  const [code,    setCode]    = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState(null);

  const { sendOtp, verifyOtp, setUser } = useAuthStore();

  // Animations d'entrée (native et web)
  const logoAnim = useRef(new Animated.Value(0)).current;
  const cardAnim = useRef(new Animated.Value(0)).current;
  const formAnim = useRef(new Animated.Value(0)).current;

  // Orbes natifs
  const orb1Y = useRef(new Animated.Value(0)).current;
  const orb2Y = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (Platform.OS !== 'web') {
      // Orbes en boucle
      Animated.loop(Animated.sequence([
        Animated.timing(orb1Y, { toValue: -20, duration: 7000, useNativeDriver: true }),
        Animated.timing(orb1Y, { toValue: 0,   duration: 7000, useNativeDriver: true }),
      ])).start();
      Animated.loop(Animated.sequence([
        Animated.delay(1200),
        Animated.timing(orb2Y, { toValue: 16,  duration: 9000, useNativeDriver: true }),
        Animated.timing(orb2Y, { toValue: 0,   duration: 9000, useNativeDriver: true }),
      ])).start();
    }

    // Entrée logo → carte → formulaire
    Animated.stagger(220, [
      Animated.spring(logoAnim, { toValue: 1, tension: 55, friction: 9, useNativeDriver: true }),
      Animated.spring(cardAnim, { toValue: 1, tension: 50, friction: 10, useNativeDriver: true }),
      Animated.timing(formAnim, { toValue: 1, duration: 350, useNativeDriver: true }),
    ]).start();
  }, []);

  // ── Handlers ────────────────────────────────────────────────
  // Alert.alert() ne s'affiche pas sur le web (react-native-web ne l'implémente pas) :
  // on bascule sur Toast pour le web afin que les erreurs restent visibles.
  const notify = (title, message, type = 'error') => {
    if (Platform.OS === 'web') {
      Toast.show({ type, text1: title, text2: message, visibilityTime: 3500 });
    } else {
      Alert.alert(title, message);
    }
  };

  const handlePasswordLogin = async () => {
    if (phone.replace(/\D/g, '').length < 8) return notify('Numéro invalide', 'Entrez un numéro valide.');
    if (!password) return notify('Champ manquant', 'Entrez votre mot de passe.');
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
        notify('Identifiants incorrects', res?.message || 'Numéro ou mot de passe invalide.');
      }
    } catch (e) {
      notify('Erreur', e?.errors?.[0]?.message || e?.message || 'Impossible de se connecter.');
    } finally { setLoading(false); }
  };

  const handleSendOtp = async () => {
    if (phone.replace(/\D/g, '').length < 8) return notify('Numéro invalide', 'Entrez un numéro valide.');
    setLoading(true);
    try {
      const res = await sendOtp(withCountryCode(phone));
      if (res?.success) {
        setMode('otp-code');
        if (__DEV__ && res.devCode) notify('Code OTP (dev)', `Code : ${res.devCode}`, 'info');
      } else {
        notify('Erreur', res?.message || "Impossible d'envoyer le code.");
      }
    } catch (e) {
      notify('Erreur', e?.errors?.[0]?.message || e?.message || 'Une erreur est survenue.');
    } finally { setLoading(false); }
  };

  const handleVerifyOtp = async () => {
    if (code.length !== 6) return notify('Code invalide', 'Le code doit contenir 6 chiffres.');
    setLoading(true);
    try {
      const res = await verifyOtp(withCountryCode(phone), code);
      if (res?.success) {
        connectSocket();
        if (res.needsProfile) navigation.replace('ProfileSetup');
      } else {
        notify('Code incorrect', res?.message || 'Vérifiez le code reçu.');
      }
    } catch (e) {
      notify('Erreur', e?.message || 'Une erreur est survenue.');
    } finally { setLoading(false); }
  };

  const webReset = Platform.OS === 'web'
    ? { outlineStyle: 'none', backgroundColor: 'transparent', borderWidth: 0 }
    : {};
  const inp = (n) => [s.input, focused === n && s.inputFocused];

  // ── Formulaire (commun web + native) ──────────────────────
  const form = (
    <Animated.View style={{ opacity: formAnim }}>
      <Text style={s.cardTitle}>{mode === 'otp-code' ? '🔐  Vérification' : '👋  Connexion'}</Text>
      <Text style={s.cardSub}>{mode === 'otp-code' ? `Code envoyé au ${phone}` : 'Accédez à votre compte'}</Text>

      {mode !== 'otp-code' && (
        <View style={s.tabs}>
          {[{ key: 'password', label: '🔑  Mot de passe' }, { key: 'otp-phone', label: '📱  Code SMS' }].map(t => (
            <TouchableOpacity key={t.key} style={[s.tab, mode === t.key && s.tabActive]} onPress={() => { setMode(t.key); setCode(''); }} activeOpacity={0.8}>
              <Text style={[s.tabText, mode === t.key && s.tabTextActive]}>{t.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {mode === 'password' && (
        <>
          <PhoneInput value={phone} onChangeText={setPhone} containerStyle={s.phoneInput} />
          <View style={inp('pwd')}>
            <Text style={s.inputIcon}>🔒</Text>
            <TextInput style={[s.inputText, { flex: 1 }, webReset]} placeholder="Mot de passe" placeholderTextColor={MUTED} secureTextEntry={!showPwd} value={password} onChangeText={setPassword} autoCapitalize="none" onFocus={() => setFocused('pwd')} onBlur={() => setFocused(null)} />
            <TouchableOpacity onPress={() => setShowPwd(v => !v)} style={s.eyeBtn}><Text style={s.eyeIcon}>{showPwd ? '🙈' : '👁️'}</Text></TouchableOpacity>
          </View>
          {Platform.OS === 'web'
            ? <button className="axon-login-btn" onClick={loading ? undefined : handlePasswordLogin} disabled={loading} style={{ width: '100%', border: 'none', cursor: loading ? 'default' : 'pointer' }}>
                <div className="axon-btn-shimmer" />
                {loading ? '...' : 'Se connecter  →'}
              </button>
            : <ShimmerBtn onPress={handlePasswordLogin} disabled={loading} loading={loading}>Se connecter  →</ShimmerBtn>}
        </>
      )}

      {mode === 'otp-phone' && (
        <>
          <PhoneInput value={phone} onChangeText={setPhone} containerStyle={s.phoneInput} />
          {Platform.OS === 'web'
            ? <button className="axon-login-btn" onClick={loading ? undefined : handleSendOtp} disabled={loading} style={{ width: '100%', border: 'none', cursor: loading ? 'default' : 'pointer' }}>
                <div className="axon-btn-shimmer" />
                {loading ? '...' : 'Envoyer le code SMS  →'}
              </button>
            : <ShimmerBtn onPress={handleSendOtp} disabled={loading} loading={loading}>Envoyer le code SMS  →</ShimmerBtn>}
        </>
      )}

      {mode === 'otp-code' && (
        <>
          <View style={[inp('code'), { justifyContent: 'center' }]}>
            <TextInput style={[s.inputText, s.codeInput, webReset]} placeholder="• • • • • •" placeholderTextColor={MUTED} keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} autoFocus onFocus={() => setFocused('code')} onBlur={() => setFocused(null)} />
          </View>
          {Platform.OS === 'web'
            ? <button className="axon-login-btn" onClick={loading ? undefined : handleVerifyOtp} disabled={loading} style={{ width: '100%', border: 'none', cursor: loading ? 'default' : 'pointer' }}>
                <div className="axon-btn-shimmer" />
                {loading ? '...' : 'Valider le code  →'}
              </button>
            : <ShimmerBtn onPress={handleVerifyOtp} disabled={loading} loading={loading}>Valider le code  →</ShimmerBtn>}
          <TouchableOpacity style={s.ghost} onPress={() => { setMode('otp-phone'); setCode(''); }}>
            <Text style={s.ghostText}>← Changer de numéro</Text>
          </TouchableOpacity>
        </>
      )}
    </Animated.View>
  );

  // ── WEB ─────────────────────────────────────────────────────
  if (Platform.OS === 'web') {
    return (
      <>
        <style>{`
          ${WEB_ANIMATED_CSS}
          ${LOGIN_CSS}
          .axon-login-btn {
            display:flex; align-items:center; justify-content:center;
            position:relative; overflow:hidden;
            background:${ACCENT}; color:#fff; border-radius:14px;
            padding:14px; font-size:15px; font-weight:800; letter-spacing:0.4px;
            width:100%; margin-top:6px;
            box-shadow:0 6px 18px ${ACCENT}55;
            transition:transform .15s,box-shadow .15s;
          }
          .axon-login-btn:hover  { transform:scale(0.98); box-shadow:0 4px 10px ${ACCENT}44; }
          .axon-login-btn:active { transform:scale(0.95); }
          .axon-login-btn:disabled { opacity:.55; box-shadow:none; }
        `}</style>

        <WebAnimatedBg rings ringsTop="13%" />
        <div style={{
          minHeight: '100vh', display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          background: 'transparent', padding: '24px 16px', boxSizing: 'border-box',
          position: 'relative',
        }}>
          <div style={{ width: '100%', maxWidth: 350, position: 'relative', zIndex: 1 }}>

              {/* Logo */}
              <div className="axon-logo-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 18, marginTop: 0 }}>
                <Image source={require('../../assets/logo.png')} style={{ width: 148, height: 64, borderRadius: 10 }} resizeMode="contain" />
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 7 }}>
                  <span style={{ fontSize: 16 }}>🇳🇪</span>
                  <p style={{ color: MUTED, fontSize: 11, margin: 0, letterSpacing: '1.8px', textTransform: 'uppercase' }}>Niamey, Niger</p>
                </div>
              </div>

              {/* Carte */}
              <div className="axon-card-in" style={{
                background: CARD, borderRadius: 16, padding: '16px 18px',
                border: `1.5px solid ${BORDER2}`, marginBottom: 12,
                boxShadow: '0 14px 40px #00000070',
                position: 'relative', overflow: 'hidden',
              }}>
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1.5, background: `${ACCENT}35` }} />
                <div className="axon-form-in">{form}</div>
              </div>

              {/* Inscription */}
              {mode !== 'otp-code' && (
                <div className="axon-form-in" style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10, gap: 10 }}>
                    <div style={{ flex: 1, height: 1, background: BORDER2 }} />
                    <span style={{ color: MUTED, fontSize: 11, whiteSpace: 'nowrap' }}>Nouveau sur la plateforme ?</span>
                    <div style={{ flex: 1, height: 1, background: BORDER2 }} />
                  </div>
                  <button onClick={() => navigation.navigate('Register')} style={{
                    display: 'block', width: '100%', border: `1.5px solid ${BORDER2}`,
                    borderRadius: 14, padding: '12px', background: CARD,
                    color: FG, fontSize: 14, fontWeight: 600, cursor: 'pointer',
                  }}>
                    ✨  Créer un compte
                  </button>
                </div>
              )}

              <p style={{ color: '#252540', fontSize: 11, textAlign: 'center', marginTop: 12 }}>🇳🇪 Axon Link Drive • Niamey, Niger</p>

          </div>
        </div>
      </>
    );
  }

  // ── NATIVE ───────────────────────────────────────────────────
  return (
    <SafeAreaView style={s.safe}>
      <StatusBar style="light" />

      {/* Orbes */}
      <Animated.View style={[s.orb1, { transform: [{ translateY: orb1Y }] }]} />
      <Animated.View style={[s.orb2, { transform: [{ translateY: orb2Y }] }]} />

      {/* Particules (6, légères) */}
      {NATIVE_PARTICLES.map((p, i) => <NativeParticle key={i} {...p} />)}

      {/* Anneaux pulsants (autour du logo) */}
      <View style={s.ringAnchor} pointerEvents="none">
        <NativePulseRing delay={0}    />
        <NativePulseRing delay={600}  />
        <NativePulseRing delay={1200} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>

          {/* Logo */}
          <Animated.View style={[s.logoWrap, {
            opacity: logoAnim,
            transform: [{ scale: logoAnim.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1] }) },
                        { translateY: logoAnim.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }],
          }]}>
            <Image source={require('../../assets/logo.png')} style={s.logo} resizeMode="contain" />
            <Text style={s.tagline}>Négociez votre course à Niamey</Text>
          </Animated.View>

          {/* Carte */}
          <Animated.View style={[s.card, {
            opacity: cardAnim,
            transform: [{ translateY: cardAnim.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }],
          }]}>
            <View style={s.cardGlow} pointerEvents="none" />
            {form}
          </Animated.View>

          {/* Inscription */}
          {mode !== 'otp-code' && (
            <Animated.View style={[s.footer, { opacity: formAnim }]}>
              <View style={s.sep}>
                <View style={s.sepLine} />
                <Text style={s.sepText}>Nouveau sur la plateforme ?</Text>
                <View style={s.sepLine} />
              </View>
              <TouchableOpacity style={s.registerBtn} onPress={() => navigation.navigate('Register')} activeOpacity={0.85}>
                <Text style={s.registerBtnText}>✨  Créer un compte</Text>
              </TouchableOpacity>
            </Animated.View>
          )}

          <Text style={s.version}>Axon Link Drive • Niamey, Niger</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: BG },
  scroll: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 40 },

  orb1: { position: 'absolute', width: 380, height: 380, borderRadius: 190, backgroundColor: `${ACCENT}0E`, top: -100, right: -100 },
  orb2: { position: 'absolute', width: 260, height: 260, borderRadius: 130, backgroundColor: '#3B8BD40A', bottom: 60, left: -80 },

  ringAnchor: { position: 'absolute', top: 130, left: width / 2, alignItems: 'center', justifyContent: 'center' },

  logoWrap: { alignItems: 'center', marginBottom: 28, marginTop: 8 },
  logo:     { width: width * 0.72, height: 118 },
  tagline:  { color: MUTED, fontSize: f(14), marginTop: 10, letterSpacing: 1.1 },

  card: {
    backgroundColor: CARD, borderRadius: 28, padding: 24,
    borderWidth: 1.5, borderColor: BORDER2, marginBottom: 22, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.55, shadowRadius: 28, elevation: 16,
  },
  cardGlow: { position: 'absolute', top: 0, left: 0, right: 0, height: 1.5, backgroundColor: `${ACCENT}35` },
  cardTitle: { color: FG,   fontSize: 20, fontWeight: '800', marginBottom: 3 },
  cardSub:   { color: MUTED, fontSize: 13, marginBottom: 16 },

  tabs: { flexDirection: 'row', backgroundColor: CARD2, borderRadius: 12, padding: 3, marginBottom: 16, borderWidth: 1, borderColor: '#1A1A2E' },
  tab:           { flex: 1, paddingVertical: Platform.OS === 'web' ? 10 : 13, alignItems: 'center', borderRadius: 10 },
  tabActive:     { backgroundColor: ACCENT },
  tabText:       { color: MUTED, fontSize: 14, fontWeight: '600' },
  tabTextActive: { color: '#fff', fontSize: 14, fontWeight: '700' },

  phoneInput: { marginBottom: 12 },
  input: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: CARD2,
    borderRadius: 14, borderWidth: 1.5, borderColor: BORDER2,
    paddingHorizontal: 14, paddingVertical: Platform.OS === 'web' ? 12 : 16,
    minHeight: Platform.OS === 'web' ? 48 : 60, marginBottom: 12,
  },
  inputFocused: { borderColor: ACCENT, backgroundColor: `${ACCENT}0C` },
  inputIcon:    { fontSize: 17, marginRight: 10 },
  inputText:    { color: FG, fontSize: 15, flex: 1 },
  eyeBtn:       { padding: 4 },
  eyeIcon:      { fontSize: 17 },
  codeInput:    { fontSize: 26, letterSpacing: 14, textAlign: 'center', flex: 1 },

  btn: {
    backgroundColor: ACCENT, borderRadius: 14,
    paddingVertical: Platform.OS === 'web' ? 13 : 18,
    alignItems: 'center', marginTop: 6, overflow: 'hidden',
    shadowColor: ACCENT, shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.45, shadowRadius: 14, elevation: 8,
  },
  btnOff:  { opacity: 0.55, shadowOpacity: 0 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '800', letterSpacing: 0.4 },
  shimmer: { position: 'absolute', top: 0, bottom: 0, width: 60, backgroundColor: 'rgba(255,255,255,0.18)' },

  ghost:     { alignItems: 'center', paddingVertical: 12, marginTop: 2 },
  ghostText: { color: MUTED, fontSize: 13 },

  footer:  { marginBottom: 8 },
  sep:     { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  sepLine: { flex: 1, height: 1, backgroundColor: BORDER2 },
  sepText: { color: MUTED, fontSize: 12, paddingHorizontal: 10, textAlign: 'center' },

  registerBtn:     { borderWidth: 1.5, borderColor: BORDER2, borderRadius: 14, paddingVertical: Platform.OS === 'web' ? 13 : 16, alignItems: 'center', backgroundColor: CARD },
  registerBtnText: { color: FG, fontSize: 14, fontWeight: '600' },

  version: { color: '#252540', fontSize: 11, textAlign: 'center', marginTop: 16 },
});
