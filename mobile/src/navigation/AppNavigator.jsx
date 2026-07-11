import React, { useEffect, useState, useRef } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { AppState, View, Text, useWindowDimensions } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '../store/auth.store';
import { connectSocket } from '../services/socket.service';
import { useI18n } from '../i18n';

// Auth Screens
import SplashScreen from '../screens/auth/SplashScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import ProfileSetupScreen from '../screens/auth/ProfileSetupScreen';
import OnboardingScreen from '../screens/auth/OnboardingScreen';

// Passenger Screens
import PassengerHomeScreen from '../screens/passenger/HomeScreen';
import NegotiationScreen from '../screens/passenger/NegotiationScreen';
import RideInProgressScreen from '../screens/shared/RideInProgressScreen';

// Driver Screens
import AvailableRidesScreen from '../screens/driver/AvailableRidesScreen';
import SubscriptionScreen from '../screens/driver/SubscriptionScreen';
import WalletScreen from '../screens/driver/WalletScreen';
import EarningsScreen from '../screens/driver/EarningsScreen';

// Shared Screens
import LeaderboardScreen from '../screens/shared/LeaderboardScreen';
import RatingScreen from '../screens/shared/RatingScreen';
import ProfileScreen from '../screens/shared/ProfileScreen';
import HistoryScreen from '../screens/shared/HistoryScreen';
import ChatScreen from '../screens/shared/ChatScreen';
import ChatbotScreen from '../screens/shared/ChatbotScreen';
import EditProfileScreen from '../screens/shared/EditProfileScreen';
import LegalScreen from '../screens/shared/LegalScreen';
import ReferralScreen from '../screens/shared/ReferralScreen';
import NotificationSettingsScreen from '../screens/shared/NotificationSettingsScreen';
import RideReceiptScreen from '../screens/shared/RideReceiptScreen';
import DriverProfileScreen from '../screens/shared/DriverProfileScreen';
import EmergencyContactsScreen from '../screens/shared/EmergencyContactsScreen';
import ScheduledRidesScreen from '../screens/passenger/ScheduledRidesScreen';
import DocumentsScreen from '../screens/driver/DocumentsScreen';
import DisputeScreen from '../screens/shared/DisputeScreen';
import NotificationsScreen from '../screens/shared/NotificationsScreen';
import SavedAddressesScreen from '../screens/passenger/SavedAddressesScreen';
import PassengerWalletScreen from '../screens/passenger/WalletScreen';
import RidePaymentScreen from '../screens/passenger/RidePaymentScreen';
import PerformanceScreen from '../screens/driver/PerformanceScreen';
import BonusScreen from '../screens/driver/BonusScreen';
import PassengerRatingScreen from '../screens/driver/PassengerRatingScreen';
import RideDetailScreen from '../screens/shared/RideDetailScreen';

const Stack = createStackNavigator();
const Tab   = createBottomTabNavigator();

// ── Onglets Passager ──────────────────────────────────────────
function PassengerTabs() {
  const { width } = useWindowDimensions();
  const options = getTabOptions(width);
  return (
    <Tab.Navigator screenOptions={options}>
      <Tab.Screen name="PassengerHome"  component={PassengerHomeScreen}  options={{ tabBarLabel: 'Accueil',    tabBarIcon: ({ focused }) => <TabIcon emoji="🏠" focused={focused} /> }} />
      <Tab.Screen name="Leaderboard"    component={LeaderboardScreen}    options={{ tabBarLabel: 'Chauffeurs', tabBarIcon: ({ focused }) => <TabIcon emoji="🏆" focused={focused} /> }} />
      <Tab.Screen name="History"        component={HistoryScreen}        options={{ tabBarLabel: 'Courses',   tabBarIcon: ({ focused }) => <TabIcon emoji="🗂️" focused={focused} /> }} />
      <Tab.Screen name="Profile"        component={ProfileScreen}        options={{ tabBarLabel: 'Profil',    tabBarIcon: ({ focused }) => <TabIcon emoji="👤" focused={focused} /> }} />
    </Tab.Navigator>
  );
}

