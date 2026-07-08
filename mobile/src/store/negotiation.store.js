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

  counterOffer: async (offerId, price) => {
    // Le backend REST émet offer:countered au driver directement — pas besoin de socket client
    const res = await apiClient.post(`/offers/${offerId}/counter`, { price });
    return res;
  },

  acceptOffer: async (offerId) => {
    const res = await apiClient.patch(`/offers/${offerId}/accept`);
    if (res.success) set({ isNegotiating: false, activeOffer: res.data.offer });
    return res;
  },

  makeOffer: async (rideId, price, message) => {
    const res = await apiClient.post('/offers', { rideId, price, message });
    if (res.success) {
      // Le backend REST émet déjà offer:received au passager — pas besoin de socket client
      // En revanche le driver doit rejoindre la ride room pour recevoir ride:confirmed
      getSocket()?.emit('ride:join', { rideId });
    }
    return res;
  },

  receiveOffer: (offer) => set((state) => {
    // Dédupliquer par id pour éviter les doublons
    if (state.offers.find(o => o.id === offer.id)) return state;
    return { offers: [...state.offers, offer] };
  }),

  reset: () => set({ currentRide: null, offers: [], activeOffer: null, isNegotiating: false }),
}));
