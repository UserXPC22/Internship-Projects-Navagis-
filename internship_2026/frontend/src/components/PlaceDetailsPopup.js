import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View, Text, Pressable, ScrollView, Platform } from 'react-native';
import { Navigation, X } from 'lucide-react-native';
import PlaceKitDetails from './PlaceKitDetails';
import { C } from '../theme';

const Pills = ({ title, codes, strong }) => (
  <View style={{ gap: 6 }}>
    <Text style={{ fontSize: 12, fontWeight: '800', color: strong ? C.red : C.ink }}>{title}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
      {codes.map((c) => (
        <View key={c} style={{ paddingHorizontal: 9, paddingVertical: 3, borderRadius: 99, backgroundColor: C.cream, borderWidth: 1, borderColor: C.creamDeep }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: C.red }}>{c}</Text>
        </View>
      ))}
    </View>
  </View>
);

export default function PlaceDetailsPopup({ place, useKit, onClose, onSetDestination, top, left = 12, right, wide, maxHeight }) {
  const [shown, setShown] = useState(place);
  const anim = useRef(new Animated.Value(0)).current;
  const prevId = useRef(null);

  useEffect(() => {
    if (place) {
      setShown(place);
      if (prevId.current == null) anim.setValue(0); else anim.setValue(0.55); 
      prevId.current = place.id;
      Animated.timing(anim, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else if (prevId.current != null) {
      prevId.current = null;
      Animated.timing(anim, { toValue: 0, duration: 180, easing: Easing.in(Easing.cubic), useNativeDriver: true })
        .start(({ finished }) => { if (finished) setShown(null); });
    }
  }, [place?.id]);

  if (!shown) return null;

  const termini = shown.termini || [];
  const passing = (shown.codes || []).filter((c) => !termini.includes(c));

  return (
    <Animated.View
      style={{
        position: 'absolute', top, left, ...(wide ? { width: 360 } : { right: right ?? 12 }),
        maxHeight: maxHeight ?? (wide ? '78%' : '55%'), zIndex: 30, opacity: anim,
        transform: [
          wide
            ? { translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [-28, 0] }) }
            : { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) },
          { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
        ],
        backgroundColor: C.creamLight, borderRadius: 18, overflow: 'hidden',
        borderWidth: 1, borderColor: C.creamDeep,
        shadowColor: '#000', shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.22, shadowRadius: 24, elevation: 12,
      }}
    >
      {useKit && Platform.OS !== 'web' ? (
        // Phones: the details WebView scrolls itself, up to the room the panel has (minus the button row)
        <PlaceKitDetails place={shown} maxHeight={Math.max(180, (typeof maxHeight === 'number' ? maxHeight : 420) - 76)} />
      ) : (
        <ScrollView style={{ flexShrink: 1 }} bounces={false}>
          {useKit ? (
            <PlaceKitDetails place={shown} />
          ) : (
            <View style={{ padding: 18, paddingRight: 52, gap: 12 }}>
              <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>{shown.name}</Text>
              {!!(shown.address || shown.area) && <Text style={{ color: C.brown, fontSize: 13 }}>{shown.address || shown.area}</Text>}
              {termini.length > 0 && <Pills title="Starts / ends here" codes={termini} strong />}
              {passing.length > 0 && <Pills title="Also passes" codes={passing} />}
            </View>
          )}
        </ScrollView>
      )}

      <Pressable
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close details"
        hitSlop={8}
        style={({ pressed }) => ({
          position: 'absolute', top: 10, right: 10, width: 32, height: 32, borderRadius: 16,
          alignItems: 'center', justifyContent: 'center',
          backgroundColor: pressed ? C.cream : 'rgba(255,255,255,0.92)', borderWidth: 1, borderColor: C.creamDeep,
        })}
      >
        <X size={16} color={C.ink} />
      </Pressable>

      <View style={{ padding: 12, borderTopWidth: 1, borderTopColor: C.creamDeep, backgroundColor: C.creamLight }}>
        <Pressable
          onPress={() => onSetDestination(shown)}
          accessibilityRole="button"
          style={({ pressed }) => ({
            minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
            gap: 8, borderRadius: 12, backgroundColor: pressed ? C.brown : C.red,
          })}
        >
          <Navigation size={16} color={C.creamLight} />
          <Text style={{ color: C.creamLight, fontSize: 14, fontWeight: '800' }}>Set as Destination</Text>
        </Pressable>
      </View>
    </Animated.View>
  );
}