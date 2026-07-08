import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';

const NOTIF_KEY = 'axon_notifications';
const IS_WEB = Platform.OS === 'web';

async function logNotification(title, body, data) {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.unshift({ id: Date.now().toString(), title, body, type: data?.type, receivedAt: new Date().toISOString() });
    await AsyncStorage.setItem(NOTIF_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {}
}

if (!IS_WEB) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export async function registerForPushNotifications() {
  if (IS_WEB) return null;
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') return null;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Axon Link Drive',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#E8593C',
        sound: 'default',
      });
    }

    const rawId = Constants.expoConfig?.extra?.eas?.projectId
      ?? Constants.easConfig?.projectId;
    // Valider que c'est bien un UUID avant de l'utiliser
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const projectId = rawId && UUID_RE.test(rawId) ? rawId : undefined;

    if (!projectId) return null;

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    await apiClient.post('/push/register', { token: tokenData.data });
    return tokenData.data;
  } catch {
    return null;
  }
}

export async function unregisterPushToken() {
  if (IS_WEB) return;
  try {
    const rawId = Constants.expoConfig?.extra?.eas?.projectId
      ?? Constants.easConfig?.projectId;
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const projectId = rawId && UUID_RE.test(rawId) ? rawId : undefined;
    if (!projectId) return;
    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    await apiClient.post('/push/remove', { token: tokenData.data });
  } catch {}
}

export function onNotificationReceived(callback) {
  if (IS_WEB) return { remove: () => {} };
  return Notifications.addNotificationReceivedListener((notification) => {
    const { title, body, data } = notification.request.content;
    logNotification(title, body, data);
    callback(notification);
  });
}

export function onNotificationTapped(callback) {
  if (IS_WEB) return { remove: () => {} };
  return Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data;
    callback(data);
  });
}
