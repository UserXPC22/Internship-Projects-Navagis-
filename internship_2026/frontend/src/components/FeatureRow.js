import React, { useEffect, useRef } from 'react';
import { View, Text, Image, Animated, Platform } from 'react-native';
import { C } from '../theme';

export default function FeatureRow({ feature, index, wide, onLayoutY, shown }) {
  const { icon: Icon, title, body, color, image } = feature;
  const imageLeft = index % 2 === 0;
  const p = useRef(new Animated.Value(0)).current;
  const played = useRef(false);

  useEffect(() => {
    if (shown && !played.current) {
      played.current = true;
      Animated.timing(p, { toValue: 1, duration: 650, useNativeDriver: Platform.OS !== 'web' }).start();
    }
  }, [shown]);

  const dir = imageLeft ? -1 : 1;
  const slide = (d) => ({
    opacity: p,
    transform: [{ translateX: p.interpolate({ inputRange: [0, 1], outputRange: [d * 40, 0] }) }],
  });

  return (
    <View
      onLayout={(e) => onLayoutY(e.nativeEvent.layout.y)}
      style={{
        flexDirection: wide ? (imageLeft ? 'row' : 'row-reverse') : 'column',
        alignItems: 'center',
        gap: wide ? 56 : 20,
      }}
    >
      <Animated.View
        style={[
          {
            flex: wide ? 1 : undefined,
            width: wide ? undefined : '100%',
            aspectRatio: 4 / 3,
            borderRadius: 24,
            backgroundColor: color + '33',
            borderWidth: 2,
            borderColor: color + '66',
            overflow: 'hidden',
          },
          slide(dir),
        ]}
      >
        {image ? (
          <Image
            source={image}
            resizeMode="cover"
            style={{ width: '100%', height: '100%' }}
          />
        ) : null}
      </Animated.View>

      <Animated.View style={[{ flex: wide ? 1 : undefined, width: wide ? undefined : '100%' }, slide(-dir)]}>
        <View
          style={{
            width: 46,
            height: 46,
            borderRadius: 14,
            backgroundColor: color,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 12,
          }}
        >
          <Icon size={22} color={C.cream} />
        </View>
        <Text style={{ fontSize: wide ? 30 : 24, fontWeight: '800', color: C.ink }}>{title}</Text>
        <Text style={{ fontSize: 16, lineHeight: 25, color: C.ink, opacity: 0.8, marginTop: 8, maxWidth: 440 }}>
          {body}
        </Text>
      </Animated.View>
    </View>
  );
}