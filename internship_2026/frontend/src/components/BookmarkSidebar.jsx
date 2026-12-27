import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View, Text, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { Bookmark, Trash2, LogIn, MapPin, Navigation, History } from 'lucide-react-native';
import { listBookmarks, deleteBookmark, listTripHistory, deleteTripHistory } from '../services/auth';
import { useAuth } from '../context/AuthContext';
import { C } from '../theme';

function useCardMotion(hovered, pressed) {
  const hoverAnim = useRef(new Animated.Value(0)).current;
  const pressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.timing(hoverAnim, {
      toValue: hovered ? 1 : 0,
      duration: hovered ? 180 : 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [hovered, hoverAnim]);

  useEffect(() => {
    const animation = Animated.spring(pressAnim, {
      toValue: pressed ? 1 : 0,
      tension: 260,
      friction: 20,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [pressed, pressAnim]);

  const hoverLift = hoverAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const hoverScale = hoverAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.006] });
  const pressScale = pressAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.982] });

  return {
    transform: [
      { translateY: hoverLift },
      { scale: Animated.multiply(hoverScale, pressScale) },
    ],
  };
}

function TripCard({ bm, hovered, onPress, onDelete, onHoverIn, onHoverOut }) {
  const [pressed, setPressed] = useState(false);
  const customLabel = bm.label && !bm.label.includes('\u2192') ? bm.label : null;
  const motionStyle = useCardMotion(hovered, pressed);

  return (
    <Animated.View style={motionStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onHoverIn={onHoverIn}
        onHoverOut={onHoverOut}
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 18,
          paddingVertical: 16,
          paddingLeft: 16,
          paddingRight: 10,
          borderWidth: 1.5,
          borderColor: hovered || pressed ? C.red : C.creamDeep,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          boxShadow: hovered
            ? '0 8px 20px rgba(163, 22, 33, 0.16)'
            : '0 2px 8px rgba(0, 0, 0, 0.05)',
          transition: 'border-color 0.18s ease, box-shadow 0.2s ease, background-color 0.18s ease',
        }}
      >
        <View style={{ alignItems: 'center', alignSelf: 'stretch', paddingVertical: 4, width: 22 }}>
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(59, 122, 87, 0.14)', alignItems: 'center', justifyContent: 'center' }}>
            <MapPin size={13} color={C.green} />
          </View>
          <View style={{ flex: 1, minHeight: 14, borderLeftWidth: 2, borderLeftColor: C.creamDeep, borderStyle: 'dotted', marginVertical: 3 }} />
          <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(163, 22, 33, 0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Navigation size={12} color={C.red} />
          </View>
        </View>

        <View style={{ flex: 1, gap: 12 }}>
          {customLabel ? (
            <Text numberOfLines={1} style={{ fontSize: 11, fontWeight: '800', color: C.red, letterSpacing: 0.6, textTransform: 'uppercase' }}>
              {customLabel}
            </Text>
          ) : null}
          <View>
            <Text style={{ fontSize: 10, fontWeight: '800', color: C.brown, letterSpacing: 0.8, textTransform: 'uppercase' }}>From</Text>
            <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: '700', color: C.ink, marginTop: 1, lineHeight: 19 }}>
              {bm.start?.name}
            </Text>
          </View>
          <View>
            <Text style={{ fontSize: 10, fontWeight: '800', color: C.brown, letterSpacing: 0.8, textTransform: 'uppercase' }}>To</Text>
            <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: '800', color: C.ink, marginTop: 1, lineHeight: 19 }}>
              {bm.dest?.name}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={onDelete}
          accessibilityLabel="Delete bookmark"
          style={({ hovered: h }) => ({
            width: 36,
            height: 36,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: h ? 'rgba(197, 48, 48, 0.12)' : 'transparent',
            transition: 'background-color 0.15s ease',
          })}
        >
          {({ hovered: h }) => <Trash2 size={17} color={h ? C.red : C.brown} />}
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

