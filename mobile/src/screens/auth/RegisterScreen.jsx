import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Alert, ActivityIndicator, Image, Platform,
  KeyboardAvoidingView,
} from 'react-native';
import Toast from 'react-native-toast-message';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../../store/auth.store';
import { connectSocket } from '../../services/socket.service';
import apiClient from '../../api/client';
import { f } from '../../theme/fonts';
import PhoneInput, { withCountryCode } from '../../components/PhoneInput';
import { WebAnimatedBg, WEB_ANIMATED_CSS } from '../../components/WebAnimatedBg';

const C = {
  bg:      '#08080F',
  card:    '#0F0F1C',
  card2:   '#141425',
  accent:  '#E8593C',
  fg:      '#F0F0FA',
  muted:   '#5A5A72',
  border:  '#1A1A2E',
  border2: '#252540',
  success: '#22C55E',
};

const VEHICLE_TYPES = [
  { key: 'MOTO',     label: 'Moto',     emoji: '🏍️' },
  { key: 'TRICYCLE', label: 'Tricycle', emoji: '🛺' },
  { key: 'SEDAN',    label: 'Berline',  emoji: '🚗' },
  { key: 'SUV',      label: 'SUV',      emoji: '🚙' },
  { key: 'MINIVAN',  label: 'Minivan',  emoji: '🚐' },
];

const LICENSE_TYPES = ['A (Moto)', 'B (Voiture)', 'C (Camion)', 'D (Bus)', 'E (Remorque)'];

function Field({ label, required, children }) {
  return (
    <View style={s.fieldWrap}>
      <Text style={s.label}>
        {label}{required && <Text style={{ color: C.accent }}> *</Text>}
      </Text>
      {children}
    </View>
  );
}

const webInputReset = Platform.OS === 'web'
  ? { outlineStyle: 'none', backgroundColor: 'transparent', borderWidth: 0, borderStyle: 'none' }
  : {};

function Input({ value, onChangeText, placeholder, keyboard, secure, capitalize, ...rest }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[s.inputBox, focused && s.inputFocused]}>
      <TextInput
        style={[s.inputText, webInputReset]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.muted}
        keyboardType={keyboard || 'default'}
        secureTextEntry={secure}
        autoCapitalize={capitalize || 'none'}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...rest}
      />
    </View>
  );
}

// Sur web : ouvre un <input type="file"> natif
function pickImageWeb(setter) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (file) setter({ uri: URL.createObjectURL(file), type: 'image' });
  };
  input.click();
}

// Sur natif : Alert avec choix camera / galerie
async function pickNative(setter) {
  const camPerm = await ImagePicker.requestCameraPermissionsAsync();
  const galPerm = await ImagePicker.requestMediaLibraryPermissionsAsync();

  Alert.alert(
    'Ajouter un document',
    'Choisissez la source',
    [
      {
        text: '📷 Prendre en photo',
        onPress: async () => {
          if (camPerm.status !== 'granted') {
            return Alert.alert('Permission refusée', "Autorisez l'accès à l'appareil photo.");
          }
          const result = await ImagePicker.launchCameraAsync({ allowsEditing: true, quality: 0.7, base64: false });
          if (!result.canceled) setter({ uri: result.assets[0].uri, type: 'image' });
        },
      },
      {
        text: '🖼️ Galerie',
        onPress: async () => {
          if (galPerm.status !== 'granted') {
            return Alert.alert('Permission refusée', "Autorisez l'accès à la galerie.");
          }
          const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: false, quality: 0.7, base64: false });
          if (!result.canceled) setter({ uri: result.assets[0].uri, type: 'image' });
        },
      },
      { text: 'Annuler', style: 'cancel' },
    ],
    { cancelable: true }
  );
}

function pickDocument(setter) {
  if (Platform.OS === 'web') { pickImageWeb(setter); return; }
  pickNative(setter);
}

