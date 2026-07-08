import React from 'react';
import { Platform, View, Text } from 'react-native';

const MapPlaceholder = ({ style, children }) => (
  <View style={[{ backgroundColor: '#12121F', alignItems: 'center', justifyContent: 'center' }, style]}>
    <Text style={{ fontSize: 32, marginBottom: 8 }}>🗺️</Text>
    <Text style={{ color: '#6B6B80', fontSize: 13 }}>Carte disponible sur mobile</Text>
    {children}
  </View>
);

const Noop = () => null;

let MapView, Marker, Polyline;

if (Platform.OS === 'web') {
  MapView  = MapPlaceholder;
  Marker   = Noop;
  Polyline = Noop;
} else {
  const RNMaps = require('react-native-maps');
  MapView  = RNMaps.default;
  Marker   = RNMaps.Marker;
  Polyline = RNMaps.Polyline;
}

export { Marker, Polyline };
export default MapView;