const CODE_COLORS = ['#A31621', '#3B7A57', '#D69E2E', '#DD6B20'];

function fmtWhen(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const now = new Date();
  const yesterday = new Date(now.getTime() - 86400000);
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `Today, ${time}`;
  if (d.toDateString() === yesterday.toDateString()) return `Yesterday, ${time}`;
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}

function HistoryCard({ trip, hovered, onPress, onDelete, onHoverIn, onHoverOut }) {
  const [pressed, setPressed] = useState(false);
  const codes = String(trip.route_code || '').split(' + ').filter(Boolean);
  const facts = [
    trip.actual_minutes ? `${trip.actual_minutes} min` : null,
    trip.km ? `${trip.km} km` : null,
    trip.fare ? `\u20B1${Number(trip.fare).toFixed(0)}` : null,
  ].filter(Boolean).join('  \u00B7  ');
  const motionStyle = useCardMotion(hovered, pressed);

  return (
    <Animated.View style={motionStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onHoverIn={onHoverIn}
        onHoverOut={onHoverOut}
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 18,
          paddingVertical: 12,
          paddingLeft: 14,
          paddingRight: 8,
          borderWidth: 1.5,
          borderColor: hovered || pressed ? C.red : C.creamDeep,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          boxShadow: hovered
            ? '0 8px 20px rgba(163, 22, 33, 0.16)'
            : '0 2px 8px rgba(0, 0, 0, 0.05)',
          transition: 'border-color 0.18s ease, box-shadow 0.2s ease, background-color 0.18s ease',
        }}
      >
        <View style={{ flex: 1, gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap', flex: 1 }}>
              {codes.map((c, i) => (
                <View key={i} style={{ backgroundColor: CODE_COLORS[i % CODE_COLORS.length], borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3 }}>
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>{c}</Text>
                </View>
              ))}
            </View>
            <Text style={{ fontSize: 12, fontWeight: '700', color: C.brown }}>{fmtWhen(trip.ended_at)}</Text>
          </View>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', alignSelf: 'stretch', paddingVertical: 4, width: 22 }}>
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(59, 122, 87, 0.14)', alignItems: 'center', justifyContent: 'center' }}>
                <MapPin size={13} color={C.green} />
              </View>
              <View style={{ flex: 1, minHeight: 14, borderLeftWidth: 2, borderLeftColor: C.creamDeep, borderStyle: 'dotted', marginVertical: 3 }} />
              <View style={{ width: 22, height: 22, borderRadius: 11, backgroundColor: 'rgba(163, 22, 33, 0.12)', alignItems: 'center', justifyContent: 'center' }}>
                <Navigation size={12} color={C.red} />
              </View>
            </View>
            <View style={{ flex: 1, gap: 8 }}>
              <View>
                <Text style={{ fontSize: 10, fontWeight: '800', color: C.brown, letterSpacing: 0.8, textTransform: 'uppercase' }}>From</Text>
                <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: '700', color: C.ink, marginTop: 1, lineHeight: 19 }}>{trip.start?.name}</Text>
              </View>
              <View>
                <Text style={{ fontSize: 10, fontWeight: '800', color: C.brown, letterSpacing: 0.8, textTransform: 'uppercase' }}>To</Text>
                <Text numberOfLines={2} style={{ fontSize: 14, fontWeight: '800', color: C.ink, marginTop: 1, lineHeight: 19 }}>{trip.dest?.name}</Text>
              </View>
            </View>
          </View>

          {!!facts && <Text style={{ fontSize: 12, fontWeight: '700', color: C.brown }}>{facts}</Text>}
        </View>

        <Pressable
          onPress={onDelete}
          accessibilityLabel="Delete from history"
          style={({ hovered: h }) => ({
            width: 36,
            height: 36,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: h ? 'rgba(197, 48, 48, 0.12)' : 'transparent',
            transition: 'background-color 0.15s ease',
          })}
        >
          {({ hovered: h }) => <Trash2 size={17} color={h ? C.red : C.brown} />}
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

export default function BookmarkSidebar({ onSelectBookmark }) {
  const { user, openAuth } = useAuth();
  const [bookmarks, setBookmarks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [tab, setTab] = useState('saved');
  const [trips, setTrips] = useState([]);
  const [tripsLoading, setTripsLoading] = useState(false);
  const [tripsError, setTripsError] = useState(null);

  const screenAnim = useRef(new Animated.Value(0)).current;
  const isNavigatingRef = useRef(false);

  // Smooth fade + slide in when sidebar opens
  useEffect(() => {
    Animated.timing(screenAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [screenAnim]);

  // Smooth fade + slight slide out before navigating to dashboard
  const handleSelectTrip = (start, dest) => {
    if (!onSelectBookmark || !start || !dest || isNavigatingRef.current) return;
    isNavigatingRef.current = true;

    Animated.timing(screenAnim, {
      toValue: 0,
      duration: 160,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      isNavigatingRef.current = false;
      onSelectBookmark(start, dest);
    });
  };

  const loadBookmarks = async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const data = await listBookmarks();
      setBookmarks(data || []);
    } catch (e) {
      setError('Could not load your saved trips.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBookmarks();
  }, [user]);

  useEffect(() => {
    if (tab !== 'history' || !user) return;
    let cancelled = false;
    setTripsLoading(true);
    setTripsError(null);
    listTripHistory()
      .then((rows) => { if (!cancelled) setTrips(rows || []); })
      .catch(() => { if (!cancelled) setTripsError('Could not load your trip history.'); })
      .finally(() => { if (!cancelled) setTripsLoading(false); });
    return () => { cancelled = true; };
  }, [tab, user]);

  const handleDeleteTrip = async (id) => {
    try {
      await deleteTripHistory(id);
      setTrips((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {}
  };

  const handleDelete = async (id, e) => {
    e?.stopPropagation();
    try {
      await deleteBookmark(id);
      setBookmarks((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {}
  };

  const containerOpacity = screenAnim;
  const containerTranslateY = screenAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0],
  });

  return (
    <Animated.View
      style={{
        flex: 1,
        padding: 16,
        gap: 12,
        backgroundColor: C.creamLight,
        maxWidth: 800,
        alignSelf: 'center',
        width: '100%',
        opacity: containerOpacity,
        transform: [{ translateY: containerTranslateY }],
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink }}>{tab === 'saved' ? 'Saved Trips' : 'Trip History'}</Text>
        {tab === 'saved' && user && !loading && !error && bookmarks.length > 0 && (
          <View style={{ backgroundColor: 'rgba(163, 22, 33, 0.10)', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 99 }}>
            <Text style={{ fontSize: 12, fontWeight: '800', color: C.red }}>
              {bookmarks.length} {bookmarks.length === 1 ? 'trip' : 'trips'}
            </Text>
          </View>
        )}
      </View>

      <View style={{ flexDirection: 'row', gap: 6, padding: 3, borderRadius: 12, backgroundColor: C.cream, borderWidth: 1, borderColor: C.creamDeep }}>
        {[['saved', 'Saved'], ['history', 'History']].map(([key, label]) => {
          const isSelected = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              style={({ hovered: h }) => ({
                flex: 1,
                height: 34,
                borderRadius: 9,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: isSelected ? C.red : h ? 'rgba(163, 22, 33, 0.06)' : 'transparent',
                transition: 'background-color 0.16s ease',
              })}
            >
              {({ hovered: h }) => (
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '800',
                    color: isSelected ? C.cream : h ? C.red : C.brown,
                    transition: 'color 0.16s ease',
                  }}
                >
                  {label}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>

      {tab === 'history' && user ? (
        tripsLoading ? (
          <View style={{ paddingVertical: 40, alignItems: 'center' }}><ActivityIndicator color={C.red} size="large" /></View>
        ) : tripsError ? (
          <Text style={{ color: C.red, fontWeight: '700' }}>{tripsError}</Text>
        ) : trips.length === 0 ? (
          <View style={{ paddingVertical: 40, alignItems: 'center', gap: 10, paddingHorizontal: 20 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(163, 22, 33, 0.10)', alignItems: 'center', justifyContent: 'center' }}>
              <History size={30} color={C.red} />
            </View>
            <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink, textAlign: 'center' }}>No trips yet</Text>
            <Text style={{ fontSize: 13, color: C.brown, textAlign: 'center', maxWidth: 340, lineHeight: 18 }}>
              Trips you finish with live tracking on the phone app show up here.
            </Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={{ gap: 10, paddingBottom: 16 }} showsVerticalScrollIndicator={false}>
            {trips.map((t) => (
              <HistoryCard
                key={t.id}
                trip={t}
                hovered={hoveredId === t.id}
                onPress={() => handleSelectTrip(t.start, t.dest)}
                onDelete={() => handleDeleteTrip(t.id)}
                onHoverIn={() => setHoveredId(t.id)}
                onHoverOut={() => setHoveredId(null)}
              />
            ))}
          </ScrollView>
        )
      ) : !user ? (
        <View style={{ paddingVertical: 48, alignItems: 'center', gap: 14, paddingHorizontal: 20 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(163, 22, 33, 0.10)', alignItems: 'center', justifyContent: 'center' }}>
            <Bookmark size={30} color={C.red} />
          </View>
          <Text style={{ fontSize: 18, fontWeight: '800', color: C.ink, textAlign: 'center' }}>Log in to view saved bookmarks</Text>
          <Text style={{ fontSize: 13, color: C.brown, textAlign: 'center', maxWidth: 340, lineHeight: 18 }}>
            Keep track of your daily commutes and rerun your favorite jeepney routes in one tap.
          </Text>
          <Pressable
            onPress={() => openAuth('login')}
            style={({ hovered }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: hovered ? '#85101a' : C.red,
              paddingVertical: 12,
              paddingHorizontal: 24,
              borderRadius: 12,
              marginTop: 4,
              transition: 'background-color 0.16s ease',
            })}
          >
            <LogIn size={16} color={C.cream} />
            <Text style={{ color: C.cream, fontWeight: '800', fontSize: 14 }}>Log in to account</Text>
          </Pressable>
        </View>
      ) : loading ? (
        <View style={{ paddingVertical: 40, alignItems: 'center' }}>
          <ActivityIndicator color={C.red} size="large" />
        </View>
      ) : error ? (
        <Text style={{ color: C.red, fontWeight: '700' }}>{error}</Text>
      ) : bookmarks.length === 0 ? (
        <View style={{ paddingVertical: 48, alignItems: 'center', gap: 12, paddingHorizontal: 20 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: 'rgba(163, 22, 33, 0.10)', alignItems: 'center', justifyContent: 'center' }}>
            <Bookmark size={30} color={C.red} />
          </View>
          <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink, textAlign: 'center' }}>No saved routes yet</Text>
          <Text style={{ fontSize: 13, color: C.brown, textAlign: 'center', maxWidth: 360, lineHeight: 18 }}>
            Search for a route on your dashboard or results screen and tap "Save this trip" to store it here for quick one-tap access.
          </Text>
        </View>
      ) : (
        <ScrollView
  contentContainerStyle={{
    gap: 12,
    paddingHorizontal: 6,
    paddingTop: 4,
    paddingBottom: 18,
  }}
  showsVerticalScrollIndicator={false}
>
          {bookmarks.map((bm) => (
            <TripCard
              key={bm.id}
              bm={bm}
              hovered={hoveredId === bm.id}
              onPress={() => handleSelectTrip(bm.start, bm.dest)}
              onDelete={(e) => handleDelete(bm.id, e)}
              onHoverIn={() => setHoveredId(bm.id)}
              onHoverOut={() => setHoveredId(null)}
            />
          ))}
        </ScrollView>
      )}
    </Animated.View>
  );
}