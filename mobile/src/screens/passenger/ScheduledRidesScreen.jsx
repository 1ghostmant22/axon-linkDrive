import React, { useEffect, useState, useRef } from 'react';
import { View, Text, TouchableOpacity, FlatList, ActivityIndicator, TextInput, ScrollView } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import DateTimePicker from '@react-native-community/datetimepicker';
import apiClient from '../../api/client';
import { searchAddress } from '../../services/geocoding.service';
import { notify, confirmAsync } from '../../utils/webAlert';

const STATUS_COLORS = { SCHEDULED: '#3B82F6', DISPATCHED: '#22C55E', CANCELLED: '#8A8A9A' };
const STATUS_LABELS = { SCHEDULED: 'Programmée', DISPATCHED: 'Lancée', CANCELLED: 'Annulée' };

function useCountdown(targetDate) {
  const [timeLeft, setTimeLeft] = useState('');
  const intervalRef = useRef(null);

  useEffect(() => {
    const update = () => {
      const diff = new Date(targetDate) - Date.now();
      if (diff <= 0) { setTimeLeft('Imminente'); return; }
      const h = Math.floor(diff / 3600000);
      const m = Math.floor((diff % 3600000) / 60000);
      const s = Math.floor((diff % 60000) / 1000);
      if (h > 24) {
        const days = Math.floor(h / 24);
        setTimeLeft(`dans ${days}j ${h % 24}h`);
      } else if (h > 0) {
        setTimeLeft(`dans ${h}h ${m}min`);
      } else {
        setTimeLeft(`dans ${m}min ${s}s`);
      }
    };
    update();
    intervalRef.current = setInterval(update, 1000);
    return () => clearInterval(intervalRef.current);
  }, [targetDate]);

  return timeLeft;
}

function CountdownBadge({ scheduledAt }) {
  const timeLeft = useCountdown(scheduledAt);
  const diff = new Date(scheduledAt) - Date.now();
  const color = diff < 30 * 60 * 1000 ? '#E8593C' : diff < 2 * 3600000 ? '#F59E0B' : '#3B82F6';
  return (
    <Text style={{ color, fontSize: f(12), fontWeight: '700', marginTop: 4 }}>⏱ {timeLeft}</Text>
  );
}

