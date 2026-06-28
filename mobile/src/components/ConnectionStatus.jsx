import React, { useState, useEffect } from 'react';
import { View, Text, Animated } from 'react-native';
import { isSocketConnected, onSocketStatusChange } from '../services/socket.service';

export default function ConnectionStatus() {
  const [connected, setConnected] = useState(isSocketConnected());
  const [visible, setVisible] = useState(false);
  const opacity = useState(new Animated.Value(0))[0];

  useEffect(() => {
    const unsubscribe = onSocketStatusChange((status) => {
      setConnected(status);
      if (!status) {
        setVisible(true);
        Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true }).start();
      } else {
        // Afficher brièvement "Reconnecté" puis masquer
        setVisible(true);
        Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
        setTimeout(() => {
          Animated.timing(opacity, { toValue: 0, duration: 500, useNativeDriver: true }).start(() => {
            setVisible(false);
          });
        }, 2000);
      }
    });
    return unsubscribe;
  }, []);

  if (!visible) return null;

  return (
    <Animated.View style={{
      position: 'absolute', top: 50, left: 20, right: 20, zIndex: 1000,
      opacity,
    }}>
      <View style={{
        backgroundColor: connected ? '#22C55E' : '#E74C3C',
        borderRadius: 12, paddingVertical: 10, paddingHorizontal: 16,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3, shadowRadius: 8, elevation: 8,
      }}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: 'white' }} />
        <Text style={{ color: 'white', fontSize: 13, fontWeight: '600' }}>
          {connected ? 'Connexion rétablie' : 'Connexion perdue — reconnexion...'}
        </Text>
      </View>
    </Animated.View>
  );
}
