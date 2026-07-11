import { Alert, Platform } from 'react-native';
import Toast from 'react-native-toast-message';

// Alert.alert() n'est pas implémenté par react-native-web : sur le web (Vercel),
// tout appel Alert.alert() est silencieux — aucun retour visuel pour l'utilisateur.
// Ces deux helpers basculent sur Toast / window.confirm côté web, et gardent le
// comportement natif habituel (Alert.alert) sur iOS/Android.

// Alerte informative simple (remplace Alert.alert(title, message) sans boutons).
export function notify(title, message, type = 'error') {
  if (Platform.OS === 'web') {
    Toast.show({ type, text1: title, text2: message, visibilityTime: 3500 });
  } else {
    Alert.alert(title, message);
  }
}

// Confirmation oui/non (remplace Alert.alert avec un bouton Annuler + un bouton d'action).
// Retourne une Promise<boolean> résolue à true si l'utilisateur confirme.
export function confirmAsync(title, message, { confirmText = 'Confirmer', cancelText = 'Annuler', destructive = false } = {}) {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: cancelText, style: 'cancel', onPress: () => resolve(false) },
      { text: confirmText, style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
