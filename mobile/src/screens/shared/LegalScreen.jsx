import React from 'react';
import { View, Text, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const TERMS = `CONDITIONS GÉNÉRALES D'UTILISATION
Axon Link Drive — Niamey, Niger

Dernière mise à jour : Juin 2026

1. OBJET
Axon Link Drive est une plateforme de mise en relation entre passagers et chauffeurs particuliers à Niamey. L'application permet la négociation de prix en temps réel pour des courses de transport.

2. INSCRIPTION
- L'inscription se fait via numéro de téléphone et vérification OTP
- Les chauffeurs doivent fournir les informations de leur véhicule
- L'utilisateur garantit l'exactitude des informations fournies

3. FONCTIONNEMENT
- Le passager crée une demande de course avec un budget proposé
- Les chauffeurs à proximité peuvent faire des offres de prix
- Le passager accepte l'offre qui lui convient
- Le prix est convenu entre les deux parties avant le début de la course

4. PAIEMENT
- Le paiement de la course se fait en espèces directement au chauffeur
- Les abonnements chauffeur sont payés via MyNita (Mobile Money)
- Plans disponibles : Hebdomadaire (1 500 FCFA) et Mensuel (5 000 FCFA)

5. RESPONSABILITÉS
- Axon Link Drive est un intermédiaire technologique
- Les chauffeurs sont des prestataires indépendants
- L'application n'est pas responsable des dommages survenus pendant le trajet
- Les utilisateurs sont responsables de leur comportement

6. ÉVALUATION
- Après chaque course, le passager peut noter le chauffeur (1-5 étoiles)
- Les avis abusifs peuvent être signalés et masqués par l'administration
- Les chauffeurs avec des notes très basses peuvent être désactivés

7. ANNULATION
- L'annulation est gratuite avant l'acceptation d'une offre
- Après acceptation, les annulations fréquentes peuvent entraîner des restrictions

8. DONNÉES PERSONNELLES
- Voir notre Politique de Confidentialité pour le détail du traitement des données

9. CONTACT
- Email : support@axonlink.ne
- Application : Profil → Support`;

const PRIVACY = `POLITIQUE DE CONFIDENTIALITÉ
Axon Link Drive — Niamey, Niger

Dernière mise à jour : Juin 2026

1. DONNÉES COLLECTÉES
Nous collectons les données suivantes :
- Numéro de téléphone (authentification)
- Nom et email (profil)
- Position GPS (pendant les courses)
- Informations véhicule (chauffeurs)
- Historique des courses
- Évaluations et commentaires

2. UTILISATION DES DONNÉES
Vos données sont utilisées pour :
- Fournir le service de mise en relation
- Permettre le suivi GPS en temps réel des courses
- Calculer les itinéraires et distances
- Gérer les abonnements et paiements
- Améliorer la qualité du service
- Envoyer des notifications importantes

3. PARTAGE DES DONNÉES
- Votre nom et note sont visibles par l'autre partie pendant une course
- Votre numéro de téléphone est partagé avec votre chauffeur/passager
- Nous ne vendons jamais vos données à des tiers
- Les données peuvent être transmises aux autorités sur demande légale

4. GÉOLOCALISATION
- La position GPS est utilisée uniquement pendant les courses actives
- Le suivi en arrière-plan est activé uniquement pour les chauffeurs en service
- Vous pouvez désactiver la localisation à tout moment dans les paramètres

5. SÉCURITÉ
- Les données sont chiffrées en transit (HTTPS/TLS)
- Les mots de passe et tokens sont hashés
- L'accès aux données est restreint au personnel autorisé

6. VOS DROITS
Vous avez le droit de :
- Accéder à vos données personnelles
- Demander la correction de vos données
- Demander la suppression de votre compte
- Retirer votre consentement

7. CONSERVATION
- Les données de compte sont conservées tant que le compte est actif
- L'historique des courses est conservé 2 ans
- Les données de paiement sont conservées conformément aux obligations légales

8. CONTACT
Pour toute question sur vos données :
- Email : privacy@axonlink.ne
- Application : Profil → Support`;

export default function LegalScreen({ navigation, route }) {
  const type = route.params?.type || 'terms';
  const content = type === 'privacy' ? PRIVACY : TERMS;
  const title = type === 'privacy' ? 'Politique de confidentialité' : 'Conditions d\'utilisation';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1A1A2E' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderBottomColor: '#2D2D4E' }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 14 }}>
          <Text style={{ color: '#8A8A9A', fontSize: 22 }}>←</Text>
        </TouchableOpacity>
        <Text style={{ color: 'white', fontWeight: '600', fontSize: 16 }}>{title}</Text>
      </View>
      <ScrollView style={{ flex: 1, padding: 20 }}>
        <Text style={{ color: '#ddd', fontSize: 13, lineHeight: 22 }}>{content}</Text>
        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}
