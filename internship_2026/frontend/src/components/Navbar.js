import React, { useState } from 'react';
import { View, Text, Pressable, Platform, StatusBar, useWindowDimensions } from 'react-native';
import { LogOut, ChevronDown } from 'lucide-react-native';
import Logo from './Logo';
import { useAuth } from '../context/AuthContext';
import { C } from '../theme';

export default function Navbar({ scrolled, onLogin, onSignup }) {
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : Platform.OS === 'ios' ? 44 : 0;
  const { width } = useWindowDimensions();
  const isNarrow = width < 400;

  const { user, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <View style={{
      position: 'absolute', top: 0, left: 0, right: 0, zIndex: 50,
      flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
      paddingHorizontal: isNarrow ? 16 : 28, 
      paddingTop: topInset + 16, 
      paddingBottom: 16,
      backgroundColor: scrolled ? 'rgba(255, 255, 255, 0.92)' : 'transparent',
      borderBottomWidth: scrolled ? 1 : 0,
      borderBottomColor: C.creamDeep,
      ...(scrolled && Platform.OS === 'web' ? { backdropFilter: 'blur(8px)' } : {}),
    }}>
      <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: isNarrow ? 6 : 10 }}>
        <Logo size={isNarrow ? 30 : 36} />
        <Text style={{ fontSize: isNarrow ? 18 : 22, fontWeight: '800', color: C.ink }}>
          Jeep<Text style={{ color: C.red }}>GO</Text>
        </Text>
      </Pressable>

      
      {!user ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: isNarrow ? 8 : 12 }}>
          <Pressable
            onPress={onLogin}
            style={({ hovered }) => ({
              paddingHorizontal: isNarrow ? 14 : 20, 
              paddingVertical: 8, 
              borderRadius: 99,
              borderWidth: 1.5, 
              borderColor: C.ink,
              backgroundColor: hovered ? C.creamDeep : 'transparent',
            })}
          >
            <Text style={{ fontWeight: '800', color: C.ink, fontSize: isNarrow ? 12 : 14 }}>Log In</Text>
          </Pressable>

          <Pressable
            onPress={onSignup}
            style={({ hovered }) => ({
              paddingHorizontal: isNarrow ? 14 : 20, 
              paddingVertical: 8, 
              borderRadius: 99,
              backgroundColor: hovered ? '#85101a' : C.red,
            })}
          >
            <Text style={{ fontWeight: '800', color: C.cream, fontSize: isNarrow ? 12 : 14 }}>Sign Up</Text>
          </Pressable>
        </View>
      ) : (
        <View style={{ position: 'relative' }}>
          <Pressable
            onPress={() => setMenuOpen((o) => !o)}
            style={({ hovered }) => ({
              flexDirection: 'row', alignItems: 'center', gap: 8,
              paddingHorizontal: isNarrow ? 12 : 16, paddingVertical: 8, borderRadius: 99,
              backgroundColor: hovered ? C.creamDeep : C.cream,
              borderWidth: 1, borderColor: C.creamDeep,
            })}
          >
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: C.cream, fontWeight: '800', fontSize: 12 }}>
                {(user.full_name || 'U').charAt(0).toUpperCase()}
              </Text>
            </View>
            {!isNarrow && (
              <Text style={{ fontWeight: '800', color: C.ink, fontSize: 14 }}>
                Hello, {user.full_name ? user.full_name.split(' ')[0] : 'User'}
              </Text>
            )}
            <ChevronDown size={14} color={C.brown} />
          </Pressable>

          {menuOpen && (
            <View style={{
              position: 'absolute', top: 46, right: 0, width: 220, zIndex: 60, padding: 12, gap: 10,
              backgroundColor: '#ffffff', borderRadius: 14, borderWidth: 1, borderColor: C.creamDeep,
              boxShadow: '0 12px 30px rgba(0, 0, 0, 0.18)',
            }}>
              <View style={{ gap: 2, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: C.creamDeep }}>
                <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }} numberOfLines={1}>{user.full_name}</Text>
                <Text style={{ fontSize: 11, color: C.brown }} numberOfLines={1}>{user.email}</Text>
              </View>
              <Pressable
                onPress={() => { setMenuOpen(false); logout(); }}
                style={({ hovered }) => ({
                  flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 8, borderRadius: 8,
                  backgroundColor: hovered ? C.creamDeep : C.cream,
                })}
              >
                <LogOut size={15} color={C.red} />
                <Text style={{ fontSize: 13, fontWeight: '800', color: C.red }}>Log out</Text>
              </Pressable>
            </View>
          )}
        </View>
      )}
    </View>
  );
}