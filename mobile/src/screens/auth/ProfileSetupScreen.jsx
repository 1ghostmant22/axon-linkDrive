import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, Image, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/auth.store';
import { connectSocket } from '../../services/socket.service';

const VEHICLE_TYPES = ['MOTO', 'TRICYCLE', 'SEDAN', 'SUV', 'MINIVAN'];

export default function ProfileSetupScreen({ navigation }) {
  const { setUser } = useAuthStore();
  const [role, setRole]         = useState('PASSENGER');
  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [avatar, setAvatar]     = useState(null);
  const [vehicle, setVehicle]   = useState({ type: 'SEDAN', brand: '', model: '', plateNumber: '', color: '', year: '' });
  const [loading, setLoading]   = useState(false);

  const pickAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true, aspect: [1, 1], quality: 0.7,
    });
    if (!result.canceled) setAvatar(result.assets[0].uri);
  };

  const handleSubmit = async () => {
    if (!name.trim()) return Alert.alert('Votre nom est requis');
    if (role === 'DRIVER') {
      if (!vehicle.brand || !vehicle.model || !vehicle.plateNumber || !vehicle.color || !vehicle.year) {
        return Alert.alert('Informations véhicule incomplètes');
      }
    }
    setLoading(true);
    try {
      // 1. Sauvegarder le profil
      const res = await apiClient.post('/auth/register', { name, email, role, avatarUri: avatar || undefined });
      if (!res.success) throw new Error(res.message);

      // 2. Si chauffeur, enregistrer le véhicule
      if (role === 'DRIVER') {
        const vRes = await apiClient.post('/drivers/vehicle', { ...vehicle, year: parseInt(vehicle.year) });
        if (!vRes.success) {
          Alert.alert('Erreur véhicule', vRes.message || 'Impossible d\'enregistrer le véhicule. Vérifiez le numéro de plaque.');
          return;
        }
      }

      // 3. Re-fetch le profil complet (avec véhicule) et sauvegarder
      const profileRes = await apiClient.get('/users/me');
      const fullUser = profileRes.success ? profileRes.data : res.user;
      await AsyncStorage.setItem('user_data', JSON.stringify(fullUser));
      setUser(fullUser);
      connectSocket();

    } catch (err) {
      Alert.alert('Erreur', err.message || 'Impossible de sauvegarder le profil');
    } finally { setLoading(false); }
  };

  return (
    <SafeAreaView style={[{ flex:1, backgroundColor:'#1A1A2E' }, Platform.OS === 'web' && { overflow: 'scroll' }]}>
      <ScrollView style={Platform.OS !== 'web' ? { flex: 1 } : undefined} contentContainerStyle={{ padding: 20 }}>
        <Text style={{ color:'white', fontSize:22, fontWeight:'bold', marginBottom:4 }}>Créer mon profil</Text>
        <Text style={{ color:'#8A8A9A', fontSize:13, marginBottom:24 }}>Dernière étape avant de commencer</Text>

        {/* Avatar */}
        <TouchableOpacity onPress={pickAvatar} style={{ alignSelf:'center', marginBottom:24 }}>
          <View style={{ width:90, height:90, borderRadius:45, backgroundColor:'#2D2D4E', alignItems:'center', justifyContent:'center', borderWidth:2, borderColor:'#E8593C', overflow:'hidden' }}>
            {avatar
              ? <Image source={{ uri: avatar }} style={{ width:90, height:90 }} />
              : <Text style={{ fontSize:32 }}>📷</Text>
            }
          </View>
          <Text style={{ color:'#E8593C', textAlign:'center', marginTop:8, fontSize:12 }}>Choisir une photo</Text>
        </TouchableOpacity>

        {/* Rôle */}
        <Text style={{ color:'white', fontWeight:'600', marginBottom:10 }}>Je suis...</Text>
        <View style={{ flexDirection:'row', gap:12, marginBottom:20 }}>
          {[{ key:'PASSENGER', label:'Passager', emoji:'🧍' }, { key:'DRIVER', label:'Chauffeur', emoji:'🚗' }].map(r => (
            <TouchableOpacity key={r.key} onPress={() => setRole(r.key)}
              style={{ flex:1, padding:16, borderRadius:16, borderWidth:2, borderColor: role === r.key ? '#E8593C' : '#2D2D4E', backgroundColor: role === r.key ? '#E8593C15' : '#2D2D4E', alignItems:'center' }}>
              <Text style={{ fontSize:28, marginBottom:4 }}>{r.emoji}</Text>
              <Text style={{ color: role === r.key ? '#E8593C' : '#8A8A9A', fontWeight:'600' }}>{r.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Nom */}
        <Text style={{ color:'#8A8A9A', fontSize:12, marginBottom:6 }}>Nom complet</Text>
        <View style={{ backgroundColor:'#2D2D4E', borderRadius:14, paddingHorizontal:16, paddingVertical:14, marginBottom:14 }}>
          <TextInput style={{ color:'white', fontSize:16 }} placeholder="Ex: Mamane Harouna" placeholderTextColor="#8A8A9A" value={name} onChangeText={setName} />
        </View>

        {/* Email */}
        <Text style={{ color:'#8A8A9A', fontSize:12, marginBottom:6 }}>Email (optionnel)</Text>
        <View style={{ backgroundColor:'#2D2D4E', borderRadius:14, paddingHorizontal:16, paddingVertical:14, marginBottom:20 }}>
          <TextInput style={{ color:'white', fontSize:16 }} placeholder="votre@email.com" placeholderTextColor="#8A8A9A" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
        </View>

        {/* Véhicule (chauffeur seulement) */}
        {role === 'DRIVER' && (
          <>
            <Text style={{ color:'white', fontWeight:'600', marginBottom:12 }}>Informations véhicule</Text>

            {/* Type véhicule */}
            <Text style={{ color:'#8A8A9A', fontSize:12, marginBottom:8 }}>Type de véhicule</Text>
            <View style={{ flexDirection:'row', flexWrap:'wrap', gap:8, marginBottom:16 }}>
              {VEHICLE_TYPES.map(t => (
                <TouchableOpacity key={t} onPress={() => setVehicle(v => ({ ...v, type:t }))}
                  style={{ paddingHorizontal:16, paddingVertical:10, borderRadius:20, borderWidth:1.5,
                    borderColor: vehicle.type === t ? '#E8593C' : '#2D2D4E',
                    backgroundColor: vehicle.type === t ? '#E8593C20' : '#2D2D4E' }}>
                  <Text style={{ color: vehicle.type === t ? '#E8593C' : '#8A8A9A', fontWeight:'500', fontSize:13 }}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {[
              { key:'brand',       label:'Marque',       placeholder:'Ex: Toyota' },
              { key:'model',       label:'Modèle',       placeholder:'Ex: Corolla' },
              { key:'color',       label:'Couleur',      placeholder:'Ex: Blanc' },
              { key:'plateNumber', label:'Immatriculation', placeholder:'Ex: NE 1234 A' },
              { key:'year',        label:'Année',        placeholder:'Ex: 2018', keyboard:'numeric' },
            ].map(field => (
              <View key={field.key} style={{ marginBottom:12 }}>
                <Text style={{ color:'#8A8A9A', fontSize:12, marginBottom:6 }}>{field.label}</Text>
                <View style={{ backgroundColor:'#2D2D4E', borderRadius:14, paddingHorizontal:16, paddingVertical:14 }}>
                  <TextInput style={{ color:'white', fontSize:15 }} placeholder={field.placeholder} placeholderTextColor="#8A8A9A"
                    keyboardType={field.keyboard || 'default'} value={vehicle[field.key]}
                    onChangeText={v => setVehicle(prev => ({ ...prev, [field.key]: v }))} />
                </View>
              </View>
            ))}
          </>
        )}

        {/* Bouton */}
        <TouchableOpacity onPress={handleSubmit} disabled={loading}
          style={{ backgroundColor:'#E8593C', borderRadius:18, paddingVertical:16, alignItems:'center', marginTop:12, marginBottom:32, opacity: loading ? 0.7 : 1 }}>
          <Text style={{ color:'white', fontSize:17, fontWeight:'bold' }}>
            {loading ? 'Création du profil...' : 'Commencer'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
