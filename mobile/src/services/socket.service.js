import { io } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDevSocketUrl } from '../utils/devHost';

const PROD_URL = 'https://axonlink-drive-api.onrender.com';
const SOCKET_URL = __DEV__ && process.env.EXPO_PUBLIC_USE_LOCAL === 'true' ? getDevSocketUrl(5000) : PROD_URL;

let socket = null;
let statusListeners = [];

function notifyStatusChange(connected) {
  statusListeners.forEach(cb => cb(connected));
}

export const connectSocket = async () => {
  const token = await AsyncStorage.getItem('auth_token');
  if (!token) return;

  if (socket?.connected) return socket;

  let errorLogged = false;

  socket = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 3000,
    reconnectionDelayMax: 15000,
    timeout: 20000,
  });

  socket.on('connect', () => {
    errorLogged = false;
    if (__DEV__) console.log('[Socket] Connecté:', socket.id);
    notifyStatusChange(true);
  });

  socket.on('disconnect', (reason) => {
    if (__DEV__) console.log('[Socket] Déconnecté:', reason);
    notifyStatusChange(false);
  });

  socket.on('reconnect', () => {
    notifyStatusChange(true);
  });

  socket.on('connect_error', (err) => {
    if (__DEV__ && !errorLogged) {
      console.warn('[Socket] Impossible de se connecter à', SOCKET_URL, '— vérifiez que le serveur tourne et que l\'IP est correcte.');
      errorLogged = true;
    }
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
