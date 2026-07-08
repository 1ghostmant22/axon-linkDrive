import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Platform } from 'react-native';
import ScreenLayout from '../../components/ScreenLayout';
import { f } from '../../theme/fonts';

const C = { bg: '#0D0D1A', card: '#12121F', accent: '#E8593C', fg: '#EEEEF5', muted: '#6B6B80', border: '#1E1E3A' };

const SECTIONS_TERMS = [
  {
    title: '1. Objet',
    body: 'Axon Link Drive est une plateforme de mise en relation entre passagers et chauffeurs particuliers à Niamey. L\'application permet la négociation de prix en temps réel pour des courses de transport.',
  },
  {
    title: '2. Inscription',
    bullets: [
      'L\'inscription se fait via numéro de téléphone et vérification OTP',
      'Les chauffeurs doivent fournir les informations de leur véhicule',
      'L\'utilisateur garantit l\'exactitude des informations fournies',
    ],
  },
  {
    title: '3. Fonctionnement',
    bullets: [
      'Le passager crée une demande de course avec un budget proposé',
      'Les chauffeurs à proximité peuvent faire des offres de prix',
      'Le passager accepte l\'offre qui lui convient',
      'Le prix est convenu entre les deux parties avant le début de la course',
    ],
  },
  {
    title: '4. Paiement',
    bullets: [
      'Le paiement de la course se fait en espèces directement au chauffeur',
      'Les abonnements chauffeur sont payés via MyNita (Mobile Money)',
      'Plans disponibles : Hebdomadaire (1 500 FCFA) et Mensuel (5 000 FCFA)',
    ],
  },
  {
    title: '5. Responsabilités',
    bullets: [
      'Axon Link Drive est un intermédiaire technologique',
      'Les chauffeurs sont des prestataires indépendants',
      'L\'application n\'est pas responsable des dommages survenus pendant le trajet',
      'Les utilisateurs sont responsables de leur comportement',
    ],
  },
  {
    title: '6. Évaluation',
    bullets: [
      'Après chaque course, le passager peut noter le chauffeur (1-5 étoiles)',
      'Les avis abusifs peuvent être signalés et masqués par l\'administration',
      'Les chauffeurs avec des notes très basses peuvent être désactivés',
    ],
  },
  {
    title: '7. Annulation',
    bullets: [
      'L\'annulation est gratuite avant l\'acceptation d\'une offre',
      'Après acceptation, les annulations fréquentes peuvent entraîner des restrictions',
    ],
  },
  {
    title: '8. Données personnelles',
    body: 'Voir notre Politique de Confidentialité pour le détail du traitement des données.',
  },
  {
    title: '9. Contact',
    bullets: [
      'Email : support@axonlink.ne',
      'Application : Profil → Support',
    ],
  },
];

const SECTIONS_PRIVACY = [
  {
    title: '1. Données collectées',
    bullets: [
      'Numéro de téléphone (authentification)',
      'Nom et email (profil)',
      'Position GPS (pendant les courses)',
      'Informations véhicule (chauffeurs)',
      'Historique des courses',
      'Évaluations et commentaires',
    ],
  },
  {
    title: '2. Utilisation des données',
    bullets: [
      'Fournir le service de mise en relation',
      'Permettre le suivi GPS en temps réel des courses',
      'Calculer les itinéraires et distances',
      'Gérer les abonnements et paiements',
      'Améliorer la qualité du service',
      'Envoyer des notifications importantes',
    ],
  },
  {
    title: '3. Partage des données',
    bullets: [
      'Votre nom et note sont visibles par l\'autre partie pendant une course',
      'Votre numéro de téléphone est partagé avec votre chauffeur/passager',
      'Nous ne vendons jamais vos données à des tiers',
      'Les données peuvent être transmises aux autorités sur demande légale',
    ],
  },
  {
    title: '4. Géolocalisation',
    bullets: [
      'La position GPS est utilisée uniquement pendant les courses actives',
      'Le suivi en arrière-plan est activé uniquement pour les chauffeurs en service',
      'Vous pouvez désactiver la localisation à tout moment dans les paramètres',
    ],
  },
  {
    title: '5. Sécurité',
    bullets: [
      'Les données sont chiffrées en transit (HTTPS/TLS)',
      'Les mots de passe et tokens sont hashés',
      'L\'accès aux données est restreint au personnel autorisé',
    ],
  },
  {
    title: '6. Vos droits',
    bullets: [
      'Accéder à vos données personnelles',
      'Demander la correction de vos données',
      'Demander la suppression de votre compte',
      'Retirer votre consentement',
    ],
  },
  {
    title: '7. Conservation',
    bullets: [
      'Les données de compte sont conservées tant que le compte est actif',
      'L\'historique des courses est conservé 2 ans',
      'Les données de paiement sont conservées conformément aux obligations légales',
    ],
  },
  {
    title: '8. Contact',
    bullets: [
      'Email : privacy@axonlink.ne',
      'Application : Profil → Support',
    ],
  },
];

