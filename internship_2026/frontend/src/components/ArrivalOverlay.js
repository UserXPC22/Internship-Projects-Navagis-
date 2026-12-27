import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View, Text, Pressable } from 'react-native';
import { MapPin } from 'lucide-react-native';
import { C } from '../theme';



export default function ArrivalOverlay({ summary, onDone }) {
  const pop = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 260, useNativeDriver: false }),
      Animated.spring(pop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: false }),
    ]).start();
    const t = setTimeout(onDone, 12000); 
    return () => clearTimeout(t);
  }, []);

  const savedText = summary.saved === 'saved' ? 'Saved to your trip history'
    : summary.saved === 'saving' ? 'Saving to your trip history...'
    : summary.saved === 'login' ? 'Log in to keep a history of your trips'
    : 'Could not save this trip to your history';

  return (
    <Animated.View style={{
      position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 500, elevation: 60,
      alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10,
      backgroundColor: 'rgba(250, 246, 240, 0.97)', opacity: fade,
    }}>
      <Animated.View style={{
        width: 96, height: 96, borderRadius: 48, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center',
        transform: [{ scale: pop }], marginBottom: 6,
      }}>
        <MapPin size={44} color={C.cream} />
      </Animated.View>
      <Text style={{ fontSize: 44, fontWeight: '800', color: C.red, letterSpacing: -1 }}>Amping!</Text>
      <Text style={{ fontSize: 16, fontWeight: '700', color: C.ink, textAlign: 'center' }}>
        You've arrived{summary.destName ? ` at ${summary.destName}` : ''}
      </Text>
    
      <Text style={{ fontSize: 12, fontWeight: '600', color: summary.saved === 'error' ? C.red : C.brown }}>{savedText}</Text>
      <Pressable
        onPress={onDone}
        style={({ hovered }) => ({
          marginTop: 12, height: 44, paddingHorizontal: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center',
          backgroundColor: hovered ? '#85101a' : C.red,
        })}
      >
        <Text style={{ fontSize: 15, fontWeight: '800', color: C.cream }}>Done</Text>
      </Pressable>
    </Animated.View>
  );
}