# Axon Link Drive — App Mobile

App mobile React Native (Expo) pour la plateforme de transport avec négociation de prix.

## Stack
- React Native + Expo ~52
- NativeWind (Tailwind CSS pour RN)
- Zustand (état global)
- TanStack Query (cache API)
- Socket.IO client (négociation temps réel)
- react-native-maps (carte)
- expo-location (GPS)

## Lancer le projet

```bash
npm install
npx expo start
```

## Variables d'environnement
Éditer `src/api/client.js` pour pointer vers votre IP locale en développement.

## Structure des écrans
- `auth/LoginScreen` — OTP SMS
- `passenger/HomeScreen` — Créer une course avec budget
- `passenger/NegotiationScreen` — Voir et gérer les offres
- `driver/AvailableRidesScreen` — Voir les courses et proposer un prix
