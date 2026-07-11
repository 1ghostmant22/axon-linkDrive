import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, FlatList, TouchableOpacity,
  RefreshControl, ActivityIndicator,
} from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import AsyncStorage from '@react-native-async-storage/async-storage';

const NOTIF_STORAGE_KEY = 'axon_notifications';

export const saveNotification = async (notif) => {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_STORAGE_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.unshift({ ...notif, id: Date.now().toString(), receivedAt: new Date().toISOString() });
    await AsyncStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {}
};

const TYPE_CONFIG = {
  RIDE_NEW:           { emoji: '🚗', color: '#3B8BD4' },
  RIDE_ACCEPTED:      { emoji: '✅', color: '#22C55E' },
  RIDE_STARTED:       { emoji: '🚀', color: '#22C55E' },
  RIDE_COMPLETED:     { emoji: '🏁', color: '#22C55E' },
  RIDE_CANCELLED:     { emoji: '❌', color: '#E74C3C' },
  OFFER_RECEIVED:     { emoji: '💬', color: '#F5A623' },
  OFFER_ACCEPTED:     { emoji: '🤝', color: '#22C55E' },
  WITHDRAWAL_SUCCESS: { emoji: '💸', color: '#22C55E' },
  WITHDRAWAL_FAILED:  { emoji: '⚠️', color: '#E74C3C' },
  DRIVER_APPROVED:    { emoji: '🎉', color: '#22C55E' },
  BONUS_UNLOCKED:     { emoji: '🏆', color: '#F5A623' },
  SOS_ALERT:          { emoji: '🆘', color: '#E74C3C' },
};

function timeAgo(isoDate) {
  const diff = Date.now() - new Date(isoDate).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'À l\'instant';
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return `il y a ${h}h`;
  return new Date(isoDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

export default function NotificationsScreen({ navigation }) {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading]             = useState(true);
  const [refreshing, setRefreshing]       = useState(false);

  const load = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(NOTIF_STORAGE_KEY);
      setNotifications(raw ? JSON.parse(raw) : []);
    } catch {}
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const clearAll = async () => {
    await AsyncStorage.removeItem(NOTIF_STORAGE_KEY);
    setNotifications([]);
  };

  return (
    <ScreenLayout navigation={navigation} title="Notifications" bgColor="#1A1A2E">
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <TouchableOpacity onPress={() => navigation.goBack()}
            style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: '#2D2D4E', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ color: 'white', fontSize: f(18) }}>‹</Text>
          </TouchableOpacity>
          <Text style={{ color: 'white', fontSize: f(20), fontWeight: 'bold' }}>Notifications</Text>
        </View>
        {notifications.length > 0 && (
          <TouchableOpacity onPress={clearAll}>
            <Text style={{ color: '#E8593C', fontSize: f(13) }}>Tout effacer</Text>
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <ActivityIndicator color="#E8593C" style={{ marginTop: 60 }} />
      ) : (
        <FlatList
          style={{ flex: 1 }}
          data={notifications}
          keyExtractor={item => item.id}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor="#E8593C" />}
          renderItem={({ item }) => {
            const cfg = TYPE_CONFIG[item.type] || { emoji: '🔔', color: '#8A8A9A' };
            return (
              <View style={{ backgroundColor: '#2D2D4E', borderRadius: 16, padding: 14, marginBottom: 10, flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
                <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: cfg.color + '20', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Text style={{ fontSize: f(20) }}>{cfg.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: 'white', fontWeight: '600', fontSize: f(14), marginBottom: 3 }}>{item.title}</Text>
                  {item.body ? <Text style={{ color: '#8A8A9A', fontSize: f(13), lineHeight: 18 }}>{item.body}</Text> : null}
                  <Text style={{ color: '#5A5A7A', fontSize: f(11), marginTop: 6 }}>{timeAgo(item.receivedAt)}</Text>
                </View>
              </View>
            );
          }}
          ListEmptyComponent={
            <View style={{ alignItems: 'center', paddingTop: 80 }}>
              <Text style={{ fontSize: f(52), marginBottom: 16 }}>🔔</Text>
              <Text style={{ color: 'white', fontSize: f(16), fontWeight: '600', marginBottom: 8 }}>Aucune notification</Text>
              <Text style={{ color: '#8A8A9A', textAlign: 'center', fontSize: f(13) }}>
                Vos notifications apparaîtront ici
              </Text>
            </View>
          }
        />
      )}
    </ScreenLayout>
  );
}
