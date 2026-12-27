import React, { useState, useRef } from 'react';
import { View, Text, Pressable, Animated, useWindowDimensions } from 'react-native';
import { Layers, ChevronRight } from 'lucide-react-native';
import { C } from '../theme';

const HEADER_H = 42;
const CONTENT_H = 112; 

export default function MapLegend({ top = 65, defaultCollapsed = true }) {
  const { width: screenW } = useWindowDimensions();
  const mobile = screenW < 900;

  
  const phoneOpenWidth = 164;
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const animController = useRef(new Animated.Value(defaultCollapsed ? 0 : 1)).current;

  const toggleCollapse = () => {
    if (!mobile) return; 
    const toValue = collapsed ? 1 : 0;
    setCollapsed(!collapsed);
    Animated.timing(animController, {
      toValue,
      duration: 250,
      useNativeDriver: false,
    }).start();
  };

  const mobileWidthAnim = animController.interpolate({ inputRange: [0, 1], outputRange: [HEADER_H, phoneOpenWidth] });
  const mobileHeightAnim = animController.interpolate({ inputRange: [0, 1], outputRange: [HEADER_H, HEADER_H + CONTENT_H] });

  const opacityAnim = animController.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0, 0, 1],
  });

  const chevronRotation = animController.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  
  if (!mobile) {
    return (
      <View style={{
        position: 'absolute',
        bottom: 20,
        left: 12,
        width: 185,
        backgroundColor: C.creamLight,
        borderRadius: 14,
        borderWidth: 1.5,
        borderColor: C.creamDeep,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.12,
        shadowRadius: 6,
        elevation: 5,
        overflow: 'hidden',
        zIndex: 15,
      }}>
        
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          height: HEADER_H,
          paddingHorizontal: 8,
          gap: 6,
        }}>
          <View style={{
            width: 30,
            height: 30,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: C.cream,
            borderRadius: 8,
          }}>
            <Layers size={16} color={C.brown} />
          </View>
          <Text numberOfLines={1} style={{ flex: 1, fontSize: 13, fontWeight: '800', color: C.ink }}>
            Map Legend
          </Text>
        </View>

        
        <View style={{ paddingHorizontal: 12, paddingBottom: 12, paddingTop: 4, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 16, height: 4, backgroundColor: '#3B7A57', borderRadius: 2 }} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.ink }}>Jeepney Route</Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 16, height: 2, borderWidth: 1, borderColor: '#1A73E8', borderStyle: 'dashed' }} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.ink }}>Walking Path</Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 16, height: 4, backgroundColor: '#D69E2E', borderRadius: 2 }} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.ink }}>Slow Traffic</Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={{ width: 16, height: 4, backgroundColor: '#A31621', borderRadius: 2 }} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: C.ink }}>Heavy Traffic</Text>
          </View>
        </View>
      </View>
    );
  }

  
  return (
    <Animated.View style={{
      position: 'absolute',
      top: top,
      left: 12,
      backgroundColor: C.creamLight,
      borderRadius: HEADER_H / 2,
      borderWidth: 1.5,
      borderColor: C.creamDeep,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.12,
      shadowRadius: 6,
      elevation: 5,
      overflow: 'hidden',
      width: mobileWidthAnim,
      height: mobileHeightAnim,
      zIndex: 15,
    }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: HEADER_H }}>
        
        <Pressable
          onPress={toggleCollapse}
          accessibilityLabel={collapsed ? 'Open map legend' : 'Close map legend'}
          style={{
            width: HEADER_H,
            height: HEADER_H,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: C.cream,
            borderRadius: HEADER_H / 2,
          }}
        >
          <Layers size={18} color={C.brown} />
        </Pressable>

        
        <Animated.View style={{ flex: 1, opacity: opacityAnim }} pointerEvents={collapsed ? 'none' : 'auto'}>
          <Pressable
            onPress={toggleCollapse}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingRight: 10,
              paddingLeft: 8,
              height: HEADER_H,
            }}
          >
            <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>Map Legend</Text>
            <Animated.View style={{ transform: [{ rotate: chevronRotation }] }}>
              <ChevronRight size={16} color={C.brown} />
            </Animated.View>
          </Pressable>
        </Animated.View>
      </View>

      
      <Animated.View style={{ opacity: opacityAnim, paddingHorizontal: 12, paddingBottom: 12, paddingTop: 6, gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 18, height: 4, backgroundColor: '#3B7A57', borderRadius: 2 }} />
          <Text style={{ fontSize: 11, fontWeight: '700', color: C.ink }}>Jeepney Route</Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 18, height: 2, borderWidth: 1, borderColor: '#1A73E8', borderStyle: 'dashed' }} />
          <Text style={{ fontSize: 11, fontWeight: '700', color: C.ink }}>Walking Path</Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 18, height: 4, backgroundColor: '#D69E2E', borderRadius: 2 }} />
          <Text style={{ fontSize: 11, fontWeight: '700', color: C.ink }}>Slow Traffic</Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 18, height: 4, backgroundColor: '#A31621', borderRadius: 2 }} />
          <Text style={{ fontSize: 11, fontWeight: '700', color: C.ink }}>Heavy Traffic</Text>
        </View>
      </Animated.View>
    </Animated.View>
  );
}