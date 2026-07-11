import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Platform } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';
import { useAuthStore } from '../../store/auth.store';
import { useI18n, LANG_LABELS } from '../../i18n';
import { notify } from '../../utils/webAlert';

const Row = ({ emoji, label, value, onPress, danger, rightContent }) => (
  <TouchableOpacity onPress={onPress}
    style={{ flexDirection:'row', alignItems:'center', paddingVertical:16, borderBottomWidth:1, borderBottomColor:'#2D2D4E30' }}>
    <Text style={{ fontSize:f(22), marginRight:14 }}>{emoji}</Text>
    <View style={{ flex:1 }}>
      <Text style={{ color: danger ? '#E74C3C' : 'white', fontSize:f(16), fontWeight:'500' }}>{label}</Text>
      {value && <Text style={{ color:'#8A8A9A', fontSize:f(13), marginTop:2 }}>{value}</Text>}
    </View>
    {rightContent || (!danger && <Text style={{ color:'#8A8A9A', fontSize:f(18) }}>›</Text>)}
  </TouchableOpacity>
);

export default function ProfileScreen({ navigation }) {
  const { user, logout } = useAuthStore();
  const { lang, setLang } = useI18n();
  const isDriver = user?.role === 'DRIVER';
  const [showLangPicker, setShowLangPicker] = useState(false);

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      // Alert.alert multi-boutons ne fonctionne pas sur web
      if (window.confirm('Êtes-vous sûr de vouloir vous déconnecter ?')) {
        logout();
      }
      return;
    }
    Alert.alert('Déconnexion', 'Êtes-vous sûr de vouloir vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Déconnexion', style: 'destructive', onPress: logout },
    ]);
  };

  const handleLangPress = () => {
    if (Platform.OS === 'web') {
      setShowLangPicker(v => !v);
      return;
    }
    const langs = Object.entries(LANG_LABELS);
    Alert.alert('Choisir la langue', '', langs.map(([key, label]) => ({
      text: `${key === lang ? '✓ ' : ''}${label}`,
      onPress: () => setLang(key),
    })));
  };

  return (
    <ScreenLayout navigation={navigation} title="Mon Profil" bgColor="#1A1A2E">
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingBottom: 100 }}>
        <Text style={{ color:'white', fontSize:f(22), fontWeight:'bold', marginBottom:20 }}>Mon Profil</Text>

        {/* Avatar + infos */}
        <View style={{ alignItems:'center', marginBottom:28 }}>
          <View style={{ width:80, height:80, borderRadius:40, backgroundColor:'#E8593C20', alignItems:'center', justifyContent:'center', borderWidth:2, borderColor:'#E8593C', marginBottom:12 }}>
            <Text style={{ color:'#E8593C', fontSize:f(34), fontWeight:'bold' }}>
              {user?.name?.[0]?.toUpperCase()}
            </Text>
          </View>
          <Text style={{ color:'white', fontSize:f(20), fontWeight:'bold' }}>{user?.name}</Text>
          <Text style={{ color:'#8A8A9A', fontSize:f(13), marginTop:2 }}>{user?.phone}</Text>
          <View style={{ flexDirection:'row', alignItems:'center', gap:6, marginTop:8 }}>
            <View style={{ backgroundColor: isDriver ? '#E8593C20' : '#3B8BD420', paddingHorizontal:12, paddingVertical:4, borderRadius:20 }}>
              <Text style={{ color: isDriver ? '#E8593C' : '#3B8BD4', fontSize:f(12), fontWeight:'600' }}>
                {isDriver ? '🚗 Chauffeur' : '🧍 Passager'}
              </Text>
            </View>
            {user?.rating && (
              <View style={{ backgroundColor:'#F5A62320', paddingHorizontal:12, paddingVertical:4, borderRadius:20 }}>
                <Text style={{ color:'#F5A623', fontSize:f(12), fontWeight:'600' }}>⭐ {user.rating.toFixed(1)}</Text>
              </View>
            )}
          </View>
        </View>

        {/* Stats */}
        <View style={{ flexDirection:'row', gap:12, marginBottom:24 }}>
          {[
            { label:'Courses', value: user?.totalTrips || 0, emoji:'🚗' },
            { label:'Note',    value: user?.rating?.toFixed(1) || '—', emoji:'⭐' },
          ].map(stat => (
            <View key={stat.label} style={{ flex:1, backgroundColor:'#2D2D4E', borderRadius:16, padding:16, alignItems:'center' }}>
              <Text style={{ fontSize:f(24), marginBottom:4 }}>{stat.emoji}</Text>
              <Text style={{ color:'white', fontSize:f(22), fontWeight:'bold' }}>{stat.value}</Text>
              <Text style={{ color:'#8A8A9A', fontSize:f(12) }}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {/* Menu */}
        <View style={{ backgroundColor:'#2D2D4E', borderRadius:18, paddingHorizontal:16, marginBottom:16 }}>
          <Row emoji="✏️" label="Modifier le profil"    onPress={() => navigation.navigate('EditProfile')} />
          <Row emoji="🔔" label="Notifications"            value="Historique & réglages" onPress={() => navigation.navigate('Notifications')} />
          <Row emoji="⚙️" label="Réglages notifications" value="Gérer" onPress={() => navigation.navigate('NotifSettings')} />
          <Row emoji="🔒" label="Changer de mot de passe" value="Géré par OTP SMS" onPress={() => {}} />
          {isDriver && <Row emoji="📊" label="Mes gains"           onPress={() => navigation.navigate('Earnings')} value="Jour, semaine, mois" />}
          {isDriver && <Row emoji="💰" label="Mon wallet"         onPress={() => navigation.navigate('Wallet')} value="Solde & retraits" />}
          {isDriver && <Row emoji="🚗" label="Mon véhicule"      onPress={() => navigation.navigate('EditProfile')} value="Modifier" />}
          {isDriver && <Row emoji="💳" label="Abonnement"        onPress={() => navigation.navigate('Subscription')} />}
          {isDriver && <Row emoji="📄" label="Mes documents"     onPress={() => navigation.navigate('Documents')} value="Permis, assurance..." />}
          {isDriver && <Row emoji="📊" label="Mes performances"  onPress={() => navigation.navigate('Performance')} value="Stats & analyses" />}
          {isDriver && <Row emoji="🎯" label="Bonus & Défis"      onPress={() => navigation.navigate('Bonus')} value="Gagnez des primes" />}
        </View>

        <View style={{ backgroundColor:'#2D2D4E', borderRadius:18, paddingHorizontal:16, marginBottom:16 }}>
          <Row emoji="🛡️" label="Contacts d'urgence" value="SOS & sécurité" onPress={() => navigation.navigate('EmergencyContacts')} />
          {!isDriver && <Row emoji="💰" label="Mon portefeuille"       value="Solde & recharge"    onPress={() => navigation.navigate('PassengerWallet')} />}
          {!isDriver && <Row emoji="⏰" label="Courses programmées"    value="Planifier à l'avance" onPress={() => navigation.navigate('ScheduledRides')} />}
          {!isDriver && <Row emoji="🏠" label="Adresses sauvegardées" value="Domicile, bureau..."  onPress={() => navigation.navigate('SavedAddresses')} />}
          <Row emoji="🎁" label="Parrainage" value="Invitez et gagnez 500 F" onPress={() => navigation.navigate('Referral')} />
          <Row emoji="🤖" label="Assistant Axon Link" value="Posez vos questions" onPress={() => navigation.navigate('Chatbot')} />
          <Row emoji="📞" label="Support"          onPress={() => notify('Support', 'Contactez-nous: support@axonlink.ne', 'info')} />
          <Row emoji="🌍" label="Langue" value={LANG_LABELS[lang]} onPress={handleLangPress} />
          {showLangPicker && (
            <View style={{ backgroundColor:'#1A1A2E', borderRadius:14, padding:8, marginBottom:4, borderWidth:1, borderColor:'#3D3D5E' }}>
              {Object.entries(LANG_LABELS).map(([key, label]) => (
                <TouchableOpacity key={key}
                  onPress={() => { setLang(key); setShowLangPicker(false); }}
                  style={{ paddingVertical:12, paddingHorizontal:16, borderRadius:10, backgroundColor: lang===key ? '#E8593C20' : 'transparent', marginBottom:2 }}>
                  <Text style={{ color: lang===key ? '#E8593C' : 'white', fontSize:f(16), fontWeight: lang===key ? '700' : '400' }}>
                    {lang===key ? '✓  ' : '    '}{label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
          <Row emoji="📋" label="Conditions d'utilisation" onPress={() => navigation.navigate('Legal', { type: 'terms' })} />
          <Row emoji="🛡️" label="Politique de confidentialité" onPress={() => navigation.navigate('Legal', { type: 'privacy' })} />
        </View>

        <TouchableOpacity onPress={handleLogout}
          style={{ backgroundColor:'#E74C3C18', borderRadius:18, paddingHorizontal:16, paddingVertical:18, marginBottom:32, borderWidth:1.5, borderColor:'#E74C3C40', flexDirection:'row', alignItems:'center', gap:14 }}>
          <Text style={{ fontSize:f(22) }}>🚪</Text>
          <Text style={{ color:'#E74C3C', fontSize:f(17), fontWeight:'700', flex:1 }}>Déconnexion</Text>
        </TouchableOpacity>

        <Text style={{ color:'#2D2D4E', textAlign:'center', fontSize:f(11), marginBottom:20 }}>
          Axon Link Drive v1.0.0
        </Text>
      </ScrollView>
    </ScreenLayout>
  );
}
