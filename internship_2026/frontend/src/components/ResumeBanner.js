import React from 'react';
import { View, Text, Pressable, Platform, StatusBar } from 'react-native';
import { Navigation } from 'lucide-react-native';
import { C } from '../theme';



export default function ResumeBanner({ saved, onResume, onDiscard }) {
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 44;
  const dest = saved?.meta?.dest?.name;
  return (
    <View style={{
      position: 'absolute', top: topInset + 8, left: 12, right: 12, zIndex: 400, elevation: 40,
      flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16,
      backgroundColor: C.creamLight, borderWidth: 1.5, borderColor: C.red,
      shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.18, shadowRadius: 10,
    }}>
      <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' }}>
        <Navigation size={16} color={C.cream} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>Trip in progress</Text>
        <Text numberOfLines={1} style={{ fontSize: 12, color: C.brown }}>{saved.trip.code}{dest ? ` to ${dest}` : ''}</Text>
      </View>
      <Pressable onPress={onDiscard} hitSlop={6} style={{ paddingHorizontal: 8, paddingVertical: 8 }}>
        <Text style={{ fontSize: 12, fontWeight: '800', color: C.brown }}>Discard</Text>
      </Pressable>
      <Pressable onPress={onResume} style={({ hovered }) => ({ height: 36, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: hovered ? '#85101a' : C.red })}>
        <Text style={{ fontSize: 13, fontWeight: '800', color: C.cream }}>Resume</Text>
      </Pressable>
    </View>
  );
}