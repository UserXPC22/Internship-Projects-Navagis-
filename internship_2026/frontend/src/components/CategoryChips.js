import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, ScrollView, Pressable, Text, View, Platform } from 'react-native';
import { X } from 'lucide-react-native';
import { C } from '../theme';

const CHIP_H = 38;

function Chip({ item, index, active, onPress, onLayout }) {
  const press = useRef(new Animated.Value(1)).current;
  const hover = useRef(new Animated.Value(0)).current;   
  const enter = useRef(new Animated.Value(0)).current;
  const { label, icon: Icon } = item;

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 320, delay: index * 45, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);

  const setHover = (on) => Animated.timing(hover, { toValue: on ? 1 : 0, duration: 170, useNativeDriver: false }).start();
  const to = (v) => Animated.spring(press, { toValue: v, friction: 6, tension: 220, useNativeDriver: true }).start();

  return (
    <Animated.View
      onLayout={onLayout}
      style={{
        opacity: enter,
        transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }, { scale: press }],
      }}
    >
      {/* red blur behind the chip on hover */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute', top: 3, left: 3, right: 3, bottom: -3, borderRadius: 99,
            backgroundColor: 'rgba(163,22,33,0.40)', opacity: hover,
          },
          Platform.OS === 'web' ? { filter: 'blur(9px)' } : null,
        ]}
      />
      <Pressable
        onPress={onPress}
        onPressIn={() => to(0.93)}
        onPressOut={() => to(1)}
        onHoverIn={() => setHover(true)}
        onHoverOut={() => setHover(false)}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
      >
        <Animated.View
          style={{
            flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, height: CHIP_H, borderRadius: 99,
            backgroundColor: active ? 'transparent' : C.creamLight,
            borderWidth: 1.5,
            // red outline pops in on hover (the active chip already has the red pill)
            borderColor: active ? 'transparent' : hover.interpolate({ inputRange: [0, 1], outputRange: [C.creamDeep, C.red] }),
            shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: active ? 0 : 0.12, shadowRadius: 4, elevation: active ? 0 : 4,
          }}
        >
          <Icon size={16} color={active ? C.creamLight : C.brown} />
          <Text style={{ fontSize: 13, fontWeight: '800', color: active ? C.creamLight : C.ink }}>{label}</Text>
          {active && <X size={14} color={C.creamLight} />}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}


export default function CategoryChips({ categories, activeKey, onSelect, onClear, top, left = 12, right = 12 }) {
  const layouts = useRef({});
  const activeRef = useRef(activeKey);
  const shownRef = useRef(false);
  const x = useRef(new Animated.Value(0)).current;
  const w = useRef(new Animated.Value(0)).current;
  const o = useRef(new Animated.Value(0)).current;

  const moveTo = useCallback((key) => {
    const l = layouts.current[key];
    if (!key || !l) return;
    if (!shownRef.current) {
      x.setValue(l.x); w.setValue(l.width);
      Animated.timing(o, { toValue: 1, duration: 180, useNativeDriver: false }).start();
      shownRef.current = true;
    } else {
      Animated.spring(x, { toValue: l.x, friction: 9, tension: 130, useNativeDriver: false }).start();
      Animated.spring(w, { toValue: l.width, friction: 9, tension: 130, useNativeDriver: false }).start();
    }
  }, []);

  useEffect(() => {
    activeRef.current = activeKey;
    if (activeKey) moveTo(activeKey);
    else if (shownRef.current) {
      Animated.timing(o, { toValue: 0, duration: 160, useNativeDriver: false }).start();
      shownRef.current = false;
    }
  }, [activeKey]);

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: top - 8, left, right, zIndex: 25 }}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 12, paddingHorizontal: 14 }}
      >
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute', top: 0, height: CHIP_H, borderRadius: 99, backgroundColor: C.red,
              left: x, width: w, opacity: o,
              shadowColor: C.red, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8,
            }}
          />
          {categories.map((c, i) => (
            <Chip
              key={c.key}
              item={c}
              index={i}
              active={c.key === activeKey}
              onPress={() => (c.key === activeKey ? onClear() : onSelect({ key: c.key }))}
              onLayout={(e) => {
                const { x: lx, width } = e.nativeEvent.layout;
                layouts.current[c.key] = { x: lx, width };
                if (activeRef.current === c.key) moveTo(c.key);
              }}
            />
          ))}
        </View>
      </ScrollView>
    </View>
  );
}