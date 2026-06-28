import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import fr from './fr';
import ha from './ha';
import zr from './zr';

const LANGS = { fr, ha, zr };
const LANG_LABELS = { fr: 'Français', ha: 'Haoussa', zr: 'Zarma' };

export const useI18n = create((set, get) => ({
  lang: 'fr',
  translations: fr,

  t: (key) => {
    const keys = key.split('.');
    let val = get().translations;
    for (const k of keys) {
      val = val?.[k];
      if (val === undefined) {
        // Fallback to French
        let fallback = fr;
        for (const fk of keys) fallback = fallback?.[fk];
        return fallback || key;
      }
    }
    return val || key;
  },

  setLang: async (lang) => {
    if (!LANGS[lang]) return;
    set({ lang, translations: LANGS[lang] });
    await AsyncStorage.setItem('app_lang', lang);
  },

  loadLang: async () => {
    const saved = await AsyncStorage.getItem('app_lang');
    if (saved && LANGS[saved]) {
      set({ lang: saved, translations: LANGS[saved] });
    }
  },
}));

export { LANG_LABELS };
