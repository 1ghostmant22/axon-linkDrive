import { create } from 'zustand';
import apiClient from '../api/client';
import { getSocket } from '../services/socket.service';

export const useNegotiationStore = create((set, get) => ({
  currentRide: null, offers: [], activeOffer: null, isNegotiating: false,

  createRide: async (rideData) => {
    const res = await apiClient.post('/rides', rideData);
    if (res.success) {
      set({ currentRide: res.data, isNegotiating: true });
      getSocket()?.emit('ride:created', { rideId: res.data.id });
    }
    return res;
  },

  receiveOffer: (offer) => set((state) => ({ offers: [...state.offers, offer] })),

  counterOffer: async (offerId, price) => {
    const res = await apiClient.post(`/offers/${offerId}/counter`, { price });
    if (res.success) {
      const offer = get().offers.find(o => o.id === offerId);
      getSocket()?.emit('offer:counter', { offerId, rideId: get().currentRide?.id, driverId: offer?.driverId, price });
    }
    return res;
  },

  acceptOffer: async (offerId) => {
    const res = await apiClient.patch(`/offers/${offerId}/accept`);
    if (res.success) set({ isNegotiating: false, activeOffer: res.data.offer });
    return res;
  },

  makeOffer: async (rideId, price, message) => {
    const res = await apiClient.post('/offers', { rideId, price, message });
    if (res.success) getSocket()?.emit('offer:made', { rideId, offerId: res.data.id, price, message, round: res.data.round });
    return res;
  },

  reset: () => set({ currentRide: null, offers: [], activeOffer: null, isNegotiating: false }),
}));
