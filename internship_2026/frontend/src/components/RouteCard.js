import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View, Text, Pressable, Platform } from 'react-native';
import { ChevronDown, Navigation, Footprints, Bus, MapPin } from 'lucide-react-native';
import { C } from '../theme';

const LEG_COLORS = ['#A31621', '#3B7A57', '#D69E2E', '#DD6B20'];

const TRAFFIC = {
  Light: { dot: '#2F855A', bg: 'rgba(47, 133, 90, 0.12)' },
  Moderate: { dot: '#D69E2E', bg: 'rgba(214, 158, 46, 0.16)' },
  Heavy: { dot: '#C53030', bg: 'rgba(197, 48, 48, 0.12)' },
};

function parseSteps(guidanceStr) {
  if (!guidanceStr) return [];
  const parts = guidanceStr.split(/,\s*/);

  return parts.map((part) => {
    const text = part.trim().replace(/\.$/, '');
    const lower = text.toLowerCase();

    if (lower.includes('walk') && lower.includes('destination')) {
      return { text, icon: MapPin, color: C.red };
    }
    if (lower.includes('walk')) {
      return { text, icon: Footprints, color: '#1A73E8' };
    }
    if (lower.includes('board') || lower.includes('ride')) {
      return { text, icon: Bus, color: C.green };
    }
    return { text, icon: Navigation, color: C.ink };
  });
}

