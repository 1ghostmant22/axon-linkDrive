import { Platform } from 'react-native';

// Sur web, les polices React Native apparaissent petites sur un écran desktop.
// Ce multiplicateur les agrandit proportionnellement sans casser les layouts.
const WEB_SCALE = Platform.OS === 'web' ? 1.22 : 1;

/** Taille de police adaptée web/mobile */
export const f = (size) => Math.round(size * WEB_SCALE);

/** Espacements adaptés web/mobile (padding, margin, gap) */
export const sp = (size) => Platform.OS === 'web' ? Math.round(size * 1.1) : size;
