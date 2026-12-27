import React from 'react';
import { StyleSheet, View, Text } from 'react-native';

export default function CebuMap() {
  return (
    <View style={styles.container}>
      
      <iframe
        title="Cebu Map"
        width="100%"
        height="100%"
        style={{ border: 0 }}
        loading="lazy"
        allowFullScreen
        src="https://www.google.com/maps/embed/v1/view?key=YOUR_API_KEY&center=10.3157,123.8854&zoom=14"
      ></iframe>
      
      
      <View style={styles.badge}>
        <Text style={styles.badgeText}>&#x1F4CD; Centered on Cebu City</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#e5e3df',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  badgeText: {
    fontWeight: '600',
    color: '#333',
  },
});