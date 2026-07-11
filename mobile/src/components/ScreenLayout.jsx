import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, Animated, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { f } from '../theme/fonts';
import { useAuthStore } from '../store/auth.store';
import { useResponsive } from '../hooks/useResponsive';

const C = {
  bg:     '#08080F',
  header: '#0D0D1A',
  border: '#1E1E3A',
  fg:     '#EEEEF5',
  muted:  '#6B6B80',
  accent: '#E8593C',
  danger: '#EF4444',
  sidebar:'#0D0D1A',
};

const DRIVER_ITEMS = (nav) => [
  { icon: '🚗', label: 'Courses disponibles',  onNav: () => nav.navigate('DriverTabs') },
  { icon: '💰', label: 'Portefeuille',          onNav: () => nav.navigate('Wallet') },
  { icon: '📊', label: 'Mes gains',             onNav: () => nav.navigate('Earnings') },
  { icon: '🏆', label: 'Performance',           onNav: () => nav.navigate('Performance') },
  { icon: '🎁', label: 'Bonus',                 onNav: () => nav.navigate('Bonus') },
  { icon: '📄', label: 'Mes documents',         onNav: () => nav.navigate('Documents') },
  { icon: '🔔', label: 'Notifications',         onNav: () => nav.navigate('Notifications') },
  { icon: '🤝', label: 'Parrainage',            onNav: () => nav.navigate('Referral') },
  { icon: '🔒', label: "Contacts d'urgence",    onNav: () => nav.navigate('EmergencyContacts') },
];

const PASSENGER_ITEMS = (nav) => [
  { icon: '🏠', label: 'Accueil',               onNav: () => nav.navigate('PassengerTabs') },
  { icon: '💰', label: 'Portefeuille',           onNav: () => nav.navigate('PassengerWallet') },
  { icon: '📅', label: 'Courses programmées',   onNav: () => nav.navigate('ScheduledRides') },
  { icon: '📍', label: 'Adresses sauvegardées', onNav: () => nav.navigate('SavedAddresses') },
  { icon: '🔔', label: 'Notifications',          onNav: () => nav.navigate('Notifications') },
  { icon: '🕘', label: 'Historique des trajets', onNav: () => nav.navigate('History') },
  { icon: '🤝', label: 'Parrainage',             onNav: () => nav.navigate('Referral') },
  { icon: '🔒', label: "Contacts d'urgence",     onNav: () => nav.navigate('EmergencyContacts') },
];

