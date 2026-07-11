import React, { useEffect, useRef } from 'react';
import { View, Text, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import AppNavigator from './src/navigation/AppNavigator';
import { registerForPushNotifications, onNotificationReceived, onNotificationTapped } from './src/services/notification.service';
import ConnectionStatus from './src/components/ConnectionStatus';

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 30000 } }
});

// Sur web, GestureHandlerRootView n'est pas nécessaire (pas de gestes natifs)
// et bloque le scroll en injectant touch-action:none sur toute l'app.
const AppRoot = Platform.OS === 'web'
  ? ({ children }) => <View style={{ flex: 1 }}>{children}</View>
  : GestureHandlerRootView;

class ErrorBoundary extends React.Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, backgroundColor: '#1A1A2E', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Text style={{ color: '#E8593C', fontSize: 18, fontWeight: 'bold', marginBottom: 12 }}>Erreur de démarrage</Text>
          <Text style={{ color: '#fff', fontSize: 13, textAlign: 'center' }}>{String(this.state.error)}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const navigationRef = useRef(null);

  useEffect(() => {
    // Fix scroll web : injecter CSS après le rendu (après que gesture-handler ait injecté le sien)
    // Assure que touch-action:pan-x pan-y surpasse le touch-action:none de gesture-handler
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const style = document.createElement('style');
      style.id = 'axon-scroll-fix';
      style.textContent = `
        html, body { height: 100%; margin: 0; padding: 0; background-color: #08080F; }
        #root { height: 100%; display: flex; flex-direction: column; }
        body * { touch-action: pan-x pan-y !important; }
        /* Scrollbars discrètes sur web */
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: #0F0F1E; }
        ::-webkit-scrollbar-thumb { background: #2A2A4A; border-radius: 3px; }
        ::-webkit-scrollbar-thumb:hover { background: #3A3A6A; }
        /* Inputs sans outline bleu par défaut */
        input:focus, textarea:focus { outline: none; }
        /* Sélection de texte en accent */
        ::selection { background: #E8593C40; }
      `;
      // Ajouter en dernier dans <head> pour avoir la priorité la plus haute
      document.head.appendChild(style);
      return () => {
        const el = document.getElementById('axon-scroll-fix');
        if (el) el.remove();
      };
    }
  }, []);

  useEffect(() => {
    registerForPushNotifications();

    const subReceived = onNotificationReceived((notification) => {
      const { title, body } = notification.request.content;
      Toast.show({ type: 'info', text1: title, text2: body, visibilityTime: 4000 });
    });

    const subTapped = onNotificationTapped((data) => {
      if (!navigationRef.current) return;
      const nav = navigationRef.current;

      switch (data.type) {
        case 'NEW_RIDE':
          nav.navigate('AvailableRides');
          break;
        case 'OFFER_RECEIVED':
        case 'COUNTER_OFFER':
          nav.navigate('Negotiation', { rideId: data.rideId });
          break;
        case 'RIDE_CONFIRMED':
        case 'RIDE_STARTED':
          nav.navigate('RideInProgress', { rideId: data.rideId });
          break;
        case 'RIDE_COMPLETED':
          nav.navigate('Rating', { rideId: data.rideId });
          break;
        case 'CHAT_MESSAGE':
          nav.navigate('Chat', { rideId: data.rideId });
          break;
      }
    });

    return () => {
      subReceived.remove();
      subTapped.remove();
    };
  }, []);

  return (
    <ErrorBoundary>
      <AppRoot style={{ flex: 1 }}>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
            <AppNavigator navigationRef={navigationRef} />
            <ConnectionStatus />
            <Toast />
          </QueryClientProvider>
        </SafeAreaProvider>
      </AppRoot>
    </ErrorBoundary>
  );
}
