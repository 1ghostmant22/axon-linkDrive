import React, { useEffect, useRef } from 'react';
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

export default function App() {
  const navigationRef = useRef(null);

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
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AppNavigator navigationRef={navigationRef} />
          <ConnectionStatus />
          <Toast />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
