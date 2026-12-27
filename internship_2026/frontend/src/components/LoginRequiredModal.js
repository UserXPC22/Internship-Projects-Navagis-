import React, { useEffect, useRef } from 'react';
import { Modal, View, Text, Pressable, Platform, Animated } from 'react-native';
import { Bookmark, X } from 'lucide-react-native';
import { C } from '../theme';

export default function LoginRequiredModal({ onLogin, onSignup, onClose }) {
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 80,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();

    if (Platform.OS !== 'web') return undefined;
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose, scaleAnim, opacityAnim]);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <Pressable
          onPress={onClose}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(32, 33, 36, 0.55)' }}
        />

        <Animated.View style={{
          width: '100%',
          maxWidth: 380,
          backgroundColor: '#ffffff',
          borderRadius: 24,
          padding: 28,
          alignItems: 'center',
          gap: 14,
          boxShadow: '0 30px 80px rgba(0, 0, 0, 0.35)',
          transform: [{ scale: scaleAnim }],
          opacity: opacityAnim,
        }}>
          <Pressable onPress={onClose} accessibilityLabel="Close" hitSlop={10} style={{ position: 'absolute', top: 16, right: 16 }}>
            <X size={20} color={C.brown} />
          </Pressable>

          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(163, 22, 33, 0.10)', alignItems: 'center', justifyContent: 'center' }}>
            <Bookmark size={30} color={C.red} />
          </View>

          <Text style={{ fontSize: 22, fontWeight: '800', color: C.ink, textAlign: 'center' }}>Log in to save trips</Text>
          <Text style={{ fontSize: 14, color: C.brown, textAlign: 'center', lineHeight: 20 }}>
            Bookmarks are saved to your account, so you can rerun your usual commute in one tap. Log in or create a free account to continue.
          </Text>

          <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 6 }}>
            <Pressable
              onPress={onLogin}
              style={({ hovered }) => ({ alignItems: 'center', paddingVertical: 14, borderRadius: 12, backgroundColor: hovered ? '#85101a' : C.red })}
            >
              <Text style={{ color: C.cream, fontWeight: '800', fontSize: 15 }}>Log in</Text>
            </Pressable>
            <Pressable
              onPress={onSignup}
              style={({ hovered }) => ({
                alignItems: 'center', paddingVertical: 13, borderRadius: 12, borderWidth: 2, borderColor: C.red,
                backgroundColor: hovered ? C.creamDeep : 'transparent',
              })}
            >
              <Text style={{ color: C.red, fontWeight: '800', fontSize: 15 }}>Create account</Text>
            </Pressable>
            <Pressable onPress={onClose} style={{ alignItems: 'center', paddingVertical: 6 }}>
              <Text style={{ color: C.brown, fontWeight: '700', fontSize: 13 }}>Maybe later</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}