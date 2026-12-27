import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, useWindowDimensions } from 'react-native';

export const SHEET_PEEK = 150; 

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));






export default function useBottomSheet(containerHeight, peek = SHEET_PEEK) {
  const { height: windowH } = useWindowDimensions();
  const screenH = containerHeight || windowH;
  const snaps = useMemo(() => [peek, Math.round(screenH * 0.5), Math.round(screenH * 0.88)], [screenH, peek]);
  const snapsRef = useRef(snaps);
  snapsRef.current = snaps;

  const [snap, setSnap] = useState(1); 
  const snapRef = useRef(1);
  const height = useRef(new Animated.Value(snaps[1])).current;
  const startH = useRef(snaps[1]);

  const snapTo = (i) => {
    snapRef.current = i;
    setSnap(i);
    Animated.spring(height, { toValue: snapsRef.current[i], useNativeDriver: false, friction: 9, tension: 60 }).start();
  };
  const snapToRef = useRef(snapTo);
  snapToRef.current = snapTo;

  
  useEffect(() => { height.setValue(snaps[snapRef.current]); }, [screenH, peek]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => { height.stopAnimation((v) => { startH.current = v; }); },
      onPanResponderMove: (_, g) => {
        const s = snapsRef.current;
        height.setValue(clamp(startH.current - g.dy, s[0], s[2]));
      },
      onPanResponderRelease: (_, g) => {
        const s = snapsRef.current;
        
        if (Math.abs(g.dy) < 6 && Math.abs(g.dx) < 6) {
          snapToRef.current((snapRef.current + 1) % 3);
          return;
        }
        
        const projected = clamp(startH.current - g.dy, s[0], s[2]) - g.vy * 120;
        let best = 0;
        s.forEach((v, i) => { if (Math.abs(v - projected) < Math.abs(s[best] - projected)) best = i; });
        snapToRef.current(best);
      },
      onPanResponderTerminate: () => snapToRef.current(snapRef.current),
    })
  ).current;

  return { height, snap, snapTo, panHandlers: panResponder.panHandlers };
}