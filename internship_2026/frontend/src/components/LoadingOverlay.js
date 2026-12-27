import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing, Platform, Image } from 'react-native';
import { C } from '../theme';


const LOADING_LOGO = require('../../assets/Loading_logo.png');


export default function LoadingOverlay({ message = 'Finding the best route...' }) {
  const x = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const nd = Platform.OS !== 'web';
    const run = Animated.loop(
      Animated.sequence([
        Animated.timing(x, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: nd }),
        Animated.timing(x, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: nd }),
      ])
    );
    run.start();
    return () => run.stop();
  }, []);

  const drive = {
    transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-40, 40] }) }],
  };

  return (
    <View
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 50,
        backgroundColor: 'rgba(47,42,38,0.78)',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, drive]}>
        
        <Image
          source={LOADING_LOGO}
          style={{ width: 100, height: 48 }}
          resizeMode="contain"
        />

        
        <View style={{ gap: 6 }}>
          {[C.red, C.marigold, C.green].map((c, i) => (
            <View
              key={c}
              style={{
                width: 22 - i * 4,
                height: 4,
                borderRadius: 2,
                backgroundColor: c,
              }}
            />
          ))}
        </View>
      </Animated.View>

      <Text style={{ marginTop: 20, color: C.cream, fontSize: 22, fontWeight: '800' }}>
        {message}
      </Text>
    </View>
  );
}