export default function ScreenLayout({
  navigation,
  title,
  children,
  showBack,       // undefined = auto, true/false = forced
  bgColor = C.bg,
  headerRight,    // composant React affiché à droite du header
  noHeader = false,
}) {
  const { user, logout } = useAuthStore();
  const isDriver = user?.role === 'DRIVER';
  const { isDesktop, isTablet, contentMaxWidth, px } = useResponsive();

  const [showSidebar, setShowSidebar] = useState(false);
  const sidebarAnim = useRef(new Animated.Value(-300)).current;

  useEffect(() => {
    if (showSidebar) {
      sidebarAnim.setValue(-300);
      Animated.timing(sidebarAnim, { toValue: 0, duration: 260, useNativeDriver: false }).start();
    }
  }, [showSidebar]);

  const openSidebar  = () => setShowSidebar(true);
  const closeSidebar = () => {
    Animated.timing(sidebarAnim, { toValue: -300, duration: 220, useNativeDriver: false })
      .start(() => setShowSidebar(false));
  };

  const canGoBack = showBack !== undefined
    ? showBack
    : navigation?.canGoBack?.() ?? false;

  const items = isDriver ? DRIVER_ITEMS(navigation) : PASSENGER_ITEMS(navigation);

  return (
    <SafeAreaView style={[s.safe, { backgroundColor: bgColor }]} edges={['top']}>

      {/* ── Header ── */}
      {!noHeader && (
        <View style={s.header}>
          {/* Gauche : retour ou spacer */}
          {canGoBack ? (
            <TouchableOpacity onPress={() => navigation.goBack()} style={s.iconBtn}>
              <Text style={s.backArrow}>←</Text>
            </TouchableOpacity>
          ) : (
            <View style={s.iconBtn} />
          )}

          {/* Titre centré */}
          <Text style={s.headerTitle} numberOfLines={1}>{title || ''}</Text>

          {/* Droite : élément custom OU bouton menu */}
          {headerRight ? (
            <View style={s.iconBtn}>{headerRight}</View>
          ) : (
            <TouchableOpacity onPress={openSidebar} style={s.iconBtn}>
              <Text style={s.menuIcon}>☰</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* ── Contenu ── */}
      <View style={{ flex: 1 }}>
        <View style={{
          flex: 1,
          width: '100%',
          maxWidth: isDesktop || isTablet ? contentMaxWidth : undefined,
          alignSelf: isDesktop || isTablet ? 'center' : 'stretch',
        }}>
          {children}
        </View>
      </View>

      {/* ── Sidebar ── */}
      {showSidebar && (
        <>
          <TouchableOpacity
            activeOpacity={1}
            onPress={closeSidebar}
            style={s.overlay}
          />
          <Animated.View style={[s.panel, { transform: [{ translateX: sidebarAnim }] }]}>
            {/* En-tête utilisateur */}
            <View style={s.panelHeader}>
              <View style={s.panelAvatar}>
                <Text style={s.panelAvatarText}>{user?.name?.[0]?.toUpperCase() || '?'}</Text>
              </View>
              <Text style={s.panelName}>{user?.name || 'Utilisateur'}</Text>
              <Text style={s.panelPhone}>{user?.phone || ''}</Text>
            </View>

            {/* Items de navigation (scrollables si la liste dépasse l'écran) */}
            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false}>
              {items.map(item => (
                <TouchableOpacity
                  key={item.label}
                  onPress={() => { closeSidebar(); item.onNav(); }}
                  style={s.item}
                >
                  <View style={s.itemIcon}>
                    <Text style={{ fontSize: f(20) }}>{item.icon}</Text>
                  </View>
                  <Text style={s.itemLabel}>{item.label}</Text>
                </TouchableOpacity>
              ))}

              {/* Déconnexion */}
              <TouchableOpacity
                onPress={() => { closeSidebar(); logout(); }}
                style={[s.item, s.logoutItem]}
              >
                <View style={s.logoutIcon}>
                  <Text style={{ fontSize: f(20) }}>🚪</Text>
                </View>
                <Text style={s.logoutLabel}>Déconnexion</Text>
              </TouchableOpacity>
            </ScrollView>

            {/* Bouton ✕ */}
            <TouchableOpacity onPress={closeSidebar} style={s.closeBtn}>
              <Text style={{ color: C.muted, fontSize: f(16) }}>✕</Text>
            </TouchableOpacity>
          </Animated.View>
        </>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.header,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  iconBtn:     { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backArrow:   { color: C.accent, fontSize: f(22) },
  menuIcon:    { color: C.fg, fontSize: f(20) },
  headerTitle: { flex: 1, color: C.fg, fontSize: f(17), fontWeight: '700', textAlign: 'center' },

  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#00000075', zIndex: 300 },

  panel: {
    position: 'absolute', top: 0, left: 0, bottom: 0, width: 290, zIndex: 301,
    backgroundColor: C.sidebar, borderRightWidth: 1, borderRightColor: C.border,
  },

  panelHeader: {
    backgroundColor: '#12122A',
    paddingHorizontal: 22, paddingTop: 52, paddingBottom: 22,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  panelAvatar: {
    width: 56, height: 56, borderRadius: 28,
    backgroundColor: '#E8593C25', alignItems: 'center', justifyContent: 'center',
    marginBottom: 12, borderWidth: 2, borderColor: '#E8593C50',
  },
  panelAvatarText: { color: C.accent, fontSize: f(24), fontWeight: '800' },
  panelName:       { color: C.fg,    fontSize: f(17), fontWeight: '700' },
  panelPhone:      { color: C.muted, fontSize: f(13), marginTop: 2 },

  item: {
    flexDirection: 'row', alignItems: 'center', gap: 16,
    paddingVertical: 17, paddingHorizontal: 22,
    borderBottomWidth: 1, borderBottomColor: '#1A1A2E',
  },
  itemIcon:  { width: 38, height: 38, borderRadius: 12, backgroundColor: '#1A1A2E', alignItems: 'center', justifyContent: 'center' },
  itemLabel: { color: C.fg, fontSize: f(15), fontWeight: '500' },

  logoutItem:  { marginTop: 8, borderTopWidth: 1, borderTopColor: C.border, borderBottomWidth: 0 },
  logoutIcon:  { width: 38, height: 38, borderRadius: 12, backgroundColor: '#EF444415', alignItems: 'center', justifyContent: 'center' },
  logoutLabel: { color: C.danger, fontSize: f(15), fontWeight: '600' },

  closeBtn: { position: 'absolute', top: 14, right: 14, width: 34, height: 34, borderRadius: 17, backgroundColor: '#1E1E3A', alignItems: 'center', justifyContent: 'center' },
});