export default function RouteCard({ route, active, onPress, onStartTrip }) {
  const [expanded, setExpanded] = useState(false);
  const [contentHeight, setContentHeight] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  const progress = useRef(new Animated.Value(0)).current;
  const hoverAnim = useRef(new Animated.Value(0)).current;
  const pressAnim = useRef(new Animated.Value(0)).current;
  const selectBounce = useRef(new Animated.Value(1)).current;
  const prevActiveRef = useRef(active);

  const legCodes = route.legs && route.legs.length
    ? route.legs.map((l) => l.route_id || l.code)
    : (route.code ? route.code.split(' + ') : []);

  const transferCount = route.transfers !== undefined
    ? route.transfers
    : Math.max(0, legCodes.length - 1);

  const steps = parseSteps(route.notes || route.guidance);

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: expanded ? 1 : 0,
      duration: expanded ? 280 : 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [expanded, progress]);

  useEffect(() => {
    const shouldAnimateHover = hovered && !active;
    const animation = Animated.timing(hoverAnim, {
      toValue: shouldAnimateHover ? 1 : 0,
      duration: shouldAnimateHover ? 180 : 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [hovered, active, hoverAnim]);

  useEffect(() => {
    const animation = Animated.spring(pressAnim, {
      toValue: pressed ? 1 : 0,
      tension: 280,
      friction: 18,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [pressed, pressAnim]);

  
  useEffect(() => {
    if (!prevActiveRef.current && active) {
      selectBounce.setValue(0.985);
      Animated.spring(selectBounce, {
        toValue: 1,
        tension: 240,
        friction: 16,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    }
    prevActiveRef.current = active;
  }, [active, selectBounce]);

  const toggleDropdown = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    setExpanded((prev) => !prev);
  };

  const panelHeight = progress.interpolate({ inputRange: [0, 1], outputRange: [0, contentHeight] });
  const panelOpacity = progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0, 1] });
  const panelShift = progress.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] });
  const chevronTurn = progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });

  const hoverLift = hoverAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const hoverScale = hoverAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.006] });
  const pressScale = pressAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.978] });
  const pressLift = pressAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  const combinedScale = Animated.multiply(
    Animated.multiply(active ? 1 : hoverScale, pressScale),
    selectBounce
  );

  const showStartTripButton = active && onStartTrip && Platform.OS !== 'web';
  const unpickedBg = '#FFFFFF';
  const isHoveringUnpicked = hovered && !active;

  return (
    <Animated.View
      style={{
        transform: [
          { translateY: Animated.add(active ? 0 : hoverLift, pressLift) },
          { scale: combinedScale },
        ],
      }}
    >
      <Pressable
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        accessibilityState={{ selected: active }}
        style={{
          borderRadius: 14,
          padding: active ? 16 : 16.5,
          borderWidth: active ? 2 : 1.5,
          borderColor: active || isHoveringUnpicked || pressed ? C.red : C.creamDeep,
          backgroundColor: active ? '#FBF6F6' : pressed ? '#FDF9F9' : unpickedBg,
          boxShadow: active
            ? '0 6px 16px rgba(0, 0, 0, 0.08)'
            : isHoveringUnpicked || pressed
              ? '0 6px 18px rgba(163, 22, 33, 0.14)'
              : '0 2px 8px rgba(0, 0, 0, 0.02)',
          transition: 'border-color 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              {legCodes.map((code, index) => {
                const badgeColor = LEG_COLORS[index % LEG_COLORS.length];
                return (
                  <React.Fragment key={index}>
                    {index > 0 && (
                      <Text style={{ fontSize: 15, color: C.brown, fontWeight: '700' }}>&#x2192;</Text>
                    )}
                    <View style={{
                      backgroundColor: badgeColor,
                      borderRadius: 10,
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                    }}>
                      <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 17 }}>{code}</Text>
                    </View>
                  </React.Fragment>
                );
              })}
            </View>

            <Text style={{ color: C.ink, fontWeight: '800', fontSize: 16 }}>{route.time}</Text>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: C.brown, fontSize: 13, fontWeight: '500' }}>
              {transferCount === 0 ? 'Direct' : `${transferCount} transfer${transferCount > 1 ? 's' : ''}`} &#xB7; {route.km} km &#xB7; {route.walk} min walk
            </Text>

            {steps.length > 0 && (
              <Pressable
                onPress={toggleDropdown}
                hitSlop={8}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 4,
                  paddingHorizontal: 8,
                  paddingVertical: 4,
                  borderRadius: 6,
                  backgroundColor: expanded ? C.creamDeep : 'transparent',
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.brown }}>
                  {expanded ? 'Hide steps' : 'View steps'}
                </Text>
                <Animated.View style={{ transform: [{ rotate: chevronTurn }] }}>
                  <ChevronDown size={16} color={C.brown} />
                </Animated.View>
              </Pressable>
            )}
          </View>

          {(route.traffic || route.trafficLoading) && (
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
              {route.traffic ? (
                <View style={{
                  flexDirection: 'row', alignItems: 'center', gap: 6,
                  paddingHorizontal: 10, paddingVertical: 4, borderRadius: 99,
                  backgroundColor: TRAFFIC[route.traffic.level].bg,
                }}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: TRAFFIC[route.traffic.level].dot }} />
                  <Text style={{ fontSize: 12, fontWeight: '800', color: C.ink }}>{route.traffic.level} traffic</Text>
                </View>
              ) : (
                <Text style={{ fontSize: 12, fontWeight: '600', color: C.brown }}>Checking live traffic...</Text>
              )}
            </View>
          )}

          {showStartTripButton && (
            <Pressable
              onPress={(e) => { e?.stopPropagation?.(); onStartTrip(); }}
              accessibilityLabel={`Start trip on ${route.code}`}
              style={({ hovered: h }) => ({
                height: 40, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
                backgroundColor: h ? '#85101a' : C.red,
              })}
            >
              <Navigation size={16} color={C.cream} />
              <Text style={{ fontSize: 14, fontWeight: '800', color: C.cream }}>Start trip</Text>
            </Pressable>
          )}
        </View>

        {steps.length > 0 && (
          <Animated.View style={{ height: panelHeight, overflow: 'hidden' }}>
            <Animated.View
              onLayout={(e) => {
                const h = Math.ceil(e.nativeEvent.layout.height);
                if (h !== contentHeight) setContentHeight(h);
              }}
              style={{ position: 'absolute', left: 0, right: 0, top: 0, opacity: panelOpacity, transform: [{ translateY: panelShift }] }}
            >
              <View style={{ paddingTop: 10 }}>
                <View style={{
                  paddingTop: 12,
                  borderTopWidth: 1,
                  borderTopColor: 'rgba(140, 106, 74, 0.2)',
                  gap: 10,
                }}>
                  <Text style={{ fontSize: 11, fontWeight: '800', color: C.brown, letterSpacing: 0.6 }}>
                    STEP-BY-STEP DIRECTIONS
                  </Text>

                  {steps.map((step, idx) => {
                    const IconComponent = step.icon;
                    return (
                      <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
                        <View style={{
                          width: 26,
                          height: 26,
                          borderRadius: 13,
                          backgroundColor: C.creamLight,
                          borderWidth: 1,
                          borderColor: C.creamDeep,
                          alignItems: 'center',
                          justifyContent: 'center',
                          marginTop: 1,
                        }}>
                          <IconComponent size={14} color={step.color} />
                        </View>

                        <Text style={{ flex: 1, color: C.ink, fontSize: 13, lineHeight: 19, fontWeight: '600' }}>
                          {step.text}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              </View>
            </Animated.View>
          </Animated.View>
        )}
      </Pressable>
    </Animated.View>
  );
}