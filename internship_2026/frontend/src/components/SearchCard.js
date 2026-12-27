import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, TextInput, Pressable,
  Animated, Easing, Platform
} from 'react-native';
import { MapPin, Navigation, ArrowUpDown, Search, Map as MapIcon, History } from 'lucide-react-native';
import { suggestPlaces, resolvePlace, searchPlaces } from '../services/places';
import { C } from '../theme';

function Field({ icon: Icon, color, value, onChange, placeholder, focused, onFocus, onBlur }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.creamLight, borderRadius: 12,
      borderWidth: 2, borderColor: focused ? C.marigold : C.creamDeep, paddingHorizontal: 12, height: 52 }}>
      <Icon size={18} color={color} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={C.brown}
        onFocus={onFocus} onBlur={onBlur}
        style={{ flex: 1, paddingVertical: 12, paddingLeft: 10, paddingRight: 48, color: C.ink, fontSize: 15, outlineStyle: 'none' }} />
    </View>
  );
}


function Suggestions({ items, visible, onPick, style }) {
  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  const cache = useRef(items);

  
  if (items.length > 0) cache.current = items;
  const shown = (visible ? items : cache.current).slice(0, 5);

  useEffect(() => {
    if (visible) setMounted(true);
    const anim = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? 280 : 140,
      easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.quad),
      useNativeDriver: Platform.OS !== 'web',
    });
    anim.start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
    return () => anim.stop();
  }, [visible]);

  if (!visible && !mounted) return null;

  return (
    <Animated.View
      pointerEvents={visible ? 'auto' : 'none'}
      style={[
        {
          borderRadius: 12,
          backgroundColor: C.creamLight,
          opacity: progress,
          transform: [{
            translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }),
          }],
        },
        style,
      ]}
    >
      <View style={{
        borderRadius: 12,
        borderWidth: 1,
        borderColor: C.creamDeep,
        backgroundColor: C.creamLight,
        overflow: 'hidden',
      }}>
        {shown.map((r, i, arr) => {
          
          const start = Math.min(i * 0.12, 0.48);
          const end = start + 0.52;
          const rowOpacity = progress.interpolate({
            inputRange: [start, end], outputRange: [0, 1], extrapolate: 'clamp',
          });
          const rowShift = progress.interpolate({
            inputRange: [start, end], outputRange: [8, 0], extrapolate: 'clamp',
          });
          return (
            <Animated.View
              key={r.id || `${r.name}|${r.address}`}   // stable key, not index
              style={{ opacity: rowOpacity, transform: [{ translateY: rowShift }] }}
            >
              <Pressable
                onPress={() => onPick(r)}
                style={({ hovered }) => ({
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  borderBottomWidth: i === arr.length - 1 ? 0 : 1,
                  borderBottomColor: C.creamDeep,
                  backgroundColor: hovered ? C.cream : C.creamLight,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                })}
              >
                <Search size={25} color={C.brown} />

                <View style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={{ color: C.ink, fontWeight: '700' }}>
                    {r.name}
                  </Text>
                  <Text numberOfLines={1} style={{ color: C.brown, fontSize: 12 }}>
                    {r.address}
                  </Text>
                </View>
              </Pressable>
            </Animated.View>
          );
        })}
      </View>
    </Animated.View>
  );
}

const resolveFirst = async (text) => {
  if (!text.trim()) return null;
  const r = await searchPlaces(text);
  return r[0] ? { name: r[0].name, lat: r[0].lat, lng: r[0].lng } : null;
};

