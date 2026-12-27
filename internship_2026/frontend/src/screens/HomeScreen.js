import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, ScrollView, View, Text, Pressable, Platform, useWindowDimensions } from 'react-native';
import { ChevronDown, Route, Footprints, Landmark, TrafficCone, BookmarkCheck } from 'lucide-react-native';
import Navbar from '../components/Navbar';
import Logo from '../components/Logo';
import SearchCard from '../components/SearchCard';
import FeatureRow from '../components/FeatureRow';
import HeroBackground from '../components/hero/HeroBackground';
import { useAuth } from '../context/AuthContext';
import { listBookmarks } from '../services/auth';

import { C } from '../theme';

const FEATURES = [
  {
    icon: Route,
    color: C.red,
    image: require('../../assets/homescreen_image1.png'),
    title: 'Find the right jeepney',
    body: 'Type where you are and where you\u2019re going. We match you to the jeepney codes that take you there, and if no single ride does, we split the trip into legs and show each transfer point.',
  },
  {
    icon: Footprints,
    color: C.green,
    image: require('../../assets/homescreen_image2.png'),
    title: 'Know where to hop on and off',
    body: 'See the exact boarding spot and drop-off for every ride, plus the walking distance from you to the nearest stop or terminal.',
  },
  {
    icon: Landmark,
    color: C.brown,
    image: require('../../assets/homescreen_image3.png'),
    title: 'Tap a landmark, skip the typing',
    body: 'Browse universities, malls, hospitals and the main jeepney terminals around Cebu. Tap one to set it as your start or destination.',
  },
  {
    icon: TrafficCone,
    color: C.marigold,
    image: require('../../assets/homescreen_image4.png'),
    title: 'Traffic, ETA and fares',
    body: 'Check how heavy the road is, when you\u2019ll likely arrive, the fare with Student, Senior and PWD discounts.',
  },
  {
    icon: BookmarkCheck,
    color: C.red,
    image: require('../../assets/homescreen_image5.png'),
    title: 'Save routes, keep a backup',
    body: 'Bookmark your daily commute and rerun it in one tap. When your usual line is jammed or missing, we suggest another combination.',
  },
];

function FadeUp({ delay = 0, style, children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, {
      toValue: 1, duration: 650, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false,
    }).start();
  }, []);
  return (
    <Animated.View style={[style, {
      opacity: v,
      transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }],
    }]}>
      {children}
    </Animated.View>
  );
}

