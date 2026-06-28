const FAQ = [
  {
    keywords: ['bonjour', 'salut', 'hello', 'bonsoir', 'coucou', 'hi'],
    answer: 'Bonjour ! 👋 Je suis l\'assistant Axon Link Drive. Comment puis-je vous aider ?',
    suggestions: ['Comment ça marche ?', 'Les prix', 'Devenir chauffeur'],
  },
  {
    keywords: ['comment', 'marche', 'fonctionne', 'utiliser', 'principe'],
    answer: '🚗 Axon Link Drive, c\'est simple :\n\n1. Le passager entre sa destination et propose un budget\n2. Les chauffeurs à proximité reçoivent la demande\n3. Chacun propose son prix\n4. Le passager négocie et accepte la meilleure offre\n5. Le chauffeur vient le chercher\n\nTout se fait en temps réel !',
    suggestions: ['Les prix', 'Sécurité', 'Abonnements'],
  },
  {
    keywords: ['prix', 'tarif', 'coût', 'combien', 'cher', 'budget', 'negoci'],
    answer: '💰 Chez Axon Link Drive, les prix sont négociés directement entre vous et le chauffeur :\n\n• Vous proposez votre budget\n• Les chauffeurs font des contre-offres\n• Vous choisissez la meilleure offre\n\nPas de tarifs fixes, pas de frais cachés !',
    suggestions: ['Comment payer ?', 'Abonnements', 'Comment ça marche ?'],
  },
  {
    keywords: ['payer', 'paiement', 'mynita', 'mobile money', 'argent', 'airtel', 'zamani'],
    answer: '💳 Le paiement de la course se fait en espèces directement au chauffeur.\n\nPour les abonnements chauffeur, le paiement se fait via MyNita (Mobile Money) :\n• Airtel Money\n• Zamani Cash\n\nVous recevez une notification sur votre téléphone pour confirmer.',
    suggestions: ['Abonnements', 'Wallet chauffeur', 'Retrait'],
  },
  {
    keywords: ['abonnement', 'souscrire', 'hebdo', 'mensuel', 'semaine', 'mois'],
    answer: '📋 Les abonnements chauffeur Axon Link Drive :\n\n• Hebdomadaire : 1 500 FCFA / semaine\n• Mensuel : 5 000 FCFA / mois (économisez !)\n\nL\'abonnement est obligatoire pour recevoir des courses. Paiement simple via MyNita.',
    suggestions: ['Comment souscrire ?', 'Wallet', 'Devenir chauffeur'],
  },
  {
    keywords: ['chauffeur', 'devenir', 'inscription', 'inscrire', 'conducteur', 'travailler'],
    answer: '🚗 Pour devenir chauffeur Axon Link Drive :\n\n1. Téléchargez l\'app et créez un compte\n2. Choisissez le rôle "Chauffeur"\n3. Renseignez votre véhicule (type, marque, plaque)\n4. Souscrivez à un abonnement\n5. Commencez à recevoir des courses !\n\nAucun permis spécial requis.',
    suggestions: ['Abonnements', 'Wallet', 'Véhicules acceptés'],
  },
  {
    keywords: ['vehicule', 'voiture', 'moto', 'tricycle', 'type'],
    answer: '🏍️ Véhicules acceptés sur Axon Link Drive :\n\n• Moto\n• Tricycle (Kéké)\n• Berline (Sedan)\n• SUV / 4x4\n• Minivan\n\nChaque type est visible par le passager lors de la négociation.',
    suggestions: ['Devenir chauffeur', 'Comment ça marche ?'],
  },
  {
    keywords: ['wallet', 'solde', 'gains', 'retrait', 'retirer', 'encaiss'],
    answer: '💸 Votre wallet Axon Link Drive :\n\n• Les gains de chaque course sont crédités automatiquement\n• Consultez votre solde et historique dans Profil → Mon Wallet\n• Retirez vers votre Mobile Money à tout moment\n• Minimum de retrait : 1 000 FCFA\n\nLes retraits sont traités via MyNita.',
    suggestions: ['Comment retirer ?', 'Paiement', 'Abonnements'],
  },
  {
    keywords: ['securite', 'sécurité', 'sûr', 'sur', 'danger', 'confiance'],
    answer: '🛡️ Votre sécurité est notre priorité :\n\n• Tous les chauffeurs sont vérifiés\n• Suivi GPS en temps réel du trajet\n• Système de notation mutuelle (1-5 étoiles)\n• Historique complet de vos courses\n• Support disponible en cas de problème\n\nNotez toujours votre chauffeur après chaque course !',
    suggestions: ['Support', 'Noter un chauffeur', 'Annuler une course'],
  },
  {
    keywords: ['annuler', 'annulation', 'supprimer', 'cancel'],
    answer: '❌ Annulation de course :\n\n• Avant acceptation : annulation libre sans frais\n• Après acceptation : possible mais déconseillé\n• Les annulations fréquentes peuvent affecter votre note\n\nPour annuler, appuyez sur le bouton dans l\'écran de course.',
    suggestions: ['Comment ça marche ?', 'Sécurité', 'Support'],
  },
  {
    keywords: ['note', 'noter', 'étoile', 'etoile', 'avis', 'evaluation'],
    answer: '⭐ Système de notation :\n\n• Après chaque course, notez votre chauffeur de 1 à 5 étoiles\n• Ajoutez des tags : ponctuel, propre, sympa, conduite sûre...\n• Les meilleurs chauffeurs apparaissent dans le classement\n• Minimum 5 courses pour figurer au leaderboard',
    suggestions: ['Leaderboard', 'Sécurité', 'Comment ça marche ?'],
  },
  {
    keywords: ['support', 'aide', 'contact', 'probleme', 'problème', 'signaler'],
    answer: '📞 Besoin d\'aide ?\n\n• Email : support@axonlink.ne\n• Dans l\'app : Profil → Support\n• Signalement : vous pouvez masquer un avis inapproprié\n\nNotre équipe répond sous 24h.',
    suggestions: ['Sécurité', 'Annuler une course', 'Comment ça marche ?'],
  },
  {
    keywords: ['leaderboard', 'classement', 'meilleur', 'top'],
    answer: '🏆 Le classement Axon Link Drive met en avant les meilleurs chauffeurs :\n\n• Classés par note moyenne et nombre de courses\n• Minimum 5 courses pour apparaître\n• Les tags les plus reçus sont affichés\n• Badge "Abonné actif" pour les chauffeurs fiables\n\nConsultez le classement dans l\'onglet Chauffeurs / Classement.',
    suggestions: ['Noter un chauffeur', 'Devenir chauffeur'],
  },
  {
    keywords: ['niamey', 'niger', 'zone', 'couverture', 'disponible'],
    answer: '📍 Axon Link Drive est disponible à Niamey, Niger.\n\nNous couvrons toute la ville de Niamey et ses environs. L\'expansion vers d\'autres villes du Niger est prévue prochainement !',
    suggestions: ['Comment ça marche ?', 'Devenir chauffeur'],
  },
];

const FALLBACK = {
  answer: '🤔 Je n\'ai pas bien compris votre question. Essayez de reformuler ou choisissez un sujet ci-dessous.',
  suggestions: ['Comment ça marche ?', 'Les prix', 'Devenir chauffeur', 'Support'],
};

function findBestMatch(input) {
  const normalized = input.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  let bestMatch = null;
  let bestScore = 0;

  for (const faq of FAQ) {
    let score = 0;
    for (const keyword of faq.keywords) {
      const normalizedKeyword = keyword.normalize('NFD').replace(/[̀-ͯ]/g, '');
      if (normalized.includes(normalizedKeyword)) {
        score += normalizedKeyword.length;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatch = faq;
    }
  }

  return bestScore > 0 ? bestMatch : FALLBACK;
}

const askChatbot = async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message?.trim()) return res.status(400).json({ success: false, message: 'Message requis' });

    const match = findBestMatch(message.trim());

    res.json({
      success: true,
      data: {
        answer: match.answer,
        suggestions: match.suggestions || [],
      },
    });
  } catch (err) { next(err); }
};

module.exports = { askChatbot };
