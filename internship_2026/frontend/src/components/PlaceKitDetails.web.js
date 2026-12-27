import React from 'react';
import { View, Text } from 'react-native';
import { kitTheme } from '../utils/kitTheme';
import { C } from '../theme';

class KitBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error) { console.warn('Places details element failed:', error); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}


export default function PlaceKitDetails({ place }) {
  return (
    <KitBoundary
      key={place.id}
      fallback={(
        <View style={{ padding: 16, gap: 6 }}>
          <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{place.name}</Text>
          <Text style={{ color: C.brown, fontSize: 13 }}>{place.address || 'Details unavailable right now.'}</Text>
        </View>
      )}
    >
      <gmp-place-details-compact style={{ width: '100%', display: 'block', ...kitTheme }}>
        <gmp-place-details-place-request place={place.id}></gmp-place-details-place-request>
        <gmp-place-all-content></gmp-place-all-content>
      </gmp-place-details-compact>
    </KitBoundary>
  );
}
