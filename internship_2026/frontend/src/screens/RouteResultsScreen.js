import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  useWindowDimensions,
  Platform,
  StatusBar,
  KeyboardAvoidingView,
  Vibration,
} from 'react-native';
import {
  MapPin,
  Navigation,
  ArrowUpDown,
  Search,
  Crosshair,
  ShoppingBag,
  Utensils,
  Bed,
  Landmark,
  Pill,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Bus,
  Bookmark,
  Bell,
  X,
} from 'lucide-react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import TopNav from '../components/TopNav';
import MapCanvas from '../components/MapCanvas';
import FareCalculator from '../components/FareCalculator';
import RouteCard from '../components/RouteCard';
import TripPanel from '../components/TripPanel';
import ArrivalOverlay from '../components/ArrivalOverlay';
import RouteSidebar from '../components/RouteSidebar';
import BookmarkSidebar from '../components/BookmarkSidebar';
import SettingScreen from './SettingScreen';
import MapLegend from '../components/MapLegend';
import CategoryChips from '../components/CategoryChips';
import { loadPlacesLibrary } from '../utils/loadGoogleMaps';
import PlacesExplorer from '../components/PlacesExplorer';
import PlaceDetailsPopup from '../components/PlaceDetailsPopup';
import { suggestPlaces, resolvePlace, searchPlaces, reverseGeocode, walkingPath } from '../services/places';
import { fetchPlan, fetchTerminals, fetchRoutesNearPin } from '../services/api';
import { tripTraffic } from '../services/traffic';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { saveBookmark, saveTripHistory } from '../services/auth';
import { clearActiveTrip } from '../services/tripStorage';
import useBottomSheet, { SHEET_PEEK } from '../hooks/useBottomSheet';
import useTripTracking from '../hooks/useTripTracking';
import * as Location from 'expo-location';
import { C } from '../theme';

const CATEGORIES = [
  { key: 'terminals', label: 'Terminals', icon: Bus },
  { key: 'malls', label: 'Malls', query: 'shopping malls', icon: ShoppingBag },
  { key: 'restaurants', label: 'Restaurants', query: 'restaurants', icon: Utensils },
  { key: 'hotels', label: 'Hotels', query: 'hotels', icon: Bed },
  { key: 'museums', label: 'Museums', query: 'museums', icon: Landmark },
  { key: 'pharmacies', label: 'Pharmacies', query: 'pharmacies', icon: Pill },
  { key: 'atm', label: 'ATM', query: 'ATMs', icon: CreditCard },
];

const initial = (p) => (p && typeof p === 'object' && p.lat != null ? { name: p.name, lat: p.lat, lng: p.lng } : null);
const LEG_COLORS = ['#3B7A57', '#D69E2E', '#7B4B94', '#DD6B20', '#1A73E8'];
const legFare = (l) => Number(l.base_fare) + Math.max(0, l.distance_km - 4) * (Number(l.per_km_rate) || 0);

function formatTrip(t) {
  const km = t.legs.reduce((s, l) => s + Number(l.distance_km), 0);
  const fare = t.legs.reduce((s, l) => s + legFare(l), 0);
  const mins = Math.round(t.minutes);
  const steps = [];
  t.legs.forEach((l, i) => {
    steps.push(`Walk ${Math.round(t.walks[i].meters)} m to board ${l.route_id}`);
    steps.push(`ride ${l.route_id} for ${l.distance_km} km`);
  });
  steps.push(`walk ${Math.round(t.walks[t.walks.length - 1].meters)} m to your destination`);
  return {
    code: t.legs.map((l) => l.route_id).join(' + '),
    name: t.legs.map((l) => l.route_name).join(' \u2192 '),
    fare: Math.round(fare * 100) / 100,
    mins,
    time: `${Math.round(mins * 0.85)}\u2013${Math.round(mins * 1.2)} mins`,
    km: Math.round(km * 10) / 10,
    walk: Math.max(1, Math.round(t.walk_total_m / 80)),
    transfers: t.legs.length - 1,
    legs: t.legs.map((l, i) => ({
      route_id: l.route_id,
      coords: l.coords,
      km: Number(l.distance_km),
      color: LEG_COLORS[i % LEG_COLORS.length],
    })),
    walks: t.walks,
    stops: t.legs.flatMap((l) => [l.board, l.alight]),
    notes: steps.join(', ') + '.',
  };
}

function FadeInView({ children, style }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    opacity.setValue(0);
    translateY.setValue(8);

    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }),
    ]);

    anim.start();
    return () => anim.stop();
  }, [opacity, translateY]);

  return (
    <Animated.View style={[{ flex: 1, opacity, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
}

function SearchSuggestion({ item, onPress }) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={{
        minHeight: 48,
        paddingHorizontal: 14,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: C.creamDeep,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        backgroundColor: hovered ? '#f1f3f4' : C.creamLight,
      }}
    >
      <Search size={18} color={C.brown} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: C.ink }}>{item.name}</Text>
        {!!item.address && (
          <Text style={{ fontSize: 11, color: C.brown }} numberOfLines={1}>{item.address}</Text>
        )}
      </View>
    </Pressable>
  );
}


function AnimatedDropdown({ items, visible, onPick, style }) {
  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  const cache = useRef(items);

  
  if (items.length > 0) cache.current = items;
  const shown = visible ? items : cache.current;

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
          opacity: progress,
          transform: [{
            translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }),
          }],
        },
        style,
      ]}
    >
      {shown.map((item, i) => {
        
        const start = Math.min(i * 0.12, 0.48);
        const end = start + 0.52;
        return (
          <Animated.View
            key={item.id || `${item.name}|${item.address}`}
            style={{
              opacity: progress.interpolate({ inputRange: [start, end], outputRange: [0, 1], extrapolate: 'clamp' }),
              transform: [{
                translateY: progress.interpolate({ inputRange: [start, end], outputRange: [8, 0], extrapolate: 'clamp' }),
              }],
            }}
          >
            <SearchSuggestion item={item} onPress={() => onPick(item)} />
          </Animated.View>
        );
      })}
    </Animated.View>
  );
}

function PlaceField({ label, labelColor, value, placeholder, active, picking, pinColor, onChangeText, onFocus, onPickOnMap }) {
  const hot = active || picking;
  return (
    <View style={{
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      minHeight: 58,
      backgroundColor: C.cream,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: hot ? pinColor : C.creamDeep,
      paddingHorizontal: 12,
      paddingVertical: 6,
    }}>
      <Pressable
        onPress={onPickOnMap}
        accessibilityLabel="Pick on map"
        hitSlop={8}
        style={{
          width: 38,
          height: 38,
          borderRadius: 19,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: picking ? pinColor : C.creamLight,
          borderWidth: 1,
          borderColor: picking ? pinColor : C.creamDeep,
        }}
      >
        <MapPin size={20} color={picking ? C.cream : pinColor} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 10, fontWeight: '800', letterSpacing: 0.8, color: labelColor }}>{label}</Text>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={onFocus}
          placeholder={placeholder}
          placeholderTextColor="#8a8a8a"
          style={{ color: C.ink, fontSize: 14, fontWeight: '700', paddingVertical: 2, outlineStyle: 'none' }}
        />
      </View>
    </View>
  );
}

