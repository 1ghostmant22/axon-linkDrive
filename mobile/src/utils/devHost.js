import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Retourne l'hôte du serveur de développement détecté automatiquement.
 * Expo Go connaît l'IP de la machine hôte via hostUri — on réutilise cette IP
 * pour le backend, qui tourne sur le même PC/Mac.
 *
 * Ordre de priorité :
 *   1. Constants.expoConfig.hostUri  (SDK 45+, Expo Go)
 *   2. Constants.manifest2.debuggerHost (fallback SDK ancien)
 *   3. Constants.manifest.debuggerHost  (fallback très ancien)
 *   4. apiUrl hardcodé dans app.json extra
 *   5. "localhost" (émulateur Android / web)
 */
export function getDevHost() {
  if (Platform.OS === 'web') return 'localhost';

  // Expo Go fournit hostUri sous la forme "192.168.x.x:8081"
  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.manifest2?.extra?.expoClient?.hostUri ??
    Constants.manifest?.debuggerHost ??
    null;

  if (hostUri) {
    // Supprimer le préfixe "exp://" éventuel et le port
    const raw = hostUri.replace(/^exp:\/\//, '').split(':')[0].split('/')[0];
    if (raw && raw !== 'localhost' && raw !== '127.0.0.1') return raw;
  }

  // Émulateur Android → la machine hôte est accessible via 10.0.2.2
  // (on ne peut pas le détecter sûrement, on tente localhost d'abord)
  return 'localhost';
}

export function getDevApiUrl(port = 5000) {
  const host = getDevHost();
  return `http://${host}:${port}/api/v1`;
}

export function getDevSocketUrl(port = 5000) {
  const host = getDevHost();
  return `http://${host}:${port}`;
}