function Section({ title, body, bullets }) {
  return (
    <View style={{ marginBottom: 20, backgroundColor: C.card, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: C.border }}>
      <Text style={{ color: C.accent, fontSize: f(15), fontWeight: '700', marginBottom: 10 }}>{title}</Text>
      {body && <Text style={{ color: C.fg, fontSize: f(14), lineHeight: f(22) }}>{body}</Text>}
      {bullets && bullets.map((b, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6 }}>
          <Text style={{ color: C.accent, fontSize: f(14), marginRight: 8, marginTop: 2 }}>•</Text>
          <Text style={{ color: C.fg, fontSize: f(14), lineHeight: f(22), flex: 1 }}>{b}</Text>
        </View>
      ))}
    </View>
  );
}

export default function LegalScreen({ navigation, route }) {
  const type = route.params?.type || 'terms';
  const isTerms = type === 'terms';
  const title = isTerms ? 'Conditions d\'utilisation' : 'Politique de confidentialité';
  const sections = isTerms ? SECTIONS_TERMS : SECTIONS_PRIVACY;
  const [tab, setTab] = useState(type);

  return (
    <ScreenLayout navigation={navigation} title="Mentions légales" bgColor="#0D0D1A">
      {/* Header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: C.border }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginRight: 14, padding: 4 }}>
          <Text style={{ color: C.accent, fontSize: f(24) }}>←</Text>
        </TouchableOpacity>
        <Text style={{ color: C.fg, fontWeight: '700', fontSize: f(18), flex: 1 }}>{tab === 'terms' ? 'Conditions d\'utilisation' : 'Politique de confidentialité'}</Text>
      </View>

      {/* Onglets */}
      <View style={{ flexDirection: 'row', margin: 16, backgroundColor: C.card, borderRadius: 14, padding: 4, borderWidth: 1, borderColor: C.border }}>
        {[
          { key: 'terms',   label: '📋 Conditions' },
          { key: 'privacy', label: '🛡️ Confidentialité' },
        ].map(t => (
          <TouchableOpacity key={t.key} onPress={() => setTab(t.key)}
            style={{ flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center',
              backgroundColor: tab === t.key ? C.accent : 'transparent' }}>
            <Text style={{ color: tab === t.key ? '#fff' : C.muted, fontSize: f(13), fontWeight: '600' }}>{t.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}>
        <Text style={{ color: C.muted, fontSize: f(12), marginBottom: 16 }}>
          Axon Link Drive — Niamey, Niger · Dernière mise à jour : Juin 2026
        </Text>
        {(tab === 'terms' ? SECTIONS_TERMS : SECTIONS_PRIVACY).map((s, i) => (
          <Section key={i} {...s} />
        ))}
      </ScrollView>
    </ScreenLayout>
  );
}
