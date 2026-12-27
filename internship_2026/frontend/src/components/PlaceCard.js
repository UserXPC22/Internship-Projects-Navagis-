import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, View, Text, Image, Platform } from 'react-native';
import { Star, MapPin } from 'lucide-react-native';
import PlaceCardPhoto from './PlaceCardPhoto';
import { C } from '../theme';

const Pill = ({ children, tone = 'red' }) => (
  <View style={{
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: 99, borderWidth: 1,
    backgroundColor: tone === 'red' ? C.cream : '#F4EFE9', borderColor: C.creamDeep,
  }}>
    <Text style={{ fontSize: 11, fontWeight: '800', color: tone === 'red' ? C.red : C.brown }}>{children}</Text>
  </View>
);

// One result card, styled like the route cards. Works for Google places and for terminals.
export default function PlaceCard({ item, index = 0, selected, hovered, onPress, onHover, fallbackIcon: FallbackIcon = MapPin }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  // Track hover locally: the list never passed a `hovered` prop, so the visuals never reacted
  const [localHover, setLocalHover] = useState(false);
  const isHover = hovered || localHover;
  const enter = useRef(new Animated.Value(0)).current;
  const lift = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 280, delay: Math.min(index, 10) * 50, useNativeDriver: true }).start();
  }, []);
  const hoverBg = useRef(new Animated.Value(0)).current;   // JS-driven (colour), kept separate from native-driven values
  useEffect(() => {
    Animated.timing(hoverBg, { toValue: isHover || selected ? 1 : 0, duration: 180, useNativeDriver: false }).start();
  }, [isHover, selected]);
  useEffect(() => {
    Animated.spring(lift, { toValue: isHover || selected ? 1 : 0, friction: 7, tension: 120, useNativeDriver: true }).start();
  }, [isHover, selected]);

  const codes = item.codes || [];
  const hasRating = typeof item.rating === 'number';

  return (
    <Animated.View
      style={{
        opacity: enter,
        transform: [
          { translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) },
          { translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) },
          { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.012] }) },
        ],
      }}
    >
      {/* Red blur sitting behind the card; fades in on hover / when selected */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute', top: 2, left: 2, right: 2, bottom: -4, borderRadius: 20,
            backgroundColor: 'rgba(163,22,33,0.38)',
            opacity: lift,
          },
          Platform.OS === 'web' ? { filter: 'blur(12px)' } : null,
        ]}
      />
      <Pressable
        onPress={() => onPress(item)}
        onHoverIn={() => { setLocalHover(true); onHover?.(item.id); }}
        onHoverOut={() => { setLocalHover(false); onHover?.(null); }}
        accessibilityRole="button"
        accessibilityLabel={item.name}
      >
        <Animated.View
          style={{
            flexDirection: 'row', gap: 12, padding: 12, borderRadius: 16,
            borderWidth: selected ? 2 : 1.5,
            // Hover (and selected) = red outline + soft red glow underneath, like the saved-trip cards
            borderColor: hoverBg.interpolate({ inputRange: [0, 1], outputRange: [C.creamDeep, C.red] }),
            backgroundColor: selected ? '#FAF1F0' : '#FFFFFF',   // opaque so the glow stays behind the card
            shadowColor: C.red,
            shadowOffset: { width: 0, height: 8 },
            shadowOpacity: hoverBg.interpolate({ inputRange: [0, 1], outputRange: [0, 0.2] }),
            shadowRadius: hoverBg.interpolate({ inputRange: [0, 1], outputRange: [0, 14] }),
          }}
        >
        <View style={{ width: 76, height: 76, borderRadius: 12, overflow: 'hidden', backgroundColor: C.cream, alignItems: 'center', justifyContent: 'center' }}>
          {item.photo && !photoFailed
            ? <Image source={{ uri: item.photo }} style={{ width: 76, height: 76 }} resizeMode="cover"
                onError={() => {
                  console.warn('[places] photo failed to load:', item.name, item.photo);
                  // Ask the server why (status + message) so the real cause shows up in the console
                  fetch(item.photo).then(async (r) => console.warn('[places] photo response', r.status, (await r.text()).slice(0, 300)))
                    .catch((e) => console.warn('[places] photo fetch blocked:', e.message));
                  setPhotoFailed(true);
                }} />
            : <FallbackIcon size={26} color={C.red} />}
          {/* Google's own photo element, drawn over the icon; if the place has no photo the icon stays visible */}
          {item.googlePlace && !item.photo && <PlaceCardPhoto placeId={item.id} size={76} index={index} />}
        </View>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text numberOfLines={2} style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>{item.name}</Text>
          {!!(item.address || item.area) && (
            <Text numberOfLines={2} style={{ fontSize: 12, color: C.brown, marginTop: 2 }}>{item.address || item.area}</Text>
          )}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 8 }}>
            {hasRating && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Star size={13} color="#F2B01E" fill="#F2B01E" />
                <Text style={{ fontSize: 12, fontWeight: '800', color: C.ink }}>{item.rating.toFixed(1)}</Text>
                {!!item.ratingCount && <Text style={{ fontSize: 12, color: C.brown }}>({item.ratingCount.toLocaleString()})</Text>}
              </View>
            )}
            {item.open != null && (
              <Text style={{ fontSize: 12, fontWeight: '800', color: item.open ? '#2E7D32' : C.red }}>
                {item.open ? 'Open now' : 'Closed'}
              </Text>
            )}
            {!!item.type && <Pill tone="brown">{item.type}</Pill>}
            {codes.slice(0, 4).map((c) => <Pill key={c}>{c}</Pill>)}
            {codes.length > 4 && <Text style={{ fontSize: 11, color: C.brown }}>+{codes.length - 4}</Text>}
          </View>
        </View>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}