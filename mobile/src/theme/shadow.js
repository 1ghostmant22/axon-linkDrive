import { Platform } from 'react-native';

/**
 * Génère des ombres cross-platform.
 * Sur web  → boxShadow CSS (évite le warning "shadow* deprecated" de react-native-web)
 * Sur iOS  → shadowColor / shadowOffset / shadowOpacity / shadowRadius
 * Android  → elevation
 */
export function shadow(color = '#000', opacity = 0.3, radius = 8, offsetY = 4) {
  if (Platform.OS === 'web') {
    const hex = color.replace('#', '');
    const r = parseInt(hex.length === 3 ? hex[0] + hex[0] : hex.slice(0, 2), 16);
    const g = parseInt(hex.length === 3 ? hex[1] + hex[1] : hex.slice(2, 4), 16);
    const b = parseInt(hex.length === 3 ? hex[2] + hex[2] : hex.slice(4, 6), 16);
    return { boxShadow: `0px ${offsetY}px ${radius}px rgba(${r},${g},${b},${opacity})` };
  }
  return {
    shadowColor: color,
    shadowOffset: { width: 0, height: offsetY },
    shadowOpacity: opacity,
    shadowRadius: radius,
    elevation: Math.round(radius * 0.6),
  };
}
