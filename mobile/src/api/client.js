import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Toast from 'react-native-toast-message';
import { getDevApiUrl } from '../utils/devHost';

const PROD_API = 'https://axonlink-drive-api.onrender.com/api/v1';
// En dev, utilise le backend local si disponible, sinon Render
const LOCAL_API = getDevApiUrl(5000);
const API_BASE_URL = __DEV__ && process.env.EXPO_PUBLIC_USE_LOCAL === 'true' ? LOCAL_API : PROD_API;

const apiClient = axios.create({ baseURL: API_BASE_URL, timeout: 15000 });

apiClient.interceptors.request.use(async (config) => {
  const token = await AsyncStorage.getItem('auth_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

apiClient.interceptors.response.use(
  (response) => response.data,
  async (error) => {
    if (error.response?.status === 401) {
      await AsyncStorage.removeItem('auth_token');
    } else if (!error.response) {
      Toast.show({ type: 'error', text1: 'Connexion perdue', text2: 'Vérifiez votre connexion internet', visibilityTime: 3000 });
    } else if (error.response?.status >= 500) {
      Toast.show({ type: 'error', text1: 'Erreur serveur', text2: 'Réessayez dans quelques instants', visibilityTime: 3000 });
    }
    return Promise.reject(error.response?.data || error);
  }
);

export default apiClient;
