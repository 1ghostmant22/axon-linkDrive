import { Platform } from 'react-native';

const WEB_SCALE = 1;

/** Taille de police — identique web et mobile */
export const f = (size) => Math.round(size * WEB_SCALE);

/** Espacements */
export const sp = (size) => size;