export default function SearchCard({ wide, preset, onSearch, onPickMap, recentBookmark }) {
  const [startText, setStartText] = useState('');
  const [startPlace, setStartPlace] = useState(null);
  const [startResults, setStartResults] = useState([]);

  const [destText, setDestText] = useState('');
  const [destPlace, setDestPlace] = useState(null);
  const [destResults, setDestResults] = useState([]);

  const [focus, setFocus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const cardRef = useRef(null);
  const startRef = useRef(null);
  const destRef = useRef(null);
  const [anchor, setAnchor] = useState(null);
  const [measureFailed, setMeasureFailed] = useState(false);

  useEffect(() => {
    if (!preset) return;
    setStartPlace(preset.start); setStartText(preset.start?.name || '');
    setDestPlace(preset.dest); setDestText(preset.dest?.name || '');
  }, [preset]);

  
  useEffect(() => {
    if (!startText || (startPlace && startText === startPlace.name)) { setStartResults([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try { setStartResults(await suggestPlaces(startText, ctrl.signal)); }
      catch (e) { if (e.name !== 'AbortError') setStartResults([]); }
    }, 300);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [startText, startPlace]);

  
  useEffect(() => {
    if (!destText || (destPlace && destText === destPlace.name)) { setDestResults([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try { setDestResults(await suggestPlaces(destText, ctrl.signal)); }
      catch (e) { if (e.name !== 'AbortError') setDestResults([]); }
    }, 300);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [destText, destPlace]);

  const startOpen = focus === 's' && startResults.length > 0;
  const destOpen = focus === 'd' && destResults.length > 0;

  
  const measureField = (which, ref) => {
    try {
      if (!ref.current || !cardRef.current) return;
      ref.current.measureLayout(
        cardRef.current,
        (x, y, w, h) => setAnchor({ which, x, y, w, h }),
        () => setMeasureFailed(true)
      );
    } catch (e) {
      setMeasureFailed(true);
    }
  };
  useEffect(() => { if (startOpen) measureField('s', startRef); }, [startOpen, startResults]);
  useEffect(() => { if (destOpen) measureField('d', destRef); }, [destOpen, destResults]);

  const pick = async (r, setResults, setPlace, setText) => {
    setResults([]);
    setError(null);
    try {
      const p = await resolvePlace(r);
      if (!p) throw new Error('resolvePlace returned nothing');
      setPlace(p);
      setText(p.name);
    } catch (e) {
      console.warn('resolvePlace failed:', e?.message || e);
      setError('Could not load that place. Try another suggestion.');
    }
  };
  const pickStart = (r) => pick(r, setStartResults, setStartPlace, setStartText);
  const pickDest = (r) => pick(r, setDestResults, setDestPlace, setDestText);

  const swap = () => {
    setStartText(destText); setStartPlace(destPlace);
    setDestText(startText); setDestPlace(startPlace);
    setStartResults([]); setDestResults([]);
  };

  const useRecent = () => {
    if (!recentBookmark?.start || !recentBookmark?.dest) return;
    setError(null);
    setStartPlace(recentBookmark.start); setStartText(recentBookmark.start.name || '');
    setDestPlace(recentBookmark.dest); setDestText(recentBookmark.dest.name || '');
    setStartResults([]); setDestResults([]);
    onSearch?.(recentBookmark.start, recentBookmark.dest);
  };

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      const s = startPlace || (await resolveFirst(startText));
      const d = destPlace || (await resolveFirst(destText));
      if (!s || !d) { setError('Pick a start and a destination from the suggestions.'); return; }
      onSearch?.(s, d);
    } catch (e) {
      setError('Search is unavailable right now. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  const showRecent = !!(recentBookmark && recentBookmark.start && recentBookmark.dest);

  const blurLater = (which) => setTimeout(() => setFocus((f) => (f === which ? null : f)), 400);

  const floating = !measureFailed;
  const floatingVisible = !!anchor && ((anchor.which === 's' && startOpen) || (anchor.which === 'd' && destOpen));

  return (
    <View ref={cardRef} collapsable={false}
      style={{ width: '100%', maxWidth: 760, backgroundColor: C.creamLight, borderRadius: 24, padding: wide ? 28 : 20,
        borderWidth: 1, borderColor: C.creamDeep,
        flexDirection: wide ? 'row' : 'column', gap: 20, alignItems: 'stretch' }}>

      <View style={{ flex: 1, gap: 16 }}>
        <Text style={{ fontSize: 24, fontWeight: '800', color: C.ink }}>Get Me Somewhere</Text>

        <View style={{ flex: 1, gap: 12, justifyContent: 'space-between' }}>

          <View style={{ position: 'relative', gap: 8 }}>
            <View ref={startRef} collapsable={false}>
              <Field icon={MapPin} color={C.green} placeholder="Enter start location"
                value={startText}
                onChange={(t) => { setStartText(t); setStartPlace(null); }}
                focused={focus === 's'}
                onFocus={() => setFocus('s')}
                onBlur={() => blurLater('s')} />
            </View>
            {!floating && <Suggestions visible={startOpen} items={startResults} onPick={pickStart} />}

            <View ref={destRef} collapsable={false}>
              <Field icon={Navigation} color={C.red} placeholder="Enter Destination"
                value={destText}
                onChange={(t) => { setDestText(t); setDestPlace(null); }}
                focused={focus === 'd'}
                onFocus={() => setFocus('d')}
                onBlur={() => blurLater('d')} />
            </View>
            {!floating && <Suggestions visible={destOpen} items={destResults} onPick={pickDest} />}

            {(floating || (!startOpen && !destOpen)) && (
              <Pressable onPress={swap} accessibilityLabel="Swap start and destination"
                style={{
                  position: 'absolute', right: 10, top: 52 + 4 - 21,
                  width: 42, height: 42, borderRadius: 21, backgroundColor: C.brown,
                  alignItems: 'center', justifyContent: 'center',
                  borderWidth: 2, borderColor: C.creamLight,
                  shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 5,
                  elevation: 15, zIndex: 10,
                }}>
                <ArrowUpDown size={20} color={C.cream} />
              </Pressable>
            )}
          </View>

          {showRecent && (
            <Pressable onPress={useRecent} accessibilityLabel="Use your most recent saved trip"
              style={({ hovered }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8,
                paddingHorizontal: 4, paddingVertical: 4, borderRadius: 8,
                opacity: hovered ? 1 : 0.6,
                backgroundColor: hovered ? C.cream : 'transparent' })}>
              <History size={14} color={C.brown} />
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, color: C.brown }}>
                <Text style={{ fontWeight: '700', color: C.ink }}>{recentBookmark.dest.name}</Text>
                {'  \u00B7  from ' + recentBookmark.start.name}
              </Text>
            </Pressable>
          )}

          {error && <Text style={{ color: C.red, fontSize: 12, fontWeight: '700' }}>{error}</Text>}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, alignSelf: 'flex-end', marginTop: 4 }}>
            <Pressable onPress={submit} disabled={busy}
              style={{ flexDirection: 'row', alignItems: 'center',
                justifyContent: 'center', gap: 8, backgroundColor: C.red, opacity: busy ? 0.7 : 1,
                paddingHorizontal: 22, borderRadius: 12, height: 44 }}>
              <Search size={16} color={C.cream} />
              <Text style={{ color: C.cream, fontWeight: '800' }}>{busy ? 'Searching...' : 'Search Route'}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <View style={wide ? { width: 1, backgroundColor: C.creamDeep } : { height: 1, backgroundColor: C.creamDeep }} />

      <Pressable onPress={onPickMap} style={{ width: wide ? 150 : '100%', alignSelf: 'stretch', alignItems: 'center',
        justifyContent: 'center', gap: 8, paddingVertical: 12, borderRadius: 16, backgroundColor: C.cream }}>
        <MapIcon size={48} color={C.green} strokeWidth={1.5} />
        <Text style={{ fontWeight: '800', color: C.ink }}>Choose from Map</Text>
      </Pressable>

      {/* Floating dropdown: no `key`, so it stays mounted and animates smoothly */}
      {floating && anchor && (
        <Suggestions
          visible={floatingVisible}
          items={anchor.which === 's' ? startResults : destResults}
          onPick={anchor.which === 's' ? pickStart : pickDest}
          style={{
            position: 'absolute', left: anchor.x, top: anchor.y + anchor.h + 4, width: anchor.w,
            zIndex: 9999, elevation: 30,
            shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 10,
          }}
        />
      )}
    </View>
  );
}