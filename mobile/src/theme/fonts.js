import { Dimensions } from 'react-native';

const scale = () => {
  const w = Dimensions.get('window').width;
  if (w >= 1024) return 0.88;
  if (w >= 768)  return 0.94;
  return 1;
};

/** Taille de police — s'adapte à la largeur d'écran */
export const f = (size) => Math.round(size * scale());

/** Espacements */
export const sp = (size) => size;
