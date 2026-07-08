import React from 'react';
import { View, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

/**
 * Sur web : div HTML natif avec overflowY auto — scroll garanti à la souris.
 * Sur mobile : SafeAreaView + ScrollView natif.
 */
export default function WebScrollView({
  children,
  safeStyle,
  contentStyle,
  scrollProps = {},
  webBg = '#08080F',
}) {
  if (Platform.OS === 'web') {
    return (
      <div style={{
        height: '100vh',
        overflowY: 'auto',
        backgroundColor: webBg,
        boxSizing: 'border-box',
      }}>
        <div style={contentStyle ? {
          paddingTop: contentStyle.paddingTop || contentStyle.padding || 20,
          paddingBottom: contentStyle.paddingBottom || contentStyle.padding || 60,
          paddingLeft: contentStyle.paddingHorizontal || contentStyle.padding || 20,
          paddingRight: contentStyle.paddingHorizontal || contentStyle.padding || 20,
        } : { padding: '20px', paddingBottom: '60px' }}>
          {children}
        </div>
      </div>
    );
  }

  return (
    <SafeAreaView style={safeStyle}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={contentStyle}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        {...scrollProps}
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