function pickPhoto(setter) {
  if (Platform.OS === 'web') { pickImageWeb(setter); return; }
  pickNative(setter);
}

function UploadBox({ value, onPress, icon, title, subtitle }) {
  return (
    <TouchableOpacity style={s.uploadBtn} onPress={onPress} activeOpacity={0.8}>
      {value?.uri ? (
        <View>
          <Image source={{ uri: value.uri }} style={s.uploadPreview} />
          <View style={s.uploadOverlay}>
            <Text style={s.uploadOverlayText}>✏️ Modifier</Text>
          </View>
        </View>
      ) : (
        <View style={s.uploadPlaceholder}>
          <View style={s.uploadIconWrap}>
            <Text style={{ fontSize: f(34) }}>{icon}</Text>
          </View>
          <Text style={s.uploadTitle}>{title}</Text>
          <Text style={s.uploadSub}>{subtitle}</Text>
          <View style={s.uploadActions}>
            <View style={s.uploadActionChip}>
              <Text style={s.uploadActionText}>📷 Photo</Text>
            </View>
            <View style={s.uploadActionChip}>
              <Text style={s.uploadActionText}>🖼️ Galerie</Text>
            </View>
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function RegisterScreen({ navigation }) {
  const { setUser } = useAuthStore();

  const [firstName, setFirstName] = useState('');
  const [lastName,  setLastName]  = useState('');
  const [phone,     setPhone]     = useState('');
  const [email,     setEmail]     = useState('');
  const [password,  setPassword]  = useState('');
  const [confirm,   setConfirm]   = useState('');
  const [role,      setRole]      = useState('PASSENGER');

  const [licenseType,  setLicenseType]  = useState('');
  const [licenseDoc,   setLicenseDoc]   = useState(null);
  const [vehicle, setVehicle] = useState({
    type: 'SEDAN', brand: '', model: '', plateNumber: '', color: '', year: '', photo: null,
  });

  const [loading,      setLoading]      = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [pwdFocused,   setPwdFocused]   = useState(false);
  const [cfmFocused,   setCfmFocused]   = useState(false);
  const [inlineError,  setInlineError]  = useState('');

  const vSet = (key, val) => setVehicle(prev => ({ ...prev, [key]: val }));

  const validate = () => {
    if (!firstName.trim())  return 'Le prénom est requis.';
    if (!lastName.trim())   return 'Le nom est requis.';
    if (phone.replace(/\D/g, '').length < 8) return 'Numéro de téléphone invalide.';
    if (password.length < 8) return 'Mot de passe trop court (min. 8 caractères).';
    if (password !== confirm) return 'Les mots de passe ne correspondent pas.';
    if (role === 'DRIVER') {
      if (!licenseType)            return 'Sélectionnez le type de permis.';
      if (!vehicle.brand.trim())   return 'La marque du véhicule est requise.';
      if (!vehicle.model.trim())   return 'Le modèle du véhicule est requis.';
      if (!vehicle.plateNumber.trim()) return "La plaque d'immatriculation est requise.";
      if (!vehicle.color.trim())   return 'La couleur du véhicule est requise.';
      if (!vehicle.year.trim())    return "L'année du véhicule est requise.";
    }
    return null;
  };

  const showErr = (msg) => {
    setInlineError(msg);
    if (Platform.OS !== 'web') Alert.alert('Champ manquant', msg);
    Toast.show({ type: 'error', text1: msg, visibilityTime: 4000 });
  };

  const handleRegister = async () => {
    setInlineError('');
    const err = validate();
    if (err) return showErr(err);
    setLoading(true);
    try {
      const payload = {
        firstName: firstName.trim(),
        lastName:  lastName.trim(),
        phone:     withCountryCode(phone),
        email:     email.trim() || undefined,
        password,
        role,
        ...(role === 'DRIVER' && {
          licenseType,
          licensePhoto: licenseDoc?.uri || undefined,
          vehicle: {
            type:        vehicle.type,
            brand:       vehicle.brand.trim(),
            model:       vehicle.model.trim(),
            plateNumber: vehicle.plateNumber.trim().toUpperCase(),
            color:       vehicle.color.trim(),
            year:        parseInt(vehicle.year.trim(), 10),
            photo:       vehicle.photo?.uri || undefined,
          },
        }),
      };
      const res = await apiClient.post('/auth/signup', payload);
      if (res.success) {
        if (__DEV__ && res.devCode) {
          Alert.alert('Code OTP (dev)', `Code : ${res.devCode}`);
        }
        Toast.show({
          type: 'success',
          text1: 'Compte créé avec succès ! 🎉',
          text2: `Bienvenue, ${firstName} !`,
          visibilityTime: 3000,
        });
        await AsyncStorage.setItem('auth_token', res.token);
        await AsyncStorage.setItem('user_data', JSON.stringify(res.user));
        setUser(res.user);
        connectSocket();
      } else {
        const msg = res.message || 'Impossible de créer le compte.';
        setInlineError(msg);
        Toast.show({ type: 'error', text1: msg, visibilityTime: 4000 });
        if (Platform.OS !== 'web') Alert.alert('Erreur', msg);
      }
    } catch (e) {
      const msg = e?.message || 'Impossible de créer le compte.';
      setInlineError(msg);
      Toast.show({ type: 'error', text1: msg, visibilityTime: 4000 });
      if (Platform.OS !== 'web') Alert.alert('Erreur', msg);
    } finally { setLoading(false); }
  };

  const body = (
    <>
      {/* En-tête */}
      <TouchableOpacity onPress={() => navigation.goBack()} style={s.back}>
        <Text style={s.backText}>← Retour</Text>
      </TouchableOpacity>
      <Text style={s.pageTitle}>Créer un compte</Text>
      <Text style={s.pageSubtitle}>Rejoignez la plateforme de négoce</Text>

      {/* Erreur inline (visible sur web ET natif) */}
      {!!inlineError && (
        <View style={s.errorBanner}>
          <Text style={s.errorBannerText}>⚠️  {inlineError}</Text>
        </View>
      )}

      {/* ── Type de compte ── */}
      <Text style={s.sectionTitle}>Je suis…</Text>
      <View style={s.roleRow}>
        {[
          { key: 'PASSENGER', label: 'Client',    emoji: '🧍', desc: 'Je cherche des courses' },
          { key: 'DRIVER',    label: 'Chauffeur', emoji: '🚗', desc: 'Je propose des courses' },
        ].map(r => (
          <TouchableOpacity
            key={r.key}
            style={[s.roleCard, role === r.key && s.roleCardSel]}
            onPress={() => setRole(r.key)}
            activeOpacity={0.8}
          >
            <Text style={s.roleEmoji}>{r.emoji}</Text>
            <Text style={[s.roleLabel, role === r.key && { color: C.accent }]}>{r.label}</Text>
            <Text style={s.roleDesc}>{r.desc}</Text>
            {role === r.key && <View style={s.roleDot} />}
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Infos personnelles ── */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Informations personnelles</Text>
        <Field label="Prénom" required>
          <Input value={firstName} onChangeText={setFirstName} placeholder="Ex : Mamane" capitalize="words" />
        </Field>
        <Field label="Nom" required>
          <Input value={lastName} onChangeText={setLastName} placeholder="Ex : Harouna" capitalize="words" />
        </Field>
        <Field label="Numéro de téléphone" required>
          <PhoneInput value={phone} onChangeText={setPhone} bgColor="#0F0F1C" />
        </Field>
        <Field label="Email (optionnel)">
          <Input value={email} onChangeText={setEmail} placeholder="votre@email.com" keyboard="email-address" />
        </Field>
      </View>

      {/* ── Sécurité ── */}
      <View style={s.section}>
        <Text style={s.sectionTitle}>Sécurité</Text>
        <Field label="Mot de passe" required>
          <View style={[s.inputBox, pwdFocused && s.inputFocused]}>
            <TextInput
              style={[s.inputText, { flex: 1 }, webInputReset]}
              value={password}
              onChangeText={setPassword}
              placeholder="Min. 8 caractères"
              placeholderTextColor={C.muted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              onFocus={() => setPwdFocused(true)}
              onBlur={() => setPwdFocused(false)}
            />
            <TouchableOpacity onPress={() => setShowPassword(v => !v)} style={s.eyeBtn}>
              <Text style={{ fontSize: f(18) }}>{showPassword ? '🙈' : '👁️'}</Text>
            </TouchableOpacity>
          </View>
        </Field>
        <Field label="Confirmer le mot de passe" required>
          <View style={[s.inputBox, cfmFocused && s.inputFocused]}>
            <TextInput
              style={[s.inputText, { flex: 1 }, webInputReset]}
              value={confirm}
              onChangeText={setConfirm}
              placeholder="Répétez le mot de passe"
              placeholderTextColor={C.muted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              onFocus={() => setCfmFocused(true)}
              onBlur={() => setCfmFocused(false)}
            />
            {confirm.length > 0 && (
              <Text style={{ fontSize: f(18), marginLeft: 8 }}>
                {confirm === password ? '✅' : '❌'}
              </Text>
            )}
          </View>
          {confirm.length > 0 && confirm !== password && (
            <Text style={s.pwdError}>Les mots de passe ne correspondent pas</Text>
          )}
        </Field>
      </View>

      {/* ── Section chauffeur ── */}
      {role === 'DRIVER' && (
        <>
          {/* Permis */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Permis de conduire</Text>

            <Field label="Type de permis" required>
              <View style={s.chipsWrap}>
                {LICENSE_TYPES.map(lt => (
                  <TouchableOpacity
                    key={lt}
                    style={[s.chip, licenseType === lt && s.chipSel]}
                    onPress={() => setLicenseType(lt)}
                    activeOpacity={0.7}
                  >
                    <Text style={[s.chipText, licenseType === lt && s.chipTextSel]}>{lt}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Field>

            <Field label="Document du permis">
              <UploadBox
                value={licenseDoc}
                onPress={() => pickDocument(setLicenseDoc)}
                icon="📄"
                title="Ajouter le permis"
                subtitle="Photo recto/verso ou scan"
              />
            </Field>
          </View>

          {/* Véhicule */}
          <View style={s.section}>
            <Text style={s.sectionTitle}>Informations du véhicule</Text>

            <Field label="Type de véhicule" required>
              <View style={s.vTypeRow}>
                {VEHICLE_TYPES.map(vt => (
                  <TouchableOpacity
                    key={vt.key}
                    style={[s.vTypeCard, vehicle.type === vt.key && s.vTypeCardSel]}
                    onPress={() => vSet('type', vt.key)}
                    activeOpacity={0.8}
                  >
                    <Text style={{ fontSize: f(22) }}>{vt.emoji}</Text>
                    <Text style={[s.vTypeLabel, vehicle.type === vt.key && { color: C.accent }]}>
                      {vt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </Field>

            {[
              { key: 'brand',       label: 'Marque',          placeholder: 'Toyota, Nissan…', required: true, capitalize: 'words' },
              { key: 'model',       label: 'Modèle',          placeholder: 'Corolla, Micra…', required: true, capitalize: 'words' },
              { key: 'color',       label: 'Couleur',         placeholder: 'Blanc, Gris…',    required: true, capitalize: 'words' },
              { key: 'plateNumber', label: 'Immatriculation', placeholder: 'NE 1234 A',        required: true, capitalize: 'characters' },
              { key: 'year',        label: 'Année',           placeholder: '2018',             required: true, keyboard: 'numeric' },
            ].map(fld => (
              <Field key={fld.key} label={fld.label} required={fld.required}>
                <Input
                  value={vehicle[fld.key]}
                  onChangeText={v => vSet(fld.key, v)}
                  placeholder={fld.placeholder}
                  keyboard={fld.keyboard}
                  capitalize={fld.capitalize}
                />
              </Field>
            ))}

            <Field label="Photo du véhicule">
              <UploadBox
                value={vehicle.photo}
                onPress={() => pickPhoto(v => vSet('photo', v))}
                icon="🚗"
                title="Ajouter une photo"
                subtitle="Photo du véhicule (optionnel)"
              />
            </Field>
          </View>
        </>
      )}

      {/* ── Bouton ── */}
      <TouchableOpacity
        style={[s.btn, loading && s.btnDisabled]}
        onPress={handleRegister}
        disabled={loading}
        activeOpacity={0.8}
      >
        {loading
          ? <ActivityIndicator color="#fff" />
          : <Text style={s.btnText}>
              {role === 'DRIVER' ? '🚗 Créer mon compte chauffeur' : '✅ Créer mon compte'}
            </Text>
        }
      </TouchableOpacity>

      <TouchableOpacity style={s.loginLink} onPress={() => navigation.goBack()}>
        <Text style={s.loginLinkText}>
          Déjà un compte ? <Text style={{ color: C.accent }}>Se connecter</Text>
        </Text>
      </TouchableOpacity>
    </>
  );

  if (Platform.OS === 'web') {
    return (
      <>
        <style>{`
          ${WEB_ANIMATED_CSS}
          .reg-input-box input { font-size:15px !important; outline:none; background:transparent; border:none; }
        `}</style>
        <WebAnimatedBg />
        <div style={{
          height: '100vh', overflowY: 'auto', background: 'transparent',
          boxSizing: 'border-box', position: 'relative', zIndex: 1,
        }}>
          <div style={{
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            padding: '24px 16px 60px', boxSizing: 'border-box', minHeight: '100%',
          }}>
            <div style={{ width: '100%', maxWidth: 480 }}>
              {body}
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'android' ? 0 : 0}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={s.content}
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
  safe:    { flex: 1, backgroundColor: C.bg },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 60 },

  back:     { marginBottom: 16 },
  backText: { color: C.muted, fontSize: f(18), fontWeight: '600' },

  pageTitle:    { color: C.fg,   fontSize: f(36), fontWeight: '900', marginBottom: 6 },
  pageSubtitle: { color: C.muted, fontSize: f(17), marginBottom: 30 },

  section:      { marginBottom: 8 },
  sectionTitle: {
    color: C.fg, fontSize: f(20), fontWeight: '700', marginBottom: 18, marginTop: 10,
    paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: C.border2,
  },

  /* Bannière d'erreur */
  errorBanner: {
    backgroundColor: `${C.accent}18`,
    borderWidth: 1,
    borderColor: `${C.accent}40`,
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginBottom: 22,
  },
  errorBannerText: { color: C.accent, fontSize: f(16), fontWeight: '600' },

  /* Rôle */
  roleRow:     { flexDirection: 'row', gap: 14, marginBottom: 28 },
  roleCard:    {
    flex: 1, backgroundColor: C.card, borderRadius: 20, padding: 20,
    alignItems: 'center', borderWidth: 2, borderColor: C.border2, position: 'relative',
  },
  roleCardSel: { borderColor: C.accent, backgroundColor: `${C.accent}10` },
  roleEmoji:   { fontSize: f(38), marginBottom: 8 },
  roleLabel:   { color: C.muted, fontWeight: '700', fontSize: f(18) },
  roleDesc:    { color: C.muted, fontSize: f(14), marginTop: 4, textAlign: 'center', opacity: 0.7 },
  roleDot:     { position: 'absolute', top: 12, right: 12, width: 12, height: 12, borderRadius: 6, backgroundColor: C.accent },

  /* Champs */
  fieldWrap:    { marginBottom: 20 },
  label:        { color: C.muted, fontSize: f(14), fontWeight: '700', marginBottom: 9, textTransform: 'uppercase', letterSpacing: 0.8 },
  inputBox:     {
    backgroundColor: C.card, borderRadius: 16, borderWidth: 1.5, borderColor: C.border2,
    paddingHorizontal: 18, paddingVertical: 18, minHeight: 64,
    flexDirection: 'row', alignItems: 'center',
  },
  inputFocused: { borderColor: C.accent, backgroundColor: `${C.accent}06` },
  inputText:    { color: C.fg, fontSize: f(18), flex: 1, minHeight: 28 },
  eyeBtn:       { padding: 6 },
  pwdError:     { color: C.accent, fontSize: f(14), marginTop: 6 },

  /* Chips permis */
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  chip: {
    paddingHorizontal: 20, paddingVertical: 12, borderRadius: 24,
    borderWidth: 1.5, borderColor: C.border2, backgroundColor: C.card,
  },
  chipSel:     { borderColor: C.accent, backgroundColor: `${C.accent}18` },
  chipText:    { color: C.muted, fontSize: f(16), fontWeight: '600' },
  chipTextSel: { color: C.accent, fontWeight: '800' },

  /* Types véhicule */
  vTypeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  vTypeCard: {
    backgroundColor: C.card, borderRadius: 16, paddingVertical: 16, paddingHorizontal: 10,
    alignItems: 'center', borderWidth: 1.5, borderColor: C.border2,
    minWidth: 72, flex: 1,
  },
  vTypeCardSel: { borderColor: C.accent, backgroundColor: `${C.accent}12` },
  vTypeLabel:   { color: C.muted, fontSize: f(14), marginTop: 6, fontWeight: '700', textAlign: 'center' },

  /* Upload */
  uploadBtn: {
    borderRadius: 16, borderWidth: 1.5, borderColor: C.border2,
    overflow: 'hidden', marginTop: 4,
    backgroundColor: C.card,
  },
  uploadPlaceholder: { padding: 28, alignItems: 'center' },
  uploadIconWrap:    {
    width: 72, height: 72, borderRadius: 22,
    backgroundColor: `${C.accent}12`, alignItems: 'center', justifyContent: 'center',
    marginBottom: 12,
  },
  uploadTitle:      { color: C.fg,   fontSize: f(17), fontWeight: '700', marginBottom: 5 },
  uploadSub:        { color: C.muted, fontSize: f(15), marginBottom: 14 },
  uploadActions:    { flexDirection: 'row', gap: 10 },
  uploadActionChip: {
    backgroundColor: C.card2, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8,
    borderWidth: 1, borderColor: C.border2,
  },
  uploadActionText:  { color: C.muted, fontSize: f(14), fontWeight: '600' },
  uploadPreview:     { width: '100%', height: 220, resizeMode: 'cover' },
  uploadOverlay:     {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(8,8,15,0.65)', paddingVertical: 10, alignItems: 'center',
  },
  uploadOverlayText: { color: C.fg, fontSize: f(15), fontWeight: '700' },

  /* Bouton */
  btn:         {
    backgroundColor: C.accent, borderRadius: 18, paddingVertical: 22,
    alignItems: 'center', marginTop: 28, marginBottom: 16,
    shadowColor: C.accent, shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35, shadowRadius: 10, elevation: 6,
  },
  btnDisabled: { opacity: 0.55, shadowOpacity: 0 },
  btnText:     { color: '#fff', fontSize: f(20), fontWeight: '800' },

  loginLink:     { alignItems: 'center', paddingVertical: 10, marginBottom: 24 },
  loginLinkText: { color: C.muted, fontSize: f(17) },
});