// ── Onglets Chauffeur ─────────────────────────────────────────
function DriverTabs() {
  const { width } = useWindowDimensions();
  const options = getTabOptions(width);
  return (
    <Tab.Navigator screenOptions={options}>
      <Tab.Screen name="AvailableRides" component={AvailableRidesScreen} options={{ tabBarLabel: 'Courses',     tabBarIcon: ({ focused }) => <TabIcon emoji="🚗" focused={focused} /> }} />
      <Tab.Screen name="Subscription"   component={SubscriptionScreen}   options={{ tabBarLabel: 'Abonnement', tabBarIcon: ({ focused }) => <TabIcon emoji="💳" focused={focused} /> }} />
      <Tab.Screen name="Leaderboard"    component={LeaderboardScreen}    options={{ tabBarLabel: 'Classement', tabBarIcon: ({ focused }) => <TabIcon emoji="🏆" focused={focused} /> }} />
      <Tab.Screen name="History"        component={HistoryScreen}        options={{ tabBarLabel: 'Historique', tabBarIcon: ({ focused }) => <TabIcon emoji="🗂️" focused={focused} /> }} />
      <Tab.Screen name="Profile"        component={ProfileScreen}        options={{ tabBarLabel: 'Profil',     tabBarIcon: ({ focused }) => <TabIcon emoji="👤" focused={focused} /> }} />
    </Tab.Navigator>
  );
}

