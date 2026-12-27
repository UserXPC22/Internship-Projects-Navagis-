import React from 'react';
import { Image, View, Text } from 'react-native';
import { C } from '../theme';

const LOGO_SOURCE = require('../../assets/Logo-red-transparent.png');

export default function Logo({ size = 40 }) {
  if (LOGO_SOURCE) {
    return <Image source={LOGO_SOURCE} style={{ width: size, height: size }} resizeMode="contain" />;
  }
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, borderStyle: 'dashed',
      borderColor: C.brown, backgroundColor: C.creamDeep, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: C.brown, fontSize: Math.max(9, size / 4), fontWeight: '600' }}>logo</Text>
    </View>
  );
}