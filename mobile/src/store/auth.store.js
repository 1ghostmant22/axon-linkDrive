import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';
import { disconnectSocket } from '../services/socket.service';
import { unregisterPushToken } from '../services/notification.service';

export const useAuthStore = create((set, get) => ({
  user: null, token: null, isLoading: false, isAuthenticated: false,

  sendOtp: async (phone) => {
    set({ isLoading: true });
    try { return await apiClient.post('/auth/send-otp', { phone }); }
    finally { set({ isLoading: false }); }
  },

  verifyOtp: async (phone, code) => {
    set({ isLoading: true });
    try {
      const res = await apiClient.post('/auth/verify-otp', { phone, code });
      if (res.success) {
        await AsyncStorage.setItem('auth_token', res.token);
        await AsyncStorage.setItem('user_data', JSON.stringify(res.user));
        set({ user: res.user, token: res.token, isAuthenticated: true });
      }
      return res;
    } finally { set({ isLoading: false }); }
  },

  logout: async () => {
    try { await unregisterPushToken(); } catch {}
    try { await apiClient.post('/auth/logout'); } catch {}
    disconnectSocket();
    await AsyncStorage.multiRemove(['auth_token', 'user_data']);
    set({ user: null, token: null, isAuthenticated: false });
  },

  setUser: (user) => set({ user, isAuthenticated: !!user }),

  refreshProfile: async () => {
    try {
      const res = await apiClient.get('/users/me');
      if (res.success) {
        set({ user: res.data });
        await AsyncStorage.setItem('user_data', JSON.stringify(res.data));
      }
    } catch {}
  },

  refreshToken: async () => {
    const token = await AsyncStorage.getItem('auth_token');
    if (!token) return;
    try {
      const res = await apiClient.post('/auth/refresh', { token });
      if (res.success) {
        await AsyncStorage.setItem('auth_token', res.token);
        set({ token: res.token });
      }
    } catch {
      // Token invalide → déconnexion
      get().logout();
    }
  },
}));
