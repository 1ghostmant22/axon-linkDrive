import { io } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const DEV_URL = Constants.expoConfig?.extra?.socketUrl || 'http://192.168.1.100:5000';
const PROD_URL = 'https://axonlink-drive-api.onrender.com';
const SOCKET_URL = __DEV__ ? DEV_URL : PROD_URL;

let socket = null;
let statusListeners = [];

function notifyStatusChange(connected) {
  statusListeners.forEach(cb => cb(connected));
}

export const connectSocket = async () => {
  const token = await AsyncStorage.getItem('auth_token');
  if (!token) return;

  if (socket?.connected) return socket;

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 2000,
    reconnectionDelayMax: 10000,
    timeout: 15000,
  });

  socket.on('connect', () => {
    console.log('[Socket] Connecté:', socket.id);
    notifyStatusChange(true);
  });

  socket.on('disconnect', (reason) => {
    console.log('[Socket] Déconnecté:', reason);
    notifyStatusChange(false);
  });

  socket.on('reconnect', (attempt) => {
    console.log('[Socket] Reconnecté après', attempt, 'tentatives');
    notifyStatusChange(true);
  });

  socket.on('connect_error', (err) => {
    console.error('[Socket] Erreur connexion:', err.message);
    notifyStatusChange(false);
  });

  return socket;
};

export const getSocket = () => socket;

export const disconnectSocket = () => {
  socket?.disconnect();
  socket = null;
  notifyStatusChange(false);
};

export const isSocketConnected = () => socket?.connected || false;

export const onSocketStatusChange = (callback) => {
  statusListeners.push(callback);
  return () => {
    statusListeners = statusListeners.filter(cb => cb !== callback);
  };
};