export default function ScheduledRidesScreen({ navigation }) {
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState(null);

  // Form
  const [pickupText, setPickupText] = useState('');
  const [dropoffText, setDropoffText] = useState('');
  const [pickupCoord, setPickupCoord] = useState(null);
  const [dropoffCoord, setDropoffCoord] = useState(null);
  const [pickupSuggestions, setPickupSuggestions] = useState([]);
  const [dropoffSuggestions, setDropoffSuggestions] = useState([]);
  const [budget, setBudget] = useState('');
  const [scheduledDate, setScheduledDate] = useState(new Date(Date.now() + 2 * 60 * 60 * 1000));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const fetchRides = async () => {
    setError(null);
    try {
      const res = await apiClient.get('/scheduled');
      if (res.success) setRides(res.data);
    } catch { setError('Impossible de charger vos courses programmées.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchRides(); }, []);

  const searchPickup = async (text) => {
    setPickupText(text); setPickupCoord(null);
    if (text.length > 2) {
      const results = await searchAddress(text);
      setPickupSuggestions(results);
    } else setPickupSuggestions([]);
  };

  const searchDropoff = async (text) => {
    setDropoffText(text); setDropoffCoord(null);
    if (text.length > 2) {
      const results = await searchAddress(text);
      setDropoffSuggestions(results);
    } else setDropoffSuggestions([]);
  };

  const handleCreate = async () => {
    if (!pickupCoord || !dropoffCoord || !budget) return notify('Champs manquants', 'Remplissez tous les champs');
    if (scheduledDate <= new Date(Date.now() + 30 * 60 * 1000)) return notify('Date invalide', 'Minimum 30 minutes à l\'avance');
    setSaving(true);
    try {
      const res = await apiClient.post('/scheduled', {
        pickupAddress: pickupText, dropoffAddress: dropoffText,
        pickupLat: pickupCoord.lat, pickupLng: pickupCoord.lng,
        dropoffLat: dropoffCoord.lat, dropoffLng: dropoffCoord.lng,
        passengerBudget: parseInt(budget),
        scheduledAt: scheduledDate.toISOString(),
      });
      if (res.success) {
        setRides(prev => [res.data, ...prev]);
        setShowForm(false);
        resetForm();
        notify('✅ Course programmée', `Votre course sera lancée le ${scheduledDate.toLocaleDateString('fr-FR')} à ${scheduledDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`, 'success');
      }
    } catch (err) { notify('Erreur', err.message); }
    finally { setSaving(false); }
  };

  const resetForm = () => {
    setPickupText(''); setDropoffText(''); setPickupCoord(null); setDropoffCoord(null);
    setBudget(''); setScheduledDate(new Date(Date.now() + 2 * 60 * 60 * 1000));
  };

  const handleCancel = async (id) => {
    const ok = await confirmAsync('Annuler', 'Annuler cette course programmée ?', { confirmText: 'Oui', cancelText: 'Non', destructive: true });
    if (!ok) return;
    try {
      await apiClient.patch(`/scheduled/${id}/cancel`);
      setRides(prev => prev.map(r => r.id === id ? { ...r, status: 'CANCELLED' } : r));
    } catch (err) { notify('Erreur', err.message); }
  };

  const formatDate = (d) => {
    const date = new Date(d);
    return `${date.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' })} à ${date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`;
  };

  return (
    <ScreenLayout navigation={navigation} title="Courses programmées" bgColor="#1A1A2E">
      <View style={{ padding: 16, flex: 1 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text style={{ color: '#E8593C', fontSize: f(16) }}>← Retour</Text>
          </TouchableOpacity>
        </View>
        <Text style={{ color: 'white', fontSize: f(22), fontWeight: 'bold', marginBottom: 4 }}>Courses programmées</Text>
        <Text style={{ color: '#8A8A9A', fontSize: f(13), marginBottom: 16 }}>Planifiez vos trajets à l'avance</Text>

        {showForm ? (
          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 16, marginBottom: 12 }}>
            {/* Pickup */}
            <Text style={{ color: '#8A8A9A', fontSize: f(11), marginBottom: 4 }}>📍 Départ</Text>
            <TextInput style={{ backgroundColor: '#1A1A2E', borderRadius: 10, padding: 12, color: 'white', marginBottom: 4, fontSize: f(14) }}
              placeholder="Adresse de départ" placeholderTextColor="#8A8A9A" value={pickupText} onChangeText={searchPickup} />
            {pickupSuggestions.map((s, i) => (
              <TouchableOpacity key={i} onPress={() => { setPickupText(s.label); setPickupCoord({ lat: s.lat, lng: s.lng }); setPickupSuggestions([]); }}
                style={{ paddingVertical: 8, paddingHorizontal: 12 }}>
                <Text style={{ color: '#CCC', fontSize: f(13) }} numberOfLines={1}>{s.label}</Text>
              </TouchableOpacity>
            ))}

            {/* Dropoff */}
            <Text style={{ color: '#8A8A9A', fontSize: f(11), marginBottom: 4, marginTop: 8 }}>🎯 Arrivée</Text>
            <TextInput style={{ backgroundColor: '#1A1A2E', borderRadius: 10, padding: 12, color: 'white', marginBottom: 4, fontSize: f(14) }}
              placeholder="Adresse d'arrivée" placeholderTextColor="#8A8A9A" value={dropoffText} onChangeText={searchDropoff} />
            {dropoffSuggestions.map((s, i) => (
              <TouchableOpacity key={i} onPress={() => { setDropoffText(s.label); setDropoffCoord({ lat: s.lat, lng: s.lng }); setDropoffSuggestions([]); }}
                style={{ paddingVertical: 8, paddingHorizontal: 12 }}>
                <Text style={{ color: '#CCC', fontSize: f(13) }} numberOfLines={1}>{s.label}</Text>
              </TouchableOpacity>
            ))}

            {/* Budget */}
            <Text style={{ color: '#8A8A9A', fontSize: f(11), marginBottom: 4, marginTop: 8 }}>💰 Budget (FCFA)</Text>
            <TextInput style={{ backgroundColor: '#1A1A2E', borderRadius: 10, padding: 12, color: 'white', marginBottom: 10, fontSize: f(14) }}
              placeholder="Ex: 1500" placeholderTextColor="#8A8A9A" value={budget} onChangeText={setBudget} keyboardType="numeric" />

            {/* Date/Heure */}
            <Text style={{ color: '#8A8A9A', fontSize: f(11), marginBottom: 6 }}>📅 Date et heure</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
              <TouchableOpacity onPress={() => setShowDatePicker(true)}
                style={{ flex: 1, backgroundColor: '#1A1A2E', borderRadius: 10, padding: 12 }}>
                <Text style={{ color: 'white', fontSize: f(14) }}>
                  {scheduledDate.toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'short' })}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setShowTimePicker(true)}
                style={{ flex: 1, backgroundColor: '#1A1A2E', borderRadius: 10, padding: 12 }}>
                <Text style={{ color: 'white', fontSize: f(14) }}>
                  {scheduledDate.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </TouchableOpacity>
            </View>

            {(showDatePicker || showTimePicker) && (
              <DateTimePicker
                value={scheduledDate}
                mode={showDatePicker ? 'date' : 'time'}
                minimumDate={new Date()}
                onChange={(e, date) => {
                  setShowDatePicker(false); setShowTimePicker(false);
                  if (date) setScheduledDate(date);
                }}
              />
            )}

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity onPress={() => { setShowForm(false); resetForm(); }}
                style={{ flex: 1, backgroundColor: '#1A1A2E', borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: '#3D3D5E' }}>
                <Text style={{ color: '#8A8A9A', fontWeight: '600' }}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={handleCreate} disabled={saving}
                style={{ flex: 2, backgroundColor: '#E8593C', borderRadius: 12, paddingVertical: 14, alignItems: 'center', opacity: saving ? 0.6 : 1 }}>
                <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(15) }}>
                  {saving ? 'Programmation...' : '⏰ Programmer'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
          </ScrollView>
        ) : (
          <>
            {error && (
              <View style={{ backgroundColor: '#E74C3C12', borderRadius: 12, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#E74C3C30', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: '#E74C3C', fontSize: f(13), flex: 1 }}>{error}</Text>
                <TouchableOpacity onPress={() => { setLoading(true); fetchRides(); }}>
                  <Text style={{ color: '#E74C3C', fontWeight: '700', fontSize: f(12), marginLeft: 8 }}>Réessayer</Text>
                </TouchableOpacity>
              </View>
            )}
            {loading ? (
              <ActivityIndicator size="large" color="#E8593C" style={{ marginTop: 40 }} />
            ) : (
              <FlatList
                style={{ flex: 1 }}
                data={rides}
                keyExtractor={item => item.id}
                ListEmptyComponent={
                  <View style={{ alignItems: 'center', marginTop: 40 }}>
                    <Text style={{ fontSize: f(48), marginBottom: 12 }}>⏰</Text>
                    <Text style={{ color: '#8A8A9A', fontSize: f(14), textAlign: 'center' }}>
                      Aucune course programmée.{'\n'}Planifiez votre prochain trajet !
                    </Text>
                  </View>
                }
                renderItem={({ item }) => (
                  <View style={{ backgroundColor: '#2D2D4E', borderRadius: 14, padding: 16, marginBottom: 10 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: STATUS_COLORS[item.status] }} />
                        <Text style={{ color: STATUS_COLORS[item.status], fontSize: f(12), fontWeight: '600' }}>
                          {STATUS_LABELS[item.status]}
                        </Text>
                      </View>
                      <Text style={{ color: '#F5A623', fontWeight: 'bold' }}>{item.passengerBudget?.toLocaleString()} F</Text>
                    </View>
                    <Text style={{ color: 'white', fontSize: f(13), fontWeight: '500', marginBottom: 2 }} numberOfLines={1}>
                      📍 {item.pickupAddress}
                    </Text>
                    <Text style={{ color: '#8A8A9A', fontSize: f(12), marginBottom: 6 }} numberOfLines={1}>
                      🎯 {item.dropoffAddress}
                    </Text>
                    <Text style={{ color: '#3B82F6', fontSize: f(12), fontWeight: '600' }}>
                      ⏰ {formatDate(item.scheduledAt)}
                    </Text>
                    {item.status === 'SCHEDULED' && <CountdownBadge scheduledAt={item.scheduledAt} />}
                    {item.status === 'SCHEDULED' && (
                      <TouchableOpacity onPress={() => handleCancel(item.id)}
                        style={{ marginTop: 10, backgroundColor: '#E74C3C15', borderRadius: 10, paddingVertical: 10, alignItems: 'center', borderWidth: 1, borderColor: '#E74C3C30' }}>
                        <Text style={{ color: '#E74C3C', fontSize: f(13), fontWeight: '600' }}>Annuler</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              />
            )}
            <TouchableOpacity onPress={() => setShowForm(true)}
              style={{ backgroundColor: '#E8593C', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginTop: 10 }}>
              <Text style={{ color: 'white', fontWeight: 'bold', fontSize: f(16) }}>+ Programmer une course</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </ScreenLayout>
  );
}
