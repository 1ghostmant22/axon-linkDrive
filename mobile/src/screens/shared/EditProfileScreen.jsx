import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator, Platform } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/auth.store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const VEHICLE_TYPES = ['MOTO', 'TRICYCLE', 'SEDAN', 'SUV', 'MINIVAN'];
const VEHICLE_LABELS = { MOTO: 'Moto', TRICYCLE: 'Tricycle (Kéké)', SEDAN: 'Berline', SUV: 'SUV / 4x4', MINIVAN: 'Minivan' };

const Field = ({ label, value, onChangeText, placeholder, keyboardType, editable = true }) => (
  <View style={{ marginBottom: 14 }}>
    <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 6 }}>{label}</Text>
    <TextInput
      style={{
        backgroundColor: '#1A1A2E', borderRadius: 12, padding: 14,
        color: editable ? 'white' : '#8A8A9A', fontSize: f(14),
        borderWidth: 1, borderColor: '#2D2D4E',
      }}
      placeholder={placeholder}
      placeholderTextColor="#8A8A9A"
      value={value}
      onChangeText={onChangeText}
      keyboardType={keyboardType}
      editable={editable}
    />
  </View>
);

export default function EditProfileScreen({ navigation }) {
  const { user, setUser } = useAuthStore();
  const isDriver = user?.role === 'DRIVER';

  const [name, setName]   = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  // Véhicule (chauffeur)
  const [vType, setVType]   = useState('SEDAN');
  const [vBrand, setVBrand] = useState('');
  const [vModel, setVModel] = useState('');
  const [vPlate, setVPlate] = useState('');
  const [vColor, setVColor] = useState('');
  const [vYear, setVYear]   = useState('');

  useEffect(() => {
    apiClient.get('/users/me').then(res => {
      if (res.success) {
        const u = res.data;
        setName(u.name || '');
        setEmail(u.email || '');
        if (u.vehicle) {
          setVType(u.vehicle.type || 'SEDAN');
          setVBrand(u.vehicle.brand || '');
          setVModel(u.vehicle.model || '');
          setVPlate(u.vehicle.plateNumber || '');
          setVColor(u.vehicle.color || '');
          setVYear(u.vehicle.year?.toString() || '');
        }
      }
    }).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!name.trim()) return Alert.alert('Erreur', 'Le nom est requis');
    setSaving(true);
    try {
      const profileRes = await apiClient.patch('/users/me', { name: name.trim(), email: email.trim() });
      if (profileRes.success) {
        const updatedUser = { ...user, name: name.trim(), email: email.trim() };
        setUser(updatedUser);
        await AsyncStorage.setItem('user_data', JSON.stringify(updatedUser));
      }

      if (isDriver && vBrand && vPlate) {
        await apiClient.put('/users/me/vehicle', {
          type: vType, brand: vBrand.trim(), model: vModel.trim(),
          plateNumber: vPlate.trim(), color: vColor.trim(), year: parseInt(vYear, 10) || undefined,
        });
      }

      Alert.alert('Succès ✅', 'Profil mis à jour', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (err) {
      Alert.alert('Erreur', err.message || 'Échec de la mise à jour');
    } finally { setSaving(false); }
  };

  if (loading) {
    return (
      <ScreenLayout navigation={navigation} title="Modifier le profil" bgColor="#1A1A2E">
        <ActivityIndicator color="#E8593C" size="large" />
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout navigation={navigation} title="Modifier le profil" bgColor="#1A1A2E">
      <ScrollView style={Platform.OS !== 'web' ? { flex: 1 } : undefined} contentContainerStyle={{ padding: 20 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 8 }}>
          <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>← Retour</Text>
        </TouchableOpacity>
        <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 20 }}>Modifier le profil</Text>

        {/* Infos personnelles */}
        <View style={{ backgroundColor: '#2D2D4E', borderRadius: 20, padding: 20, marginBottom: 16 }}>
          <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15), marginBottom: 16 }}>Informations personnelles</Text>
          <Field label="Téléphone" value={user?.phone} editable={false} />
          <Field label="Nom complet" value={name} onChangeText={setName} placeholder="Votre nom" />
          <Field label="Email (optionnel)" value={email} onChangeText={setEmail} placeholder="email@exemple.com" keyboardType="email-address" />
        </View>

        {/* Véhicule (chauffeur) */}
        {isDriver && (
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 20, padding: 20, marginBottom: 16 }}>
            <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15), marginBottom: 16 }}>🚗 Mon véhicule</Text>

            <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 8 }}>Type de véhicule</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {VEHICLE_TYPES.map(t => (
                <TouchableOpacity
                  key={t}
                  onPress={() => setVType(t)}
                  style={{
                    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12,
                    backgroundColor: vType === t ? '#E8593C20' : '#1A1A2E',
                    borderWidth: 1, borderColor: vType === t ? '#E8593C' : '#2D2D4E',
                  }}
                >
                  <Text style={{ color: vType === t ? '#E8593C' : '#8A8A9A', fontSize: f(12), fontWeight: '500' }}>
                    {VEHICLE_LABELS[t]}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Field label="Marque" value={vBrand} onChangeText={setVBrand} placeholder="Ex: Toyota" />
            <Field label="Modèle" value={vModel} onChangeText={setVModel} placeholder="Ex: Corolla" />
            <Field label="Numéro de plaque" value={vPlate} onChangeText={setVPlate} placeholder="Ex: NE 1234 AA" />
            <Field label="Couleur" value={vColor} onChangeText={setVColor} placeholder="Ex: Blanc" />
            <Field label="Année" value={vYear} onChangeText={setVYear} placeholder="Ex: 2020" keyboardType="numeric" />
          </View>
        )}

        {/* Bouton sauvegarder */}
        <TouchableOpacity
          onPress={handleSave}
          disabled={saving}
          style={{
            backgroundColor: '#E8593C', borderRadius: 18, paddingVertical: 16,
            alignItems: 'center', marginBottom: 40, opacity: saving ? 0.6 : 1,
          }}
        >
          <Text style={{ color: 'white', fontSize: f(16), fontWeight: 'bold' }}>
            {saving ? 'Enregistrement...' : '✅ Enregistrer'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </ScreenLayout>
  );
}
