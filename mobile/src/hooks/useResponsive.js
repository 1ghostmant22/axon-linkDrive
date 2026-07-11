import { useWindowDimensions } from 'react-native';

export const BP = { sm: 480, md: 768, lg: 1024, xl: 1280 };

export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isMobile  = width < BP.sm;
  const isTablet  = width >= BP.sm && width < BP.lg;
  const isDesktop = width >= BP.lg;

  return {
    width,
    height,
    isMobile,
    isTablet,
    isDesktop,
    // Largeur max du contenu (centrée sur desktop)
    contentMaxWidth: isDesktop ? 1100 : isTablet ? width : width,
    // Padding horizontal adaptatif
    px: isDesktop ? 48 : isTablet ? 28 : 16,
    // Nombre de colonnes pour les listes
    numCols: isDesktop ? 2 : 1,
    // Taille de police scalée
    fs: (size) => {
      if (isDesktop) return Math.round(size * 0.88);
      if (isTablet)  return Math.round(size * 0.94);
      return size;
    },
  };
}