export default function HomeScreen({ onChooseMap, preset, onSearch }) {
  const { width, height } = useWindowDimensions();
  const wide = width >= 768;
  const heroHeight = Platform.OS === 'web' ? height : Dimensions.get('screen').height;
  const scroller = useRef(null);
  const [scrollY, setScrollY] = useState(0);
  const [aboutY, setAboutY] = useState(0);
  const [rowY, setRowY] = useState({});

  const { user, openAuth } = useAuth();
  const [recentBookmark, setRecentBookmark] = useState(null);

  useEffect(() => {
    if (!user) { setRecentBookmark(null); return; }
    let cancelled = false;
    listBookmarks()
      .then((list) => { if (!cancelled) setRecentBookmark(list && list[0] ? list[0] : null); })
      .catch(() => { if (!cancelled) setRecentBookmark(null); });
    return () => { cancelled = true; };
  }, [user]);

  const COLUMN_OFFSET = 96 + (wide ? 44 : 34) + (wide ? 80 : 56);
  const isShown = (i) => rowY[i] !== undefined && scrollY + height > aboutY + COLUMN_OFFSET + rowY[i] - 60 + 120;

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <Navbar
        scrolled={scrollY > 80}
        onLogin={() => openAuth('login')}
        onSignup={() => openAuth('signup')}
      />
      <ScrollView
        ref={scroller}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={16}
        onScroll={(e) => setScrollY(e.nativeEvent.contentOffset.y)}
      >
        <View style={{ minHeight: Math.max(heroHeight, 720), position: 'relative', overflow: 'hidden', backgroundColor: C.cream }}>
          <HeroBackground />

          <View style={{
            flexGrow: 1,
            justifyContent: 'center',
            alignItems: 'center',
            paddingTop: wide ? '8%' : (Platform.OS === 'web' ? 88 : 140),
            paddingBottom: wide ? '10%' : 88,
            paddingHorizontal: wide ? '5%' : 16,
            zIndex: 1,
          }}>
            <View style={{ width: wide ? '90%' : '100%', maxWidth: 780, alignItems: 'center', alignSelf: 'center' }}>
              <FadeUp delay={0} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
                <View style={{ boxShadow: '0 10px 26px rgba(163, 22, 33, 0.30)', borderRadius: 22 }}>
                  <Logo size={wide ? 88 : 60} />
                </View>
                <Text style={{
                  fontSize: wide ? 96 : 58, fontWeight: '800', color: C.ink, letterSpacing: -3,
                  textShadowColor: 'rgba(255, 255, 255, 0.95)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 16,
                }}>
                  Jeep<Text style={{ color: C.red }}>GO</Text>
                </Text>
              </FadeUp>

              <FadeUp delay={140} style={{ marginTop: 12, marginBottom: 24, width: '100%', alignItems: 'center' }}>
                <View style={{
                  paddingHorizontal: 20, paddingVertical: 8, borderRadius: 99,
                  backgroundColor: 'rgba(255, 255, 255, 0.78)',
                  borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.9)',
                  ...(Platform.OS === 'web' ? { backdropFilter: 'blur(8px)' } : {}),
                }}>
                  <Text style={{ fontSize: wide ? 18 : 15, fontWeight: '700', color: C.ink, textAlign: 'center' }}>
                    Amping sa Biyahe: Clear routes, safer commutes.
                  </Text>
                </View>
              </FadeUp>

              <FadeUp delay={300} style={{ width: '100%', alignItems: 'center' }}>
                <SearchCard
                  wide={wide}
                  preset={preset}
                  recentBookmark={user ? recentBookmark : null}
                  onSearch={(start, dest) => {
                    if (onSearch) onSearch(start, dest);
                  }}
                  onPickMap={() => {
                    if (onChooseMap) onChooseMap();
                  }}
                />
              </FadeUp>
            </View>
          </View>

          <Pressable
            onPress={() => scroller.current?.scrollTo({ y: aboutY, animated: true })}
            style={{
              position: 'absolute', bottom: 24, left: 0, right: 0, zIndex: 1,
              flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
            }}
          >
            <Text style={{ fontWeight: '700', color: C.ink }}>Learn more about us</Text>
            <ChevronDown size={20} color={C.ink} />
          </Pressable>
        </View>

        <View
          onLayout={(e) => setAboutY(e.nativeEvent.layout.y)}
          style={{ backgroundColor: C.creamLight, paddingVertical: 96, paddingHorizontal: 20 }}
        >
          <View style={{ width: '100%', maxWidth: 1000, alignSelf: 'center', gap: wide ? 80 : 56 }}>
            <Text style={{ fontSize: wide ? 36 : 28, fontWeight: '800', color: C.ink }}>
              What JeepGO does for your commute
            </Text>
            <View style={{ gap: wide ? 80 : 56 }}>
              {FEATURES.map((f, i) => (
                <FeatureRow
                  key={f.title}
                  feature={f}
                  index={i}
                  wide={wide}
                  shown={isShown(i)}
                  onLayoutY={(y) => setRowY((r) => (r[i] === y ? r : { ...r, [i]: y }))}
                />
              ))}
            </View>
          </View>
        </View>

        <View style={{ backgroundColor: C.ink, paddingVertical: 48, paddingHorizontal: 20 }}>
          <View style={{ width: '100%', maxWidth: 1000, alignSelf: 'center', flexDirection: wide ? 'row' : 'column', gap: 32, justifyContent: 'space-between' }}>
            <View style={{ gap: 10, maxWidth: 300 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Logo size={36} />
                <Text style={{ fontSize: 24, fontWeight: '800', color: C.cream }}>Jeep<Text style={{ color: C.green }}>GO</Text></Text>
              </View>
              <Text style={{ color: C.creamDeep, opacity: 0.8 }}>Amping sa Biyahe: Clear routes, safer commutes.</Text>
            </View>
            {[['Explore', ['Find a route', 'Features', 'Terminal directory']], ['Company', ['About us', 'Privacy policy', 'Terms of service']]].map(([h, links]) => (
              <View key={h} style={{ gap: 8 }}>
                <Text style={{ fontWeight: '800', color: C.marigold }}>{h}</Text>
                {links.map((l) => <Text key={l} style={{ color: C.creamDeep }}>{l}</Text>)}
              </View>
            ))}
          </View>
          <Text style={{ textAlign: 'center', color: C.brown, fontSize: 12, marginTop: 36 }}>&#xA9; {new Date().getFullYear()} JeepGO. Made in Cebu.</Text>
        </View>
      </ScrollView>
    </View>
  );
}