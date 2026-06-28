import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import Toast from 'react-native-toast-message';

const DEV_API = Constants.expoConfig?.extra?.apiUrl || 'http://192.168.1.100:5000/api/v1';
const PROD_API = 'https://axonlink-drive-api.onrender.com/api/v1';
const API_BASE_URL = __DEV__ ? DEV_API : PROD_API;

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
