import React from 'react';
import { View, Platform, ImageBackground, StyleSheet } from 'react-native';
import HeroVideo from './HeroVideo';
import { C } from '../../theme';

export default function HeroBackground() {
  if (Platform.OS === 'web') {
    return (
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
        <HeroVideo />
      
        <View
          style={{
            position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
            backgroundColor: 'transparent',
            backgroundImage:
              'radial-gradient(ellipse at center, rgba(255,248,235,0.92) 0%, rgba(255,248,235,0.7) 45%, rgba(255,248,235,0.15) 100%)',
          }}
        />
      </View>
    );
  }

  
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.cream }}>
      <ImageBackground
        
        source={require('./hero-poster.jpg')} 
        resizeMode="cover"
        style={StyleSheet.absoluteFill}
      >
     
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(255, 248, 235, 0.82)',
          }}
        />
      </ImageBackground>
    </View>
  );
}