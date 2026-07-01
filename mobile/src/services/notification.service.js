import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';

const NOTIF_KEY = 'axon_notifications';

async function logNotification(title, body, data) {
  try {
    const raw = await AsyncStorage.getItem(NOTIF_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.unshift({ id: Date.now().toString(), title, body, type: data?.type, receivedAt: new Date().toISOString() });
    await AsyncStorage.setItem(NOTIF_KEY, JSON.stringify(list.slice(0, 100)));
  } catch {}
}

// Afficher les notifications en foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPushNotifications() {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('[Push] Permission refusée');
      return null;
    }

    // Canal Android
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Axon Link Drive',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#E8593C',
        sound: 'default',
      });
    }

    // Récupérer le projectId depuis la config Expo
    const projectId = Constants.expoConfig?.extra?.eas?.projectId
      ?? Constants.easConfig?.projectId;

    const tokenData = await Notifications.getExpoPushTokenAsync({
      ...(projectId && { projectId }),
    });

    // Enregistrer le token côté serveur
    await apiClient.post('/push/register', { token: tokenData.data });
    console.log('[Push] Token enregistré:', tokenData.data);

    return tokenData.data;
  } catch (err) {
    console.log('[Push] Erreur enregistrement:', err.message);
    return null;
  }
}

export async function unregisterPushToken() {
  try {
    const projectId = Constants.expoConfig?.extra?.eas?.projectId
      ?? Constants.easConfig?.projectId;
    const tokenData = await Notifications.getExpoPushTokenAsync({
      ...(projectId && { projectId }),
    });
    await apiClient.post('/push/remove', { token: tokenData.data });
  } catch (err) {
    console.log('[Push] Erreur désinscription:', err.message);
  }
}

export function onNotificationReceived(callback) {
  return Notifications.addNotificationReceivedListener((notification) => {
    const { title, body, data } = notification.request.content;
    logNotification(title, body, data);
    callback(notification);
  });
}

export function onNotificationTapped(callback) {
  return Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data;
    callback(data);
  });
}
