import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { LayoutDashboard, Route, Bookmark, Settings } from 'lucide-react-native';
import Logo from './Logo';
import { C } from '../theme';

const TABS = [
  { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { key: 'routes', label: 'Routes', icon: Route },
  { key: 'bookmark', label: 'Trips', icon: Bookmark },
  { key: 'settings', label: 'Settings', icon: Settings },
];

function Tab({ tab, active, onPress }) {
  const [hovered, setHovered] = useState(false);
  const Icon = tab.icon;
  const on = active === tab.key;

  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      accessibilityLabel={tab.label}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 2,
        paddingVertical: 6,
        borderRadius: 12,
        backgroundColor: on ? 'rgba(163, 22, 33, 0.10)' : hovered ? 'rgba(163, 22, 33, 0.04)' : 'transparent',
        transform: [{ scale: pressed ? 0.95 : 1 }],
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
      })}
    >
      <Icon
        size={20}
        color={on ? C.red : hovered ? C.redDark : C.brown}
        strokeWidth={on ? 2.4 : 2}
      />
      <Text style={{
        fontSize: 10,
        fontWeight: on ? '800' : '600',
        color: on ? C.red : hovered ? C.redDark : C.brown,
        transition: 'color 0.2s ease',
      }}>
        {tab.label}
      </Text>
    </Pressable>
  );
}

export default function TopNav({ active, onSelectTab, onHome }) {
  return (
    <View style={{
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: C.creamLight,
      borderBottomWidth: 1,
      borderBottomColor: C.creamDeep,
      position: 'relative',
      zIndex: 50,
    }}>
      <Pressable
        onPress={onHome}
        accessibilityLabel="Home"
        style={({ pressed }) => ({
          transform: [{ scale: pressed ? 0.92 : 1 }],
          transition: 'transform 0.15s ease',
        })}
      >
        <Logo size={36} />
      </Pressable>
      <View style={{ flex: 1, flexDirection: 'row', gap: 2 }}>
        {TABS.map((t) => (
          <Tab key={t.key} tab={t} active={active} onPress={() => onSelectTab(t.key)} />
        ))}
      </View>
    </View>
  );
}