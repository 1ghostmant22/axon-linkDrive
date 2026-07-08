import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, Platform } from 'react-native';
import { f } from '../theme/fonts';

const COUNTRY_CODE = '+227';

const C = {
  card2:   '#141425',
  accent:  '#E8593C',
  fg:      '#F0F0FA',
  muted:   '#5A5A72',
  border2: '#252540',
};

export default function PhoneInput({ value, onChangeText, style, containerStyle, bgColor, ...props }) {
  const [focused, setFocused] = useState(false);
  const bg = bgColor || C.card2;

  return (
    <View style={[s.container, { backgroundColor: bg }, focused && s.focused, containerStyle]}>
      <Text style={s.flag}>🇳🇪</Text>
      <Text style={s.code}>{COUNTRY_CODE}</Text>
      <View style={s.sep} />
      <TextInput
        style={[s.input, style, Platform.OS === 'web' && { outlineStyle: 'none', backgroundColor: 'transparent', borderWidth: 0 }]}
        value={value}
        onChangeText={onChangeText}
        placeholder="XX XX XX XX"
        placeholderTextColor={C.muted}
        keyboardType="phone-pad"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        {...props}
      />
    </View>
  );
}

export const withCountryCode = (localNumber) =>
  COUNTRY_CODE + localNumber.replace(/\s/g, '');

const s = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.card2,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: C.border2,
    paddingHorizontal: 18,
    paddingVertical: 18,
    minHeight: 64,
  },
  focused: {
    borderColor: C.accent,
    backgroundColor: `${C.accent}08`,
  },
  flag: { fontSize: f(22), marginRight: 8 },
  code: { color: C.fg, fontSize: f(18), fontWeight: '700', marginRight: 12 },
  sep:  { width: 1.5, height: 24, backgroundColor: C.border2, marginRight: 12 },
  input: { color: '#F0F0FA', fontSize: f(18), flex: 1, minHeight: 28 },
});