// ── Navigateur principal ──────────────────────────────────────
export default function AppNavigator({ navigationRef }) {
  const { user, isAuthenticated, setUser, refreshProfile, refreshToken } = useAuthStore();
  const [bootstrapping, setBootstrapping] = useState(true);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    (async () => {
      try {
        await useI18n.getState().loadLang();
        const onboardingDone = await AsyncStorage.getItem('onboarding_done');
        if (!onboardingDone) { setShowOnboarding(true); setBootstrapping(false); return; }

        const token = await AsyncStorage.getItem('auth_token');
        const userData = await AsyncStorage.getItem('user_data');
        if (token && userData) {
          setUser(JSON.parse(userData));
          connectSocket();
        }
      } catch {}
      finally { setBootstrapping(false); }
    })();
  }, []);

  // Rafraîchir le profil et le token quand l'app revient au premier plan
  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (appState.current.match(/inactive|background/) && nextState === 'active' && isAuthenticated) {
        refreshProfile();
        refreshToken();
        connectSocket();
      }
      appState.current = nextState;
    });
    return () => sub.remove();
  }, [isAuthenticated]);

  if (bootstrapping) {
    return <SplashScreen />;
  }

  if (showOnboarding) {
    return <OnboardingScreen onComplete={() => setShowOnboarding(false)} />;
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={{
        prefixes: ['axonlink://'],
        config: {
          screens: {
            RideInProgress: 'ride/:rideId',
            Chat: 'chat/:rideId',
            Rating: 'rating/:rideId',
            RideReceipt: 'receipt/:rideId',
          },
        },
      }}
    >
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!isAuthenticated ? (
          // ── Auth flow ──
          <>
            <Stack.Screen name="Login"        component={LoginScreen} />
            <Stack.Screen name="Register"     component={RegisterScreen} />
            <Stack.Screen name="ProfileSetup" component={ProfileSetupScreen} />
          </>
        ) : user?.role === 'DRIVER' ? (
          // ── Driver flow ──
          <>
            <Stack.Screen name="DriverTabs"         component={DriverTabs} />
            <Stack.Screen name="Wallet"             component={WalletScreen} />
            <Stack.Screen name="Earnings"           component={EarningsScreen} />
            <Stack.Screen name="RideInProgress"     component={RideInProgressScreen} />
            <Stack.Screen name="Chat"               component={ChatScreen} />
            <Stack.Screen name="Chatbot"            component={ChatbotScreen} />
            <Stack.Screen name="EditProfile"        component={EditProfileScreen} />
            <Stack.Screen name="Legal"              component={LegalScreen} />
            <Stack.Screen name="Referral"           component={ReferralScreen} />
            <Stack.Screen name="NotifSettings"      component={NotificationSettingsScreen} />
            <Stack.Screen name="Rating"             component={RatingScreen} />
            <Stack.Screen name="RideReceipt"        component={RideReceiptScreen} />
            <Stack.Screen name="DriverProfile"      component={DriverProfileScreen} />
            <Stack.Screen name="EmergencyContacts"  component={EmergencyContactsScreen} />
            <Stack.Screen name="Documents"          component={DocumentsScreen} />
            <Stack.Screen name="Performance"        component={PerformanceScreen} />
            <Stack.Screen name="Bonus"              component={BonusScreen} />
            <Stack.Screen name="Dispute"            component={DisputeScreen} />
            <Stack.Screen name="Notifications"      component={NotificationsScreen} />
            <Stack.Screen name="PassengerRating"    component={PassengerRatingScreen} />
            <Stack.Screen name="RideDetail"          component={RideDetailScreen} />
          </>
        ) : (
          // ── Passenger flow ──
          <>
            <Stack.Screen name="PassengerTabs"      component={PassengerTabs} />
            <Stack.Screen name="Negotiation"        component={NegotiationScreen} />
            <Stack.Screen name="RideInProgress"     component={RideInProgressScreen} />
            <Stack.Screen name="Chat"               component={ChatScreen} />
            <Stack.Screen name="Chatbot"            component={ChatbotScreen} />
            <Stack.Screen name="EditProfile"        component={EditProfileScreen} />
            <Stack.Screen name="Legal"              component={LegalScreen} />
            <Stack.Screen name="Rating"             component={RatingScreen} />
            <Stack.Screen name="RideReceipt"        component={RideReceiptScreen} />
            <Stack.Screen name="DriverProfile"      component={DriverProfileScreen} />
            <Stack.Screen name="Referral"           component={ReferralScreen} />
            <Stack.Screen name="NotifSettings"      component={NotificationSettingsScreen} />
            <Stack.Screen name="EmergencyContacts"   component={EmergencyContactsScreen} />
            <Stack.Screen name="ScheduledRides"      component={ScheduledRidesScreen} />
            <Stack.Screen name="SavedAddresses"      component={SavedAddressesScreen} />
            <Stack.Screen name="PassengerWallet"     component={PassengerWalletScreen} />
            <Stack.Screen name="RidePayment"          component={RidePaymentScreen} />
            <Stack.Screen name="Dispute"             component={DisputeScreen} />
            <Stack.Screen name="Notifications"       component={NotificationsScreen} />
            <Stack.Screen name="RideDetail"          component={RideDetailScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

// ── Helpers ───────────────────────────────────────────────────
const TabIcon = ({ emoji, focused }) => (
  <View style={{
    alignItems: 'center', justifyContent: 'center',
    width: 44, height: 32,
    backgroundColor: focused ? '#E8593C20' : 'transparent',
    borderRadius: 20,
  }}>
    <Text style={{ fontSize: 22, opacity: focused ? 1 : 0.55 }}>{emoji}</Text>
  </View>
);

const getTabOptions = (screenWidth) => {
  const isDesktop = screenWidth >= 1024;
  const isTablet  = screenWidth >= 768 && screenWidth < 1024;
  return {
    headerShown: false,
    tabBarStyle: {
      backgroundColor: '#0F0F1E',
      borderTopColor:  '#1E1E3A',
      borderTopWidth:  1.5,
      paddingBottom:   isDesktop ? 6  : 10,
      paddingTop:      isDesktop ? 6  : 8,
      height:          isDesktop ? 52 : isTablet ? 64 : 78,
    },
    tabBarActiveTintColor:   '#E8593C',
    tabBarInactiveTintColor: '#6B6B80',
    tabBarLabelStyle: {
      fontSize:   isDesktop ? 12 : isTablet ? 13 : 14,
      fontWeight: '700',
      marginTop:  isDesktop ? 0 : 2,
    },
  };
};
