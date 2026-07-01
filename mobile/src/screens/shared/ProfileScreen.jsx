import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuthStore } from '../../store/auth.store';
import { useI18n, LANG_LABELS } from '../../i18n';

const Row = ({ emoji, label, value, onPress, danger }) => (
  <TouchableOpacity onPress={onPress}
    style={{ flexDirection:'row', alignItems:'center', paddingVertical:14, borderBottomWidth:1, borderBottomColor:'#2D2D4E15' }}>
    <Text style={{ fontSize:20, marginRight:14 }}>{emoji}</Text>
    <View style={{ flex:1 }}>
      <Text style={{ color: danger ? '#E74C3C' : 'white', fontSize:15, fontWeight:'500' }}>{label}</Text>
      {value && <Text style={{ color:'#8A8A9A', fontSize:12, marginTop:2 }}>{value}</Text>}
    </View>
    {!danger && <Text style={{ color:'#8A8A9A' }}>›</Text>}
  </TouchableOpacity>
);

export default function ProfileScreen({ navigation }) {
  const { user, logout } = useAuthStore();
  const { lang, setLang } = useI18n();
  const isDriver = user?.role === 'DRIVER';

  const handleLogout = () => {
    Alert.alert('Déconnexion', 'Êtes-vous sûr de vouloir vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Déconnexion', style: 'destructive', onPress: logout },
    ]);
  };

  return (
    <SafeAreaView style={{ flex:1, backgroundColor:'#1A1A2E' }}>
      <ScrollView style={{ flex:1, padding:20 }}>
        <Text style={{ color:'white', fontSize:22, fontWeight:'bold', marginBottom:20 }}>Mon Profil</Text>

        {/* Avatar + infos */}
        <View style={{ alignItems:'center', marginBottom:28 }}>
          <View style={{ width:80, height:80, borderRadius:40, backgroundColor:'#E8593C20', alignItems:'center', justifyContent:'center', borderWidth:2, borderColor:'#E8593C', marginBottom:12 }}>
            <Text style={{ color:'#E8593C', fontSize:34, fontWeight:'bold' }}>
              {user?.name?.[0]?.toUpperCase()}
            </Text>
          </View>
          <Text style={{ color:'white', fontSize:20, fontWeight:'bold' }}>{user?.name}</Text>
          <Text style={{ color:'#8A8A9A', fontSize:13, marginTop:2 }}>{user?.phone}</Text>
          <View style={{ flexDirection:'row', alignItems:'center', gap:6, marginTop:8 }}>
            <View style={{ backgroundColor: isDriver ? '#E8593C20' : '#3B8BD420', paddingHorizontal:12, paddingVertical:4, borderRadius:20 }}>
              <Text style={{ color: isDriver ? '#E8593C' : '#3B8BD4', fontSize:12, fontWeight:'600' }}>
                {isDriver ? '🚗 Chauffeur' : '🧍 Passager'}
              </Text>
            </View>
            {user?.rating && (
              <View style={{ backgroundColor:'#F5A62320', paddingHorizontal:12, paddingVertical:4, borderRadius:20 }}>
                <Text style={{ color:'#F5A623', fontSize:12, fontWeight:'600' }}>⭐ {user.rating.toFixed(1)}</Text>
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
              <Text style={{ fontSize:24, marginBottom:4 }}>{stat.emoji}</Text>
              <Text style={{ color:'white', fontSize:22, fontWeight:'bold' }}>{stat.value}</Text>
              <Text style={{ color:'#8A8A9A', fontSize:12 }}>{stat.label}</Text>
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
          <Row emoji="📞" label="Support"          onPress={() => Alert.alert('Support', 'Contactez-nous: support@axonlink.ne')} />
          <Row emoji="🌍" label="Langue" value={LANG_LABELS[lang]} onPress={() => {
            const langs = Object.entries(LANG_LABELS);
            Alert.alert('Choisir la langue', '', langs.map(([key, label]) => ({
              text: `${key === lang ? '✓ ' : ''}${label}`,
              onPress: () => setLang(key),
            })));
          }} />
          <Row emoji="📋" label="Conditions d'utilisation" onPress={() => navigation.navigate('Legal', { type: 'terms' })} />
          <Row emoji="🛡️" label="Politique de confidentialité" onPress={() => navigation.navigate('Legal', { type: 'privacy' })} />
        </View>

        <View style={{ backgroundColor:'#2D2D4E', borderRadius:18, paddingHorizontal:16, marginBottom:32 }}>
          <Row emoji="🚪" label="Déconnexion" onPress={handleLogout} danger />
        </View>

        <Text style={{ color:'#2D2D4E', textAlign:'center', fontSize:11, marginBottom:20 }}>
          Axon Link Drive v1.0.0
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
