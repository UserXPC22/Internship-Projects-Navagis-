import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, View, Text, TextInput, Pressable, Platform, useWindowDimensions } from 'react-native';
import { ArrowLeft, Bookmark } from 'lucide-react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import MapCanvas from '../components/MapCanvas';
import LoadingOverlay from '../components/LoadingOverlay';
import { LANDMARKS, SAVED } from '../landmarks';
import { searchPlaces, searchNearby, reverseGeocode } from '../services/places';
import { C } from '../theme';


export default function MapPickerScreen({ onBack, onDone }) {
  const { width } = useWindowDimensions();
  const map = useRef(null);
  const [step, setStep] = useState('dest');
  const [dest, setDest] = useState(null);
  const [center, setCenter] = useState({ lat: 10.3157, lng: 123.8854 });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [nearby, setNearby] = useState([]);
  const [showSaved, setShowSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);

  
  const pinScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    pinScale.setValue(0);
    Animated.spring(pinScale, {
      toValue: 1,
      friction: 5,
      tension: 80,
      useNativeDriver: true,
    }).start();
  }, [step]);

  const onMove = useCallback((m) => setCenter({ lat: m.lat, lng: m.lng }), []);
  const isDest = step === 'dest';

  
  useEffect(() => {
    if (query || showSaved) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try { setNearby(await searchNearby(center.lat, center.lng, ctrl.signal)); }
      catch (e) { }
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [center, query, showSaved]);

  
  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try { setResults(await searchPlaces(query, ctrl.signal)); }
      catch (e) { if (e.name !== 'AbortError') setResults([]); }
    }, 500);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [query]);

  
  const saved = LANDMARKS.filter((l) => SAVED.includes(l.name));
  const list = query ? results : showSaved ? saved : nearby;

  const goTo = (l) => { map.current?.flyTo(l.lat, l.lng); setQuery(''); setShowSaved(false); };

  const confirm = async () => {
    if (confirming) return;
    setConfirming(true);
    const resolvedName = await reverseGeocode(center.lat, center.lng);
    
    
    const name = resolvedName && resolvedName !== 'Pinned location' 
      ? resolvedName 
      : `Location (${center.lat.toFixed(4)}, ${center.lng.toFixed(4)})`;

    setConfirming(false);
    const pick = { name, lat: center.lat, lng: center.lng };

    if (isDest) { setDest(pick); setStep('start'); setQuery(''); return; }
    setLoading(true);
    setTimeout(() => onDone({ start: pick, dest }), 800);
  };

  const back = () => (isDest ? onBack() : setStep('dest'));

  return (
    <View style={{ flex: 1, backgroundColor: C.cream }}>
      <MapCanvas ref={map} onMove={onMove} />

      
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{
          position: 'absolute',
          width: 160,
          height: 48,
          alignItems: 'center',
          transform: [{ translateY: -24 }, { scale: pinScale }]
        }}>
          <View style={{
            position: 'absolute',
            bottom: 54,
            backgroundColor: '#FFFFFF',
            borderRadius: 18,
            paddingHorizontal: 16,
            paddingVertical: 8,
            shadowColor: '#000000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.18,
            shadowRadius: 4,
            elevation: 6,
          }}>
            <Text style={{ color: C.ink, fontSize: 14, fontWeight: '800' }}>
              {isDest ? 'Destination' : 'Start location'}
            </Text>
          </View>
          <View style={Platform.OS === 'web'
            ? { filter: 'drop-shadow(0px 2px 4px rgba(0, 0, 0, 0.18))' }
            : { shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.18, shadowRadius: 4 }}>
            <Svg width={40} height={52} viewBox="0 0 28 36">
              <Path d="M14 0C6.27 0 0 6.27 0 14C0 23 14 36 14 36S28 23 28 14C28 6.27 21.73 0 14 0Z" fill={isDest ? C.red : C.green} />
              <Circle cx={14} cy={13} r={6} fill="#FFFFFF" />
            </Svg>
          </View>
        </Animated.View>
      </View>

      
      <View style={{ position: 'absolute', top: 16, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pressable onPress={back} accessibilityLabel="Back" style={{ width: 44, height: 44, borderRadius: 22,
          backgroundColor: C.creamLight, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: C.creamDeep }}>
          <ArrowLeft size={20} color={C.ink} />
        </Pressable>
        <TextInput value={query} onChangeText={setQuery} placeholder={isDest ? 'Where to' : 'Where from'}
          placeholderTextColor={C.brown}
          style={{ flex: 1, maxWidth: 420, height: 44, borderRadius: 14, paddingHorizontal: 16, fontSize: 17, color: C.ink,
            backgroundColor: C.creamLight, borderWidth: 2, borderColor: C.creamDeep, outlineStyle: 'none' }} />
      </View>

      
      <Pressable onPress={() => setShowSaved((s) => !s)} accessibilityLabel="Saved places"
        style={{ position: 'absolute', right: 16, bottom: 24, width: 52, height: 52, borderRadius: 14,
          backgroundColor: showSaved ? C.green : C.creamLight, alignItems: 'center', justifyContent: 'center',
          borderWidth: 1, borderColor: C.creamDeep }}>
        <Bookmark size={22} color={showSaved ? C.cream : C.ink} />
      </Pressable>

      
      <View style={{ position: 'absolute', left: 16, bottom: 24, width: Math.min(380, width - 32), backgroundColor: C.creamLight,
        borderRadius: 20, padding: 12, borderWidth: 1, borderColor: C.creamDeep }}>
        <Text style={{ fontSize: 11, fontWeight: '700', color: C.brown, paddingHorizontal: 8, paddingBottom: 4 }}>
          {query ? 'Results' : showSaved ? 'Saved places' : 'Near the pin'}
        </Text>
        {list.length === 0 && <Text style={{ padding: 10, color: C.brown }}>No match. Try moving the map instead.</Text>}
        {list.map((l) => (
          <Pressable key={l.id || l.name} onPress={() => goTo(l)} style={{ paddingVertical: 10, paddingHorizontal: 8,
            borderBottomWidth: 1, borderBottomColor: C.creamDeep }}>
            <Text style={{ color: C.ink, fontWeight: '700' }}>{l.name}</Text>
            <Text style={{ color: C.brown, fontSize: 12 }} numberOfLines={1}>{l.address || l.zone}</Text>
          </Pressable>
        ))}
        <Pressable onPress={confirm} style={{ marginTop: 12, backgroundColor: isDest ? C.red : C.green,
          opacity: confirming ? 0.7 : 1, borderRadius: 12, paddingVertical: 13, alignItems: 'center' }}>
          <Text style={{ color: C.cream, fontWeight: '800' }}>
            {confirming ? 'Locating...' : isDest ? 'Choose this destination' : 'Choose your start location'}
          </Text>
        </Pressable>
      </View>

      {loading && <LoadingOverlay />}
    </View>
  );
}