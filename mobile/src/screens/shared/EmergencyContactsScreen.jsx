import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, ActivityIndicator } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';

const RELATIONS = ['Famille', 'Ami(e)', 'Conjoint(e)', 'Parent', 'Collègue', 'Autre'];

export default function EmergencyContactsScreen({ navigation }) {
  const [contacts, setContacts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relation, setRelation] = useState('Famille');
  const [saving, setSaving] = useState(false);

  const fetchContacts = async () => {
    try {
      const res = await apiClient.get('/sos/contacts');
      if (res.success) setContacts(res.data);
    } catch {} finally { setLoading(false); }
  };

  useEffect(() => { fetchContacts(); }, []);

  const handleAdd = async () => {
    if (!name.trim() || !phone.trim()) return Alert.alert('Champs requis', 'Nom et téléphone sont obligatoires');
    setSaving(true);
    try {
      const res = await apiClient.post('/sos/contacts', { name: name.trim(), phone: phone.trim(), relation });
      if (res.success) {
        setContacts(prev => [res.data, ...prev]);
        setShowForm(false);
        setName(''); setPhone(''); setRelation('Famille');
      }
    } catch (err) { Alert.alert('Erreur', err.message); }
    finally { setSaving(false); }
  };

  const handleDelete = (id, contactName) => {
    Alert.alert('Supprimer', `Retirer ${contactName} de vos contacts d'urgence ?`, [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try {
          await apiClient.delete(`/sos/contacts/${id}`);
          setContacts(prev => prev.filter(c => c.id !== id));
        } catch (err) { Alert.alert('Erreur', err.message); }
      }},
    ]);
  };

  return (
    <ScreenLayout navigation={navigation} title="Contacts d'urgence" bgColor="#1A1A2E">
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 6 }}>
          <Text style={{ color: '#E8593C', fontSize: f(16) }}>← Retour</Text>
        </TouchableOpacity>
        <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 4 }}>Contacts d'urgence</Text>
        <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 20 }}>
          Ces personnes seront alertées automatiquement si vous déclenchez un SOS
        </Text>

        {loading ? (
          <ActivityIndicator size="large" color="#E8593C" style={{ marginTop: 40 }} />
        ) : contacts.length === 0 && !showForm ? (
          <View style={{ alignItems: 'center', marginTop: 40, marginBottom: 20 }}>
            <Text style={{ fontSize: f(48), marginBottom: 12 }}>🛡️</Text>
            <Text style={{ color: '#8A8A9A', fontSize: f(14), textAlign: 'center' }}>
              Aucun contact d'urgence.{'\n'}Ajoutez des personnes de confiance.
            </Text>
          </View>
        ) : (
          contacts.map(item => (
            <View key={item.id} style={{
              backgroundColor: '#2D2D4E', borderRadius: 14, padding: 16, marginBottom: 10,
              flexDirection: 'row', alignItems: 'center',
            }}>
              <View style={{
                width: 44, height: 44, borderRadius: 22, backgroundColor: '#E8593C20',
                alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0,
              }}>
                <Text style={{ color: '#E8593C', fontWeight: 'bold', fontSize: f(18) }}>
                  {item.name[0]?.toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: 'white', fontWeight: '600', fontSize: f(15) }}>{item.name}</Text>
                <Text style={{ color: '#8A8A9A', fontSize: f(12), marginTop: 2 }}>{item.phone} · {item.relation}</Text>
              </View>
              <TouchableOpacity onPress={() => handleDelete(item.id, item.name)}>
                <Text style={{ color: '#E74C3C', fontSize: f(20) }}>✕</Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        {showForm && (
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 16, marginBottom: 12, marginTop: 8 }}>
            <TextInput
              style={{ backgroundColor: '#1A1A2E', borderRadius: 10, padding: 12, color: 'white', marginBottom: 10, fontSize: f(14) }}
              placeholder="Nom complet" placeholderTextColor="#8A8A9A" value={name} onChangeText={setName}
            />
            <TextInput
              style={{ backgroundColor: '#1A1A2E', borderRadius: 10, padding: 12, color: 'white', marginBottom: 10, fontSize: f(14) }}
              placeholder="Numéro de téléphone" placeholderTextColor="#8A8A9A" value={phone} onChangeText={setPhone}
              keyboardType="phone-pad"
            />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {RELATIONS.map(r => (
                <TouchableOpacity key={r} onPress={() => setRelation(r)}
                  style={{
                    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
                    backgroundColor: relation === r ? '#E8593C' : '#1A1A2E',
                    borderWidth: 1, borderColor: relation === r ? '#E8593C' : '#3D3D5E',
                  }}>
                  <Text style={{ color: relation === r ? 'white' : '#8A8A9A', fontSize: f(12), fontWeight: '600' }}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity onPress={() => { setShowForm(false); setName(''); setPhone(''); setRelation('Famille'); }}
                style={{ flex: 1, backgroundColor: '#1A1A2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: '#3D3D5E' }}>
                <Text style={{ color: '#8A8A9A', fontWeight: '600' }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleAdd} disabled={saving}
                style={{ flex: 2, backgroundColor: '#E8593C', borderRadius: 12, paddingVertical: 14, alignItems: 'center', opacity: saving ? 0.6 : 1 }}>
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(15) }}>
                  {saving ? 'Enregistrement...' : 'Ajouter'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {!showForm && contacts.length < 5 && (
          <TouchableOpacity onPress={() => setShowForm(true)}
            style={{ backgroundColor: '#E8593C', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 10 }}>
            <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(16) }}>+ Ajouter un contact</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </ScreenLayout>
  );
}