const TRIP_PEEK = 200;
const EXPLORE_COLORS = ['#3B7A57', '#D69E2E', '#7B4B94', '#DD6B20', '#1A73E8', '#0F766E', '#B45309'];
const EMPTY_ROUTE = { coords: [], legs: [], walks: [], stops: [], traffic: [], terminals: [], padding: 60 };
const tkey = (r) => `${r.code}|${r.legs[0].coords[0].map((n) => n.toFixed(4)).join(',')}`;
const withTraffic = (r, t) => {
  const mins = Math.max(1, r.mins + t.extraMin);
  return {
    ...r,
    mins,
    time: `${Math.round(mins * 0.9)}\u2013${Math.round(mins * 1.15)} mins`,
    traffic: { level: t.level, extraMin: t.extraMin, arrive: new Date(Date.now() + mins * 60000) },
  };
};

export default function RouteResultsScreen({ start: s0, dest: d0, onHome, resume = null }) {
  const { preferences } = usePreferences();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  const [containerH, setContainerH] = useState(0);
  const tracking = useTripTracking();
  const peek = tracking.active ? TRIP_PEEK : SHEET_PEEK;
  const sheet = useBottomSheet(wide ? 0 : containerH, peek);
  const followInset = wide ? 0
    : sheet.snap === 0 ? peek
    : sheet.snap === 1 ? Math.round(containerH * 0.5)
    : Math.round(containerH * 0.88);
  const topInset = Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : Platform.OS === 'ios' ? 44 : 0;

  const [activeTab, setActiveTab] = useState('dashboard');
  const [dashboardAnimKey, setDashboardAnimKey] = useState(0);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const sidebarProgress = useRef(new Animated.Value(1)).current;

  const [start, setStart] = useState(initial(s0));
  const [dest, setDest] = useState(initial(d0));
  const [mapCenter, setMapCenter] = useState({ lat: 10.3157, lng: 123.8854 });
  const [startText, setStartText] = useState(s0?.name || '');
  const [destText, setDestText] = useState(d0?.name || '');
  const [activeField, setActiveField] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [pickMode, setPickMode] = useState(null);

  const pinScale = useRef(new Animated.Value(0)).current;
  const explorePinScale = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (pickMode) {
      pinScale.setValue(0);
      Animated.spring(pinScale, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
    }
  }, [pickMode, pinScale]);

  useEffect(() => {
    const animation = Animated.timing(sidebarProgress, {
      toValue: wide && sidebarCollapsed ? 0 : 1,
      duration: 240,
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [sidebarCollapsed, wide, sidebarProgress]);

  const { user, requireLogin, logout } = useAuth();
  const userRef = useRef(user);
  userRef.current = user;
  const [saveState, setSaveState] = useState('idle');
  const [saveError, setSaveError] = useState('');

  const handleSaveTrip = async () => {
    if (!start || !dest || saveState === 'saving') return;
    if (!requireLogin()) return;
    setSaveState('saving');
    try {
      const res = await saveBookmark({ start, dest });
      setSaveState(res.already_saved ? 'already' : 'saved');
    } catch (e) {
      if (e.status === 401) logout();
      setSaveError(e.message || 'Could not save this trip.');
      setSaveState('error');
    }
    setTimeout(() => setSaveState('idle'), 2800);
  };

  const selectTab = (tab) => {
    setSidebarCollapsed(false);
    setActiveTab(tab);
    if (tab === 'dashboard') {
      setDashboardAnimKey((k) => k + 1);
    }
    if (!wide && sheet.snap === 0) sheet.snapTo(1);
  };

  const [fareType, setFareType] = useState(preferences.passengerType);
  useEffect(() => setFareType(preferences.passengerType), [preferences.passengerType]);

  const [routes, setRoutes] = useState([]);
  const [selected, setSelected] = useState(null);
  const [fallback, setFallback] = useState(null);
  const [loading, setLoading] = useState(false);

  const [searchedAreaActive, setSearchedAreaActive] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [exploreSuggestions, setExploreSuggestions] = useState([]);
  const [exploreSuggestionsLoading, setExploreSuggestionsLoading] = useState(false);

  const [terminals, setTerminals] = useState([]);
  const [terminalsLoading, setTerminalsLoading] = useState(true);
  const [focusTerminal, setFocusTerminal] = useState(null);

  useEffect(() => {
    let active = true;
    fetchTerminals()
      .then((items) => { if (active) setTerminals(items); })
      .finally(() => { if (active) setTerminalsLoading(false); });
    return () => { active = false; };
  }, []);

  const [activePoiCategory, setActivePoiCategory] = useState(null);
  const [poiAnchor, setPoiAnchor] = useState(null);
  const [poiItems, setPoiItems] = useState([]);
  const [selectedPoi, setSelectedPoi] = useState(null);
  const [poiLoading, setPoiLoading] = useState(false);
  const [poiError, setPoiError] = useState('');
  const [poiRequestNonce, setPoiRequestNonce] = useState(0);
  const poiCache = useRef(new Map());
  const activePoiCategoryInfo = CATEGORIES.find((category) => category.key === activePoiCategory);

  useEffect(() => {
    if (!activePoiCategory || !poiAnchor) return;
    const category = CATEGORIES.find((item) => item.key === activePoiCategory);
    if (!category) return;
    const cacheKey = `${category.key}|${poiAnchor.lat.toFixed(4)},${poiAnchor.lng.toFixed(4)}`;
    if (poiCache.current.has(cacheKey)) {
      setPoiItems(poiCache.current.get(cacheKey));
      setPoiLoading(false);
      setPoiError('');
      return;
    }
    if (Platform.OS === 'web' && category.key !== 'terminals') return;
    if (category.key === 'terminals') {
      if (terminalsLoading) return;
      const results = terminals.map((terminal) => ({ ...terminal, address: terminal.area || '' }));
      poiCache.current.set(cacheKey, results);
      setPoiItems(results);
      setPoiLoading(false);
      setPoiError('');
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    setPoiLoading(true);
    setPoiError('');
    searchPlaces(category.query, controller.signal, poiAnchor)
      .then((results) => {
        if (cancelled) return;
        poiCache.current.set(cacheKey, results);
        setPoiItems(results);
      })
      .catch((error) => {
        if (cancelled) return;
        console.warn(`Nearby ${category.label.toLowerCase()} search failed:`, error.message);
        setPoiError(`Couldn't load ${category.label.toLowerCase()}. Tap to retry.`);
      })
      .finally(() => {
        if (!cancelled) setPoiLoading(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [activePoiCategory, poiAnchor, terminals, terminalsLoading, poiRequestNonce]);

  const poiPins = useMemo(
    () => poiItems
      .map((item) => {
        const lat = Number(item.lat ?? item.latitude);
        const lng = Number(item.lng ?? item.longitude);
        return {
          ...item,
          id: String(item.id ?? `${item.name}|${lat}|${lng}`),
          lat,
          lng,
          address: item.address || item.area || '',
        };
      })
      .filter((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng)),
    [poiItems]
  );

  const handleMapMove = useCallback((position) => {
    setMapCenter({ lat: position.lat, lng: position.lng });
  }, []);

  const selectPoiCategory = (category) => {
    const anchor = start ? { lat: start.lat, lng: start.lng } : mapCenter;
    const cacheKey = `${category.key}|${anchor.lat.toFixed(4)},${anchor.lng.toFixed(4)}`;
    if (
      activePoiCategory === category.key
      && poiAnchor?.lat === anchor.lat
      && poiAnchor?.lng === anchor.lng
    ) {
      return;
    }
    const cachedItems = poiCache.current.get(cacheKey);
    setActivePoiCategory(category.key);
    setPoiAnchor(anchor);
    setPoiItems(cachedItems || []);
    setSelectedPoi(null);
    setPoiLoading(!cachedItems);
    setPoiError('');
    setPoiRequestNonce((nonce) => nonce + 1);
  };

  const clearPoiCategory = () => {
    setActivePoiCategory(null);
    setPoiAnchor(null);
    setPoiItems([]);
    setSelectedPoi(null);
    setPoiLoading(false);
    setPoiError('');
  };

  const handlePoiPick = ({ id }) => {
    if (activePoiCategory) {
      setKitFocusId(String(id));
      if (!wide) sheet.snapTo(0);
      return;
    }
    const poi = poiPins.find((item) => item.id === String(id));
    if (poi) {
      if (!wide) sheet.snapTo(0);
      setSelectedPoi(poi);
    }
  };

  const setPoiAsDestination = (poi = selectedPoi) => {
    if (!poi) return;
    setDest({ name: poi.name, lat: poi.lat, lng: poi.lng });
    setSelectedPoi(null);
    clearPoiCategory();
    setKitPlace(null);
    setKitPins([]);
    setHoverId(null);
    setSidebarCollapsed(false);
    if (!wide) sheet.snapTo(1);
    setDashboardAnimKey((k) => k + 1);
    setActiveTab('dashboard');
  };

  const [kitPlace, setKitPlace] = useState(null);
  const [kitPins, setKitPins] = useState([]);
  const [hoverId, setHoverId] = useState(null);
  const [kitFocusId, setKitFocusId] = useState(null);

  const poiPinsMarked = useMemo(
    () => poiPins.map((p) => ({
      ...p,
      selected: !!kitPlace && String(kitPlace.id) === String(p.id),
      hovered: hoverId != null && String(hoverId) === String(p.id),
    })),
    [poiPins, kitPlace, hoverId]
  );

  const kitPinsMarked = useMemo(
    () => kitPins.map((p) => ({
      ...p,
      selected: !!kitPlace && String(kitPlace.id) === String(p.id),
      hovered: hoverId != null && String(hoverId) === String(p.id),
    })),
    [kitPins, kitPlace, hoverId]
  );

  useEffect(() => {
    if (Platform.OS === 'web') loadPlacesLibrary().catch(() => {});
  }, []);

  const usesKit = Platform.OS === 'web' && !!activePoiCategory && activePoiCategory !== 'terminals';
  const nativeKit = Platform.OS !== 'web' && !!activePoiCategory && activePoiCategory !== 'terminals'
    && !!kitPlace && !String(kitPlace.id).startsWith('osm-');
  const poiAnchorPoint = poiAnchor || (start ? { lat: start.lat, lng: start.lng } : mapCenter);
  const terminalMode = activeTab === 'routes' && searchQuery.toLowerCase().trim() === 'terminals';
  const terminalPins = useMemo(
    () => (terminalMode && activePoiCategory !== 'terminals' ? terminals : []),
    [terminalMode, terminals, activePoiCategory]
  );

  useEffect(() => { if (!terminalMode) setFocusTerminal(null); }, [terminalMode]);

  const [explorePick, setExplorePick] = useState(false);
  const [explorePin, setExplorePin] = useState(null);
  const [exploreRadius, setExploreRadius] = useState(500);
  const [exploreRoutes, setExploreRoutes] = useState([]);
  const [exploreLoading, setExploreLoading] = useState(false);
  const [exploreHighlight, setExploreHighlight] = useState(null);
  const [exploreNote, setExploreNote] = useState('');
  const exploreCache = useRef(new Map());
  const exploreOn = activeTab === 'routes' && (explorePick || !!explorePin);

  useEffect(() => {
    const text = searchQuery.trim();
    if (
      activeTab !== 'routes'
      || text.length < 3
      || text.toLowerCase() === 'terminals'
    ) {
      setExploreSuggestions([]);
      setExploreSuggestionsLoading(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const timeout = setTimeout(async () => {
      setExploreSuggestionsLoading(true);
      try {
        const results = await suggestPlaces(text, controller.signal);
        if (!cancelled) {
          setExploreSuggestions(results || []);
        }
      } catch (error) {
        if (error.name !== 'AbortError' && !cancelled) {
          console.warn('Explore place search failed:', error.message);
          setExploreSuggestions([]);
        }
      } finally {
        if (!cancelled) {
          setExploreSuggestionsLoading(false);
        }
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [searchQuery, activeTab]);

  useEffect(() => { if (!wide && (pickMode || explorePick)) sheet.snapTo(0); }, [pickMode, explorePick, wide, sheet]);
  useEffect(() => { if (!wide && activeField) sheet.snapTo(2); }, [activeField, wide, sheet]);

  useEffect(() => {
    if (explorePick) {
      explorePinScale.setValue(0);
      Animated.spring(explorePinScale, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
    }
  }, [explorePick, explorePinScale]);

  useEffect(() => {
    if (!explorePin) {
      setExploreRoutes([]);
      setExploreLoading(false);
      return;
    }

    const cacheKey = `${explorePin.lat.toFixed(5)},${explorePin.lng.toFixed(5)}|${exploreRadius}`;
    const cached = exploreCache.current.get(cacheKey);
    if (cached) {
      setExploreRoutes(cached);
      setExploreLoading(false);
      return;
    }

    let cancelled = false;
    setExploreLoading(true);
    fetchRoutesNearPin(explorePin.lat, explorePin.lng, exploreRadius).then((rows) => {
      if (cancelled) return;
      const mapped = rows.map((r, i) => ({ ...r, color: EXPLORE_COLORS[i % EXPLORE_COLORS.length] }));
      exploreCache.current.set(cacheKey, mapped);
      setExploreRoutes(mapped);
      setExploreLoading(false);
    });
    return () => { cancelled = true; };
  }, [explorePin?.lat, explorePin?.lng, exploreRadius]);

  const dropExplorePin = async (lat, lng, knownName) => {
    setExplorePin({ lat, lng, name: knownName || 'Dropped pin' });
    setExploreHighlight(null);
    if (!knownName) {
      const name = await reverseGeocode(lat, lng);
      if (name) setExplorePin((p) => (p && p.lat === lat && p.lng === lng ? { ...p, name } : p));
    }
  };

  const handleSelectExplorePlace = async (item) => {
    try {
      setExploreSuggestions([]);
      setExploreNote('');
      const place = await resolvePlace(item);
      if (
        !place
        || !Number.isFinite(Number(place.lat))
        || !Number.isFinite(Number(place.lng))
      ) {
        setExploreNote('Could not locate that place. Try another search.');
        return;
      }
      setSearchQuery('');
      setSearchedAreaActive(false);
      setExplorePick(false);
      setExploreHighlight(null);
      await dropExplorePin(
        Number(place.lat),
        Number(place.lng),
        place.name || item.name
      );
    } catch (error) {
      console.warn('Could not select explore location:', error);
      setExploreNote('Could not locate that place. Please try again.');
    }
  };

  const clearExplore = () => {
    setExplorePick(false);
    setExplorePin(null);
    setExploreHighlight(null);
    setExploreNote('');
  };

  const toggleExplorePin = () => {
    setExploreNote('');
    setPickMode(null);
    setSearchQuery('');
    setSearchedAreaActive(false);
    setActiveTab('routes');
    setExplorePick((on) => !on);
  };

  const useMyLocation = async () => {
    setExploreNote('');
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          setExploreNote('This browser cannot share your location. Tap the map instead.');
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setExplorePick(false);
            dropExplorePin(pos.coords.latitude, pos.coords.longitude, 'My location');
          },
          () => setExploreNote('Could not get your location. Allow location access in the browser, or tap the map instead.'),
          { enableHighAccuracy: true, timeout: 10000 }
        );
        return;
      }
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setExploreNote('Location permission was denied. Allow it in your phone settings, or tap the map instead.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setExplorePick(false);
      dropExplorePin(pos.coords.latitude, pos.coords.longitude, 'My location');
    } catch (e) {
      setExploreNote('Could not get your location. Turn on location services, or tap the map instead.');
    }
  };

  const planFromPin = () => {
    if (!explorePin) return;
    setDest({ name: explorePin.name, lat: explorePin.lat, lng: explorePin.lng });
    setDashboardAnimKey((k) => k + 1);
    setActiveTab('dashboard');
  };

  const exploreMap = useMemo(() => {
    if (!exploreOn || !explorePin) return null;
    return {
      center: { lat: explorePin.lat, lng: explorePin.lng },
      radius: exploreRadius,
      routes: exploreRoutes.map((r) => ({ route_id: r.route_id, color: r.color, lines: r.lines })),
      highlight: exploreHighlight,
    };
  }, [exploreOn, explorePin, exploreRadius, exploreRoutes, exploreHighlight]);

  useEffect(() => { setStartText(start?.name || ''); }, [start]);
  useEffect(() => { setDestText(dest?.name || ''); }, [dest]);

  const query = activeField === 'start' ? startText : activeField === 'dest' ? destText : '';
  const activePlace = activeField === 'start' ? start : activeField === 'dest' ? dest : null;

  // remember the last active field so the dropdown stays in place while it fades out
  const lastField = useRef('start');
  if (activeField) lastField.current = activeField;

  useEffect(() => {
    if (!activeField || query.trim().length < 3 || query === activePlace?.name) {
      setSuggestions([]);
      return;
    }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try { setSuggestions(await suggestPlaces(query, ctrl.signal)); }
      catch (e) {
        if (e.name !== 'AbortError') {
          console.warn('Place search failed:', e.message);
          setSuggestions([]);
        }
      }
    }, 400);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [activeField, query, activePlace?.name]);

  const choose = async (item) => {
    const field = activeField;
    setSuggestions([]);
    setActiveField(null);
    if (field === 'start') setStartText(item.name); else setDestText(item.name);
    const p = await resolvePlace(item);
    if (!p) return;
    if (field === 'start') setStart(p); else setDest(p);
  };

  const skipPlanRef = useRef(!!resume);
  useEffect(() => {
    if (skipPlanRef.current) { skipPlanRef.current = false; return; }
    setRoutes([]);
    setSelected(null);
    setFallback(null);
    if (!start || !dest) { setLoading(false); return; }
    let cancelled = false;
    (async () => {
      setLoading(true);
      const { itineraries, fallback: fb } = await fetchPlan(start.lat, start.lng, dest.lat, dest.lng, 3);
      if (cancelled) return;
      const options = itineraries.map(formatTrip);
      setRoutes(options);
      setSelected(options.length ? options[0].code : null);
      setFallback(options.length ? null : fb);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [start, dest]);

  const sel = routes.find((r) => r.code === selected) || null;
  const activeRoute = sel || routes[0] || { fare: 13, color: '#3B7A57' };

  const [liveTraffic, setLiveTraffic] = useState({});
  const [trafficPending, setTrafficPending] = useState(null);
  const selKey = sel ? tkey(sel) : null;

  useEffect(() => {
    if (!sel) return;
    const key = tkey(sel);
    let cancelled = false;
    let timer = null;
    const load = (attempt) => {
      setTrafficPending(key);
      tripTraffic(sel.legs).then((t) => {
        setTrafficPending((p) => (p === key ? null : p));
        if (t) {
          setLiveTraffic((prev) => ({ ...prev, [key]: t }));
          return;
        }
        if (!cancelled && attempt < 2) timer = setTimeout(() => load(attempt + 1), 25000);
      });
    };
    load(0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [selKey]);

  const shownRoutes = routes.map((r) => {
    const t = liveTraffic[tkey(r)];
    if (t) return withTraffic(r, t);
    return trafficPending === tkey(r) ? { ...r, trafficLoading: true } : r;
  });

  const fare = activeRoute.fare * (fareType === 'regular' ? 1 : 0.8);

  const walkList = useMemo(() => {
    if (sel) return sel.walks;
    if (fallback && start && dest) {
      const list = [];
      if (fallback.near_start) list.push({ from: start, to: fallback.near_start });
      if (fallback.near_dest) list.push({ from: fallback.near_dest, to: dest });
      return list;
    }
    return [];
  }, [sel, fallback, start, dest]);

  const [walkPaths, setWalkPaths] = useState([]);
  useEffect(() => {
    setWalkPaths([]);
    if (!walkList.length) return;
    let cancelled = false;
    Promise.all(walkList.map((w) => walkingPath(w.from, w.to))).then((paths) => {
      if (!cancelled) setWalkPaths(paths);
    });
    return () => { cancelled = true; };
  }, [walkList]);

  const mapRoute = useMemo(() => {
    const walks = walkList.map((w, i) => ({ from: w.from, to: w.to, coords: walkPaths[i] || null }));
    if (sel) {
      const trafficInfo = liveTraffic[tkey(sel)];
      return {
        coords: [],
        legs: sel.legs,
        walks,
        stops: sel.stops,
        traffic: trafficInfo?.segments || [],
        terminals: [],
        padding: 60,
      };
    }
    if (fallback && start && dest) {
      const stops = [fallback.near_start, fallback.near_dest].filter(Boolean);
      return { coords: [], legs: [], walks, stops, traffic: [], terminals: [], padding: 60 };
    }
    return { coords: [], legs: [], walks: [], stops: [], traffic: [], terminals: [], padding: 60 };
  }, [sel, fallback, start, dest, walkList, walkPaths, liveTraffic]);

  const markers = useMemo(
    () => ({
      start: start ? { lat: start.lat, lng: start.lng } : null,
      dest: dest ? { lat: dest.lat, lng: dest.lng } : null,
    }),
    [start, dest]
  );

  const handlePick = async (m) => {
    if (explorePick) {
      setExplorePick(false);
      dropExplorePin(m.lat, m.lng);
      return;
    }
    if (!pickMode) return;
    const mode = pickMode;
    setPickMode(null);
    const name = (await reverseGeocode(m.lat, m.lng)) || 'Pinned location';
    const p = { name, lat: m.lat, lng: m.lng };
    if (mode === 'start') setStart(p); else setDest(p);
  };

  const swap = () => { setStart(dest); setDest(start); };

  const handleSidebarSearchChange = (text) => {
    setSearchQuery(text);
    setSearchedAreaActive(text.length > 0);
    setExploreSuggestions([]);
    setExploreNote('');
  };

  const handleClearSearch = () => {
    clearExplore();
    setSearchQuery('');
    setSearchedAreaActive(false);
  };

  const handleSelectAreaDestination = async (venue) => {
    let lat = venue.lat ?? venue.latitude;
    let lng = venue.lng ?? venue.longitude;
    if (lat == null) {
      try {
        const found = await searchPlaces(`${venue.name}, ${venue.address || ''}`);
        if (found[0]) { lat = found[0].lat; lng = found[0].lng; }
      } catch (e) {}
    }
    if (lat != null) setDest({ name: venue.name, lat, lng });
    setDashboardAnimKey((k) => k + 1);
    setActiveTab('dashboard');
  };

  const handleTerminalPick = (m) => {
    const t = terminals.find((x) => x.id === m.id);
    if (t) handleSelectAreaDestination({ ...t, address: t.area });
  };

  const [tripAlert, setTripAlert] = useState(null);
  const [tripSummary, setTripSummary] = useState(null);
  const tripMetaRef = useRef(null);
  const arrivedRef = useRef(false);
  const alertTimer = useRef(null);
  useEffect(() => () => clearTimeout(alertTimer.current), []);

  const showAlert = (text, tone = 'info', ms = 6000) => {
    clearTimeout(alertTimer.current);
    setTripAlert({ text, tone });
    alertTimer.current = setTimeout(() => setTripAlert(null), ms);
  };

  const finishTrip = useCallback(() => {
    const m = tripMetaRef.current;
    if (!m || arrivedRef.current) return;
    arrivedRef.current = true;
    Vibration.vibrate([0, 500, 200, 500]);
    clearTimeout(alertTimer.current);
    setTripAlert(null);
    clearActiveTrip();
    const endedAt = Date.now();
    const minutes = Math.max(1, Math.round((endedAt - m.startedAt) / 60000));
    const loggedIn = !!userRef.current;
    setTripSummary({ destName: m.dest?.name, minutes, km: m.trip.km, code: m.trip.code, saved: loggedIn ? 'saving' : 'login' });
    if (!loggedIn || !m.start || !m.dest) return;
    saveTripHistory({
      start: { name: m.start.name, lat: m.start.lat, lng: m.start.lng },
      dest: { name: m.dest.name, lat: m.dest.lat, lng: m.dest.lng },
      route_code: m.trip.code,
      route_name: m.trip.name,
      km: m.trip.km,
      fare: m.trip.fare,
      planned_minutes: m.trip.mins,
      actual_minutes: minutes,
      started_at: new Date(m.startedAt).toISOString(),
      ended_at: new Date(endedAt).toISOString(),
    })
      .then(() => setTripSummary((t) => (t ? { ...t, saved: 'saved' } : t)))
      .catch(() => setTripSummary((t) => (t ? { ...t, saved: 'error' } : t)));
  }, []);

  const handleTripEvent = useCallback((e) => {
    if (e.type === 'atBoardingStop') { showAlert(`Wait here for ${e.route_id}`); Vibration.vibrate(120); }
    else if (e.type === 'boarded') { showAlert(`You're on ${e.route_id}`); Vibration.vibrate(120); }
    else if (e.type === 'getReady') { showAlert(`Get ready to get off \u00B7 ${e.remainingM} m`, 'warn'); Vibration.vibrate([0, 300, 150, 300]); }
    else if (e.type === 'nextStop') { showAlert('Your stop is next', 'warn'); Vibration.vibrate([0, 500, 200, 500]); }
    else if (e.type === 'alighted') { showAlert(`You got off ${e.route_id}`); Vibration.vibrate(120); }
    else if (e.type === 'backOnRoute') { showAlert('Back on your route'); }
    else if (e.type === 'arrived') { finishTrip(); }
  }, [finishTrip]);

  const startTrip = () => {
    if (!sel) return;
    setTripAlert(null);
    arrivedRef.current = false;
    tripMetaRef.current = { trip: sel, start, dest, startedAt: Date.now() };
    if (!wide) sheet.snapTo(0);
    tracking.start(sel, { walkPaths, onEvent: handleTripEvent, meta: { start, dest } });
  };

  const endTrip = () => { clearTimeout(alertTimer.current); setTripAlert(null); tracking.stop(); };
  const closeArrival = () => { setTripSummary(null); endTrip(); };

  const replanFromHere = () => {
    const u = tracking.user;
    endTrip();
    if (u) setStart({ name: 'My location', lat: u.lat, lng: u.lng });
  };

  useEffect(() => {
    if (!resume) return;
    tripMetaRef.current = { trip: resume.trip, start: resume.meta?.start, dest: resume.meta?.dest, startedAt: resume.startedAt };
    setRoutes([resume.trip]);
    setSelected(resume.trip.code);
    if (!wide) sheet.snapTo(0);
    tracking.start(resume.trip, {
      walkPaths: resume.walkPaths || [],
      onEvent: handleTripEvent,
      meta: resume.meta,
      initial: resume.snapshot,
      startedAt: resume.startedAt,
    });
  }, []);

  const nav = <TopNav active={activeTab} onSelectTab={selectTab} onHome={onHome} />;

  return (
    <View
      onLayout={(e) => setContainerH(e.nativeEvent.layout.height)}
      style={{
        flex: 1,
        flexDirection: wide ? 'row' : 'column',
        backgroundColor: C.cream,
        width: '100%',
        ...(Platform.OS === 'web' ? { height: '100vh' } : {}),
      }}
    >
      {activeTab === 'settings' ? (
        <View style={{ flex: 1 }}>
          <View style={{ width: wide ? 380 : '100%', borderRightWidth: 1, borderRightColor: C.creamDeep }}>
            {nav}
          </View>
          <SettingScreen />
        </View>
      ) : (
        <>
          <Animated.View
            style={wide
              ? { width: sidebarProgress.interpolate({ inputRange: [0, 1], outputRange: [0, 380] }), overflow: 'hidden', flexShrink: 0 }
              : {
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  height: sheet.height,
                  zIndex: 40,
                  elevation: 24,
                  overflow: 'hidden',
                  backgroundColor: C.creamLight,
                  borderTopLeftRadius: 24,
                  borderTopRightRadius: 24,
                  borderWidth: 1,
                  borderColor: C.creamDeep,
                }}
            pointerEvents={wide && sidebarCollapsed ? 'none' : 'auto'}
            accessibilityElementsHidden={wide && sidebarCollapsed}
            importantForAccessibility={wide && sidebarCollapsed ? 'no-hide-descendants' : 'auto'}
          >
            <Animated.View
              style={{
                flex: 1,
                transform: [{ translateX: wide ? sidebarProgress.interpolate({ inputRange: [0, 1], outputRange: [-380, 0] }) : 0 }],
                width: wide ? 380 : '100%',
                minWidth: wide ? 380 : '100%',
                maxWidth: wide ? 380 : '100%',
                backgroundColor: C.creamLight,
                borderRightWidth: wide ? 1 : 0,
                borderRightColor: C.creamDeep,
                flexShrink: 0,
              }}
            >
              {!wide && (
                <View {...sheet.panHandlers} style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 6 }}>
                  <View style={{ width: 44, height: 5, borderRadius: 3, backgroundColor: C.creamDeep, marginVertical: 6 }} />
                </View>
              )}
              {tracking.active ? (
                <TripPanel
                  state={tracking.state}
                  steps={tracking.steps}
                  startedAt={tracking.startedAt}
                  onManualBoard={tracking.manualBoard}
                  onManualAlight={tracking.manualAlight}
                  onManualArrive={tracking.manualArrive}
                  onEnd={endTrip}
                  onReplan={replanFromHere}
                />
              ) : (
                <>
                  {nav}
                  <View style={{ flex: 1, minHeight: 0 }}>
                    {activePoiCategoryInfo && (
                      <PlacesExplorer
                        category={activePoiCategoryInfo}
                        anchor={poiAnchorPoint}
                        items={poiPins}
                        loading={poiLoading}
                        error={poiError}
                        onRetry={() => { setPoiError(''); setPoiLoading(true); setPoiRequestNonce((n) => n + 1); }}
                        onClose={() => { clearPoiCategory(); setKitPlace(null); setKitPins([]); setHoverId(null); }}
                        onPickPlace={(p) => { setKitPlace(p); if (p && !wide) sheet.snapTo(0); }}
                        onHover={setHoverId}
                        selectedId={kitPlace?.id}
                        onResults={setKitPins}
                        focusId={kitFocusId}
                        onFocusHandled={() => setKitFocusId(null)}
                      />
                    )}
                    {!activePoiCategoryInfo && activeTab === 'routes' && (
                      <RouteSidebar
                        exploreOn={exploreOn}
                        pinPicking={explorePick}
                        explore={{ pin: explorePin, radius: exploreRadius, routes: exploreRoutes, loading: exploreLoading, highlight: exploreHighlight }}
                        exploreNote={exploreNote}
                        onTogglePin={toggleExplorePin}
                        onRadius={setExploreRadius}
                        onClearExplore={clearExplore}
                        onUseMyLocation={useMyLocation}
                        onHighlight={setExploreHighlight}
                        onPlanFromPin={planFromPin}
                        terminals={terminals}
                        focusTerminalId={focusTerminal}
                        onFocusTerminal={setFocusTerminal}
                        searchedAreaActive={searchedAreaActive}
                        searchQuery={searchQuery}
                        onSearchChange={handleSidebarSearchChange}
                        onClearSearch={handleClearSearch}
                        onSelectDestination={handleSelectAreaDestination}
                        placeSuggestions={exploreSuggestions}
                        placeSuggestionsLoading={exploreSuggestionsLoading}
                        onSelectExplorePlace={handleSelectExplorePlace}
                      />
                    )}
                    {!activePoiCategoryInfo && activeTab === 'bookmark' && (
                      <BookmarkSidebar
                        onSelectBookmark={(bookmarkStart, bookmarkDest) => {
                          setStart(bookmarkStart);
                          setDest(bookmarkDest);
                          setStartText(bookmarkStart.name);
                          setDestText(bookmarkDest.name);
                          setDashboardAnimKey((k) => k + 1);
                          setActiveTab('dashboard');
                        }}
                      />
                    )}
                    {!activePoiCategoryInfo && activeTab === 'dashboard' && (
                      <FadeInView key={`dashboard-${dashboardAnimKey}`}>
                        <KeyboardAvoidingView enabled={Platform.OS === 'ios'} behavior="padding" style={{ flex: 1 }}>
                          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 180 }}>
                            <View style={{
                              backgroundColor: '#ffffff',
                              borderRadius: 18,
                              padding: 14,
                              borderWidth: 1,
                              borderColor: C.creamDeep,
                              shadowColor: '#000',
                              shadowOffset: { width: 0, height: 6 },
                              shadowOpacity: 0.12,
                              shadowRadius: 14,
                              elevation: 6,
                              position: 'relative',
                              zIndex: 80,
                            }}>
                              <View style={{ position: 'relative', gap: 8 }}>
                                <PlaceField
                                  label="FROM"
                                  labelColor={C.green}
                                  value={startText}
                                  placeholder="Enter start location"
                                  active={activeField === 'start'}
                                  picking={pickMode === 'start'}
                                  pinColor={C.green}
                                  onChangeText={setStartText}
                                  onFocus={() => setActiveField('start')}
                                  onPickOnMap={() => setPickMode(pickMode === 'start' ? null : 'start')}
                                />
                                <PlaceField
                                  label="TO"
                                  labelColor={C.red}
                                  value={destText}
                                  placeholder="Enter destination"
                                  active={activeField === 'dest'}
                                  picking={pickMode === 'dest'}
                                  pinColor={C.red}
                                  onChangeText={setDestText}
                                  onFocus={() => setActiveField('dest')}
                                  onPickOnMap={() => setPickMode(pickMode === 'dest' ? null : 'dest')}
                                />
                                <Pressable
                                  onPress={swap}
                                  accessibilityLabel="Swap start and destination"
                                  style={{
                                    position: 'absolute',
                                    right: 5,
                                    top: '50%',
                                    marginTop: -21,
                                    width: 42,
                                    height: 42,
                                    borderRadius: 21,
                                    backgroundColor: C.brown,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    borderWidth: 2,
                                    borderColor: '#ffffff',
                                    shadowColor: '#000',
                                    shadowOffset: { width: 0, height: 2 },
                                    shadowOpacity: 0.2,
                                    shadowRadius: 4,
                                    elevation: 5,
                                    zIndex: 90,
                                  }}
                                >
                                  <ArrowUpDown size={20} color={C.cream} />
                                </Pressable>
                              </View>
                              {pickMode && (
                                <Text style={{ marginTop: 10, fontSize: 12, fontWeight: '700', color: pickMode === 'start' ? C.green : C.red }}>
                                  Tap the map to set your {pickMode === 'start' ? 'start' : 'destination'}.
                                </Text>
                              )}

                              {/* Animated dropdown: no `key`, so it stays mounted and animates smoothly */}
                              <AnimatedDropdown
                                visible={!!activeField && suggestions.length > 0}
                                items={suggestions}
                                onPick={choose}
                                style={{
                                  position: 'absolute',
                                  top: lastField.current === 'start' ? 76 : 142,
                                  left: 14,
                                  right: 14,
                                  backgroundColor: C.creamLight,
                                  borderRadius: 12,
                                  borderWidth: 1.5,
                                  borderColor: C.creamDeep,
                                  overflow: 'hidden',
                                  zIndex: 999,
                                  elevation: 30,
                                  shadowColor: '#000',
                                  shadowOffset: { width: 0, height: 6 },
                                  shadowOpacity: 0.2,
                                  shadowRadius: 10,
                                }}
                              />
                              {start && dest && (
                                <Pressable
                                  onPress={handleSaveTrip}
                                  disabled={saveState === 'saving'}
                                  style={({ hovered }) => ({
                                    marginTop: 12,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                    paddingVertical: 12,
                                    borderRadius: 12,
                                    borderWidth: 1.5,
                                    borderColor: saveState === 'saved' || saveState === 'already' ? C.red : 'rgba(163, 22, 33, 0.25)',
                                    backgroundColor: saveState === 'saved' || saveState === 'already' ? C.red
                                      : hovered ? 'rgba(163, 22, 33, 0.08)' : 'transparent',
                                    transition: 'background-color 0.2s ease',
                                  })}
                                >
                                  <Bookmark size={15} color={saveState === 'saved' || saveState === 'already' ? C.cream : C.red} />
                                  <Text style={{
                                    fontSize: 12,
                                    fontWeight: '800',
                                    color: saveState === 'saved' || saveState === 'already' ? C.cream : C.red,
                                  }}>
                                    {saveState === 'saving' ? 'Saving...'
                                      : saveState === 'saved' ? 'Saved to trips'
                                      : saveState === 'already' ? 'Already in your saved trips'
                                      : saveState === 'error' ? saveError
                                      : 'Save this trip'}
                                  </Text>
                                </Pressable>
                              )}
                            </View>
                            <FareCalculator type={fareType} onChange={setFareType} fare={fare} />
                            <View style={{ height: 1, backgroundColor: C.creamDeep }} />
                            <View style={{ gap: 10 }}>
                              <Text style={{ fontSize: 15, fontWeight: '800', color: C.ink }}>
                                {!start || !dest ? 'Choose a start and destination'
                                  : loading ? 'Searching routes...'
                                  : routes.length ? `${routes.length} Options Found`
                                  : 'No jeepney trip found'}
                              </Text>
                              {!loading && !routes.length && fallback && (
                                <View style={{ backgroundColor: C.cream, borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.creamDeep, gap: 6 }}>
                                  <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>
                                    No jeepney connects these two places.
                                  </Text>
                                  {fallback.near_start && (
                                    <Text style={{ fontSize: 12, color: C.brown }}>
                                      Nearest jeepney to your start: {fallback.near_start.route_id}, about {fallback.near_start.walk_m} m away.
                                    </Text>
                                  )}
                                  {fallback.near_dest && (
                                    <Text style={{ fontSize: 12, color: C.brown }}>
                                      Nearest jeepney to your destination: {fallback.near_dest.route_id}, about {fallback.near_dest.walk_m} m away.
                                    </Text>
                                  )}
                                </View>
                              )}
                              {shownRoutes.map((r) => (
                                <RouteCard
                                  key={r.code}
                                  route={r}
                                  active={r.code === activeRoute.code}
                                  onPress={() => setSelected(r.code)}
                                  onStartTrip={Platform.OS === 'web' ? undefined : startTrip}
                                />
                              ))}
                            </View>
                          </ScrollView>
                        </KeyboardAvoidingView>
                      </FadeInView>
                    )}
                  </View>
                </>
              )}
            </Animated.View>
          </Animated.View>

          <View style={wide
            ? { flex: 1, width: '100%', height: '100%', position: 'relative' }
            : { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
            <MapCanvas
              route={exploreOn ? EMPTY_ROUTE : mapRoute}
              explore={exploreMap}
              markers={
                exploreOn
                  ? { start: null, dest: null }
                  : markers
              }
              pois={usesKit ? kitPinsMarked : poiPinsMarked}
              poiCategory={activePoiCategory}
              onMove={handleMapMove}
              onPick={handlePick}
              onPoiPick={handlePoiPick}
              terminals={terminalPins}
              focusTerminal={focusTerminal}
              onTerminalPick={handleTerminalPick}
              userLocation={tracking.user}
              follow={tracking.follow}
              followInset={followInset}
              passed={tracking.passed}
              onFollowOff={() => tracking.setFollow(false)}
            />

            <MapLegend top={wide ? 76 : topInset + 76} defaultCollapsed={true} />

            {tracking.active && !tracking.follow && (
              <Pressable
                onPress={() => tracking.setFollow(true)}
                accessibilityLabel="Recenter on my location"
                style={{
                  position: 'absolute',
                  right: 12,
                  bottom: (followInset || 12) + 62,
                  zIndex: 20,
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: C.creamLight,
                  borderWidth: 1.5,
                  borderColor: C.creamDeep,
                  elevation: 5,
                }}
              >
                <Crosshair size={20} color="#1A73E8" />
              </Pressable>
            )}

            {tracking.active && !!tripAlert && (
              <View pointerEvents="none" style={{ position: 'absolute', left: 12, right: 12, bottom: (followInset || 12) + 10, alignItems: 'center', zIndex: 20 }}>
                <View style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  maxWidth: '100%',
                  paddingHorizontal: 14,
                  paddingVertical: 10,
                  borderRadius: 99,
                  elevation: 6,
                  backgroundColor: tripAlert.tone === 'warn' ? C.red : C.ink,
                }}>
                  <Bell size={16} color={C.cream} />
                  <Text numberOfLines={1} style={{ fontSize: 14, fontWeight: '800', color: C.cream }}>{tripAlert.text}</Text>
                </View>
              </View>
            )}
            {!wide && pickMode && (
              <View pointerEvents="none" style={{ position: 'absolute', top: topInset + 68, left: 0, right: 0, alignItems: 'center', zIndex: 15 }}>
                <View style={{ backgroundColor: '#FFFFFF', borderRadius: 99, paddingHorizontal: 14, paddingVertical: 8, elevation: 4 }}>
                  <Text style={{ fontSize: 12, fontWeight: '800', color: pickMode === 'start' ? C.green : C.red }}>
                    Move the map to set your {pickMode === 'start' ? 'start' : 'destination'}
                  </Text>
                </View>
              </View>
            )}
            {pickMode && (
              <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 30 }}>
                <Animated.View style={{
                  position: 'absolute',
                  width: 160,
                  height: 48,
                  alignItems: 'center',
                  transform: [{ translateY: -24 }, { scale: pinScale }],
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
                      {pickMode === 'start' ? 'Start location' : 'Destination'}
                    </Text>
                  </View>
                  <Svg width={40} height={52} viewBox="0 0 28 36">
                    <Path d="M14 0C6.27 0 0 6.27 0 14C0 23 14 36 14 36S28 23 28 14C28 6.27 21.73 0 14 0Z" fill={pickMode === 'start' ? C.green : C.red} />
                    <Circle cx={14} cy={13} r={6} fill="#FFFFFF" />
                  </Svg>
                </Animated.View>
              </View>
            )}
            {explorePick && (
              <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', zIndex: 30 }}>
                <Animated.View style={{
                  position: 'absolute',
                  width: 160,
                  height: 48,
                  alignItems: 'center',
                  transform: [{ translateY: -24 }, { scale: explorePinScale }],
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
                      Pin Location
                    </Text>
                  </View>
                  <View style={
                    Platform.OS === 'web'
                      ? { filter: 'drop-shadow(0px 2px 4px rgba(0, 0, 0, 0.18))' }
                      : { shadowColor: '#000000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.18, shadowRadius: 4 }
                  }>
                    <Svg width={40} height={52} viewBox="0 0 28 36">
                      <Path d="M14 0C6.27 0 0 6.27 0 14C0 23 14 36 14 36S28 23 28 14C28 6.27 21.73 0 14 0Z" fill={C.red} />
                      <Circle cx={14} cy={13} r={6} fill="#FFFFFF" />
                    </Svg>
                  </View>
                </Animated.View>
              </View>
            )}
            {wide && (
              <Pressable
                onPress={() => setSidebarCollapsed((collapsed) => !collapsed)}
                accessibilityRole="button"
                accessibilityLabel={sidebarCollapsed ? 'Show details panel' : 'Hide details panel'}
                accessibilityState={{ expanded: !sidebarCollapsed }}
                style={({ hovered }) => ({
                  position: 'absolute',
                  left: 0,
                  top: '50%',
                  marginTop: -24,
                  width: 32,
                  height: 48,
                  alignItems: 'center',
                  justifyContent: 'center',
                  zIndex: 20,
                  backgroundColor: hovered ? C.creamDeep : C.creamLight,
                  borderTopRightRadius: 10,
                  borderBottomRightRadius: 10,
                  borderWidth: 1,
                  borderColor: C.creamDeep,
                  boxShadow: '2px 2px 6px rgba(0, 0, 0, 0.12)',
                })}
              >
                {sidebarCollapsed ? <ChevronRight size={20} color={C.ink} /> : <ChevronLeft size={20} color={C.ink} />}
              </Pressable>
            )}

            <CategoryChips
              categories={CATEGORIES}
              activeKey={activePoiCategory}
              onSelect={(c) => { setKitPlace(null); setKitPins([]); setHoverId(null); setSidebarCollapsed(false); selectPoiCategory(c); }}
              onClear={() => { clearPoiCategory(); setKitPlace(null); setKitPins([]); setHoverId(null); }}
              top={wide ? 16 : topInset + 12}
              left={wide ? 56 : 12}
              right={wide ? 56 : 12}
            />
            <PlaceDetailsPopup
              place={activePoiCategoryInfo ? kitPlace : null}
              useKit={usesKit || nativeKit}
              maxHeight={wide ? undefined : Math.round((containerH || 700) * 0.6)}
              onClose={() => setKitPlace(null)}
              onSetDestination={setPoiAsDestination}
              top={wide ? 68 : topInset + 64}
              left={12}
              wide={wide}
            />
            {selectedPoi && !usesKit && (
              <View
                pointerEvents="box-none"
                style={{
                  position: 'absolute',
                  left: 12,
                  right: 12,
                  bottom: (followInset || 12) + 12,
                  alignItems: 'center',
                  zIndex: 35,
                }}
              >
                <View style={{
                  width: '100%',
                  maxWidth: 400,
                  padding: 14,
                  gap: 12,
                  backgroundColor: C.creamLight,
                  borderRadius: 16,
                  borderWidth: 1.5,
                  borderColor: C.creamDeep,
                  elevation: 10,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 3 },
                  shadowOpacity: 0.18,
                  shadowRadius: 8,
                }}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                    <View style={{ flex: 1, gap: 3 }}>
                      <Text numberOfLines={1} style={{ color: C.ink, fontSize: 15, fontWeight: '800' }}>
                        {selectedPoi.name}
                      </Text>
                      <Text numberOfLines={2} style={{ color: C.brown, fontSize: 12 }}>
                        {selectedPoi.address || 'Address unavailable'}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => setSelectedPoi(null)}
                      accessibilityRole="button"
                      accessibilityLabel="Close place details"
                      hitSlop={8}
                      style={{ width: 28, height: 28, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <X size={17} color={C.brown} />
                    </Pressable>
                  </View>
                  <Pressable
                    onPress={() => setPoiAsDestination()}
                    accessibilityRole="button"
                    style={({ pressed }) => ({
                      minHeight: 42,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      borderRadius: 11,
                      backgroundColor: pressed ? C.brown : C.red,
                    })}
                  >
                    <Navigation size={16} color={C.creamLight} />
                    <Text style={{ color: C.creamLight, fontSize: 13, fontWeight: '800' }}>
                      Set as Destination
                    </Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        </>
      )}
      {tripSummary && <ArrivalOverlay summary={tripSummary} onDone={closeArrival} />}
    </View>
  );
}