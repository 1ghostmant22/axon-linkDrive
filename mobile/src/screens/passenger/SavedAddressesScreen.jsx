import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, TextInput,
  Alert, ActivityIndicator, Modal, RefreshControl,
} from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import apiClient from '../../api/client';
import { searchAddress } from '../../services/geocoding.service';

const LABELS = [
  { key: 'HOME',  emoji: '🏠', label: 'Domicile' },
  { key: 'WORK',  emoji: '💼', label: 'Bureau' },
  { key: 'OTHER', emoji: '📍', label: 'Autre lieu' },
];

export default function SavedAddressesScreen({ navigation }) {
  const [addresses, setAddresses]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modal, setModal]           = useState(null); // null | 'HOME' | 'WORK' | 'OTHER'
  const [search, setSearch]         = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [saving, setSaving]         = useState(false);
  const [selected, setSelected]     = useState(null);

  const fetchAddresses = useCallback(async () => {
    try {
      const res = await apiClient.get('/addresses');
      if (res.success) setAddresses(res.data);
    } catch {}
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { fetchAddresses(); }, []);

  const handleSearch = useCallback(async (text) => {
    setSearch(text);
    setSelected(null);
    if (text.length < 3) { setSuggestions([]); return; }
    const results = await searchAddress(text);
    setSuggestions(results || []);
  }, []);

  const handleSave = async () => {
    if (!selected) return Alert.alert('Sélectionnez une adresse dans la liste');
    setSaving(true);
    try {
      await apiClient.put('/addresses', {
        label: modal,
        name:  LABELS.find(l => l.key === modal)?.label,
        address: selected.display_name,
        lat: parseFloat(selected.lat),
        lng: parseFloat(selected.lon),
      });
      await fetchAddresses();
      setModal(null); setSearch(''); setSuggestions([]); setSelected(null);
    } catch (err) { Alert.alert('Erreur', err.message); }
    finally { setSaving(false); }
  };

  const handleDelete = (id) => {
    Alert.alert('Supprimer cette adresse ?', '', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        const snapshot = addresses;
        setAddresses(prev => prev.filter(a => a.id !== id));
        try {
          await apiClient.delete(`/addresses/${id}`);
        } catch (err) {
          setAddresses(snapshot);
          Alert.alert('Erreur', err.message || 'Impossible de supprimer cette adresse.');
        }
      }},
    ]);
  };

  const getAddress = (key) => addresses.find(a => a.label === key);

  return (
    <ScreenLayout navigation={navigation} title="Adresses sauvegardées" bgColor="#1A1A2E">
      <ScrollView
        style={{ flex: 1, padding: 20 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchAddresses(); }} tintColor="#E8593C" />}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginBottom: 16 }}>
          <Text style={{ color: '#8A8A9A', fontSize: f(14) }}>← Retour</Text>
        </TouchableOpacity>

        <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 4 }}>Adresses sauvegardées</Text>
        <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 24 }}>Accédez rapidement à vos lieux fréquents</Text>

        {loading ? (
          <ActivityIndicator color="#E8593C" style={{ marginTop: 40 }} />
        ) : (
          <View style={{ gap: 12 }}>
            {LABELS.map(l => {
              const saved = getAddress(l.key);
              return (
                <View key={l.key} style={{ backgroundColor: '#2D2D4E', borderRadius: 18, overflow: 'hidden' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', padding: 18, gap: 14 }}>
                    <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#E8593C20', alignItems: 'center', justifyContent: 'center' }}>
                      <Text style={{ fontSize: f(22) }}>{l.emoji}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: 'white', fontWeight: '700', fontSize: f(15) }}>{l.label}</Text>
                      {saved ? (
                        <Text style={{ color: '#8A8A9A', fontSize: f(12), marginTop: 2 }} numberOfLines={2}>
                          {saved.address}
                        </Text>
                      ) : (
                        <Text style={{ color: '#E8593C', fontSize: f(12), marginTop: 2 }}>Non défini</Text>
                      )}
                    </View>
                    <View style={{ gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => { setModal(l.key); setSearch(saved?.address || ''); setSelected(null); setSuggestions([]); }}
                        style={{ backgroundColor: '#E8593C20', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 }}
                      >
                        <Text style={{ color: '#E8593C', fontSize: f(13), fontWeight: '600' }}>
                          {saved ? 'Modifier' : 'Ajouter'}
                        </Text>
                      </TouchableOpacity>
                      {saved && (
                        <TouchableOpacity onPress={() => handleDelete(saved.id)} style={{ alignItems: 'center' }}>
                          <Text style={{ color: '#8A8A9A', fontSize: f(11) }}>Supprimer</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Modal ajout adresse */}
      <Modal visible={!!modal} animationType="slide" transparent onRequestClose={() => setModal(null)}>
        <View style={{ flex: 1, backgroundColor: '#00000080', justifyContent: 'flex-end' }}>
          <View style={{ backgroundColor: '#1A1A2E', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, maxHeight: '85%' }}>
            <Text style={{ color: 'white', fontSize: f(18), fontWeight: 'bold', marginBottom: 16 }}>
              {LABELS.find(l => l.key === modal)?.emoji} {LABELS.find(l => l.key === modal)?.label}
            </Text>

            <TextInput
              style={{ backgroundColor: '#2D2D4E', borderRadius: 14, padding: 14, color: 'white', fontSize: f(14), marginBottom: 8 }}
              placeholder="Rechercher une adresse à Niamey..."
              placeholderTextColor="#8A8A9A"
              value={search}
              onChangeText={handleSearch}
              autoFocus
            />

            {selected && (
              <View style={{ backgroundColor: '#22C55E15', borderRadius: 10, padding: 10, marginBottom: 8, borderWidth: 1, borderColor: '#22C55E40' }}>
                <Text style={{ color: '#22C55E', fontSize: f(13) }}>✅ {selected.display_name}</Text>
              </View>
            )}

            <ScrollView style={{ maxHeight: 200 }} keyboardShouldPersistTaps="handled">
              {suggestions.map((s, i) => (
                <TouchableOpacity
                  key={i}
                  onPress={() => { setSelected(s); setSearch(s.display_name); setSuggestions([]); }}
                  style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#2D2D4E' }}
                >
                  <Text style={{ color: 'white', fontSize: f(13) }}>{s.display_name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
              <TouchableOpacity
                onPress={() => { setModal(null); setSearch(''); setSuggestions([]); setSelected(null); }}
                style={{ flex: 1, backgroundColor: '#2D2D4E', borderRadius: 14, paddingVertical: 16, alignItems: 'center' }}
              >
                <Text style={{ color: '#8A8A9A', fontWeight: '600' }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSave}
                disabled={saving || !selected}
                style={{ flex: 2, backgroundColor: selected ? '#E8593C' : '#8A8A9A', borderRadius: 14, paddingVertical: 16, alignItems: 'center' }}
              >
                {saving ? <ActivityIndicator color="white" /> : <Text style={{ color: 'white', fontWeight: 'bold' }}>Enregistrer</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </ScreenLayout>
  );
}
