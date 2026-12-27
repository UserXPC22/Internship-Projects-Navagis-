import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { loadPlacesLibrary } from '../utils/loadGoogleMaps';
import { kitTheme } from '../utils/kitTheme';
import FallbackExplorer from './PlacesExplorer.js';
import PlaceCard from './PlaceCard';
import { C } from '../theme';


const LIST_MODE = 'cards';

const TYPES = {
  malls: ['shopping_mall'],
  restaurants: ['restaurant'],
  hotels: ['lodging'],
  museums: ['museum'],
  pharmacies: ['pharmacy'],
  atm: ['atm'],
};
const RADIUS_M = 3000;

const FIELDS = ['id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount', 'primaryTypeDisplayName',

  'regularOpeningHours', 'utcOffsetMinutes', 'businessStatus'];

const toItem = async (pl) => {
  let open = null;
  try { const v = await pl.isOpen(); open = typeof v === 'boolean' ? v : null; } catch (e) { /* no hours listed */ }
  return {
    id: String(pl.id),
    name: pl.displayName || '',
    address: pl.formattedAddress || '',
    lat: pl.location.lat(),
    lng: pl.location.lng(),
    rating: typeof pl.rating === 'number' ? pl.rating : null,
    ratingCount: pl.userRatingCount || 0,
    type: pl.primaryTypeDisplayName || '',
    photo: null,   
    open,
    googlePlace: true,
  };
};

export default function PlacesExplorer(props) {
  const { category, anchor, onClose, onPickPlace, onResults, onHover, selectedId, focusId, onFocusHandled } = props;
  const types = TYPES[category.key];
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState([]);
  const searchRef = useRef(null);

  const centre = useRef({ key: null, point: null });
  if (centre.current.key !== category.key) centre.current = { key: category.key, point: anchor };
  const searchCentre = centre.current.point;
  const nearbyRef = useRef(null);

  useEffect(() => {
    if (!types) return;
    let alive = true;
    loadPlacesLibrary().then(() => alive && setReady(true)).catch((e) => alive && setErr(e.message));
    return () => { alive = false; };
  }, [types]);

  // ---------- cards mode: fetch ----------
  useEffect(() => {
    if (LIST_MODE !== 'cards' || !ready || !searchCentre) return;
    let alive = true;
    setLoading(true); setErr(''); setItems([]); onResults?.([]);
    (async () => {
      try {
        const { Place, SearchNearbyRankPreference } = await window.google.maps.importLibrary('places');
        const { places } = await Place.searchNearby({
          fields: FIELDS,
          locationRestriction: { center: { lat: searchCentre.lat, lng: searchCentre.lng }, radius: RADIUS_M },
          includedTypes: types,
          maxResultCount: 12,
          rankPreference: SearchNearbyRankPreference.POPULARITY,
          language: 'en',
          region: 'ph',
        });
        if (!alive) return;
        const list = await Promise.all((places || []).filter((pl) => pl.location).map(toItem));
        if (!alive) return;
        setItems(list);
        onResults?.(list.map(({ id, name, lat, lng }) => ({ id, name, lat, lng })));
      } catch (e) {
        console.warn('Nearby search failed:', e);
        if (alive) setErr("Couldn't load places. Check that Places API (New) is enabled for your key.");
      } finally { if (alive) setLoading(false); }
    })();
    return () => { alive = false; };
  }, [ready, category.key]);

  // ---------- kit mode: drive Google's list element ----------
  useEffect(() => {
    if (LIST_MODE !== 'kit' || !ready || !nearbyRef.current || !searchCentre) return;
    nearbyRef.current.locationRestriction = { center: { lat: searchCentre.lat, lng: searchCentre.lng }, radius: RADIUS_M };
    nearbyRef.current.includedTypes = types;
  }, [ready, category.key]);

  useEffect(() => {
    const el = searchRef.current;
    if (LIST_MODE !== 'kit' || !ready || !el) return;
    const pick = async (place) => {
      try {
        await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] });
        onPickPlace?.({ id: String(place.id), name: place.displayName, address: place.formattedAddress || '', lat: place.location.lat(), lng: place.location.lng() });
      } catch (error) { console.warn('Place select failed:', error); }
    };
    const onSelect = (e) => e.place && pick(e.place);
    const onLoad = () => {
      onResults?.((el.places || []).filter((pl) => pl.location).map((pl) => ({
        id: String(pl.id), name: pl.displayName || '', lat: pl.location.lat(), lng: pl.location.lng(),
      })));
    };
    const onError = () => setErr("Couldn't load places. Check the API key / Places UI Kit is enabled.");
    el.addEventListener('gmp-select', onSelect);
    el.addEventListener('gmp-load', onLoad);
    el.addEventListener('gmp-requesterror', onError);
    el.__pick = pick;
    return () => {
      el.removeEventListener('gmp-select', onSelect);
      el.removeEventListener('gmp-load', onLoad);
      el.removeEventListener('gmp-requesterror', onError);
    };
  }, [ready]);

  
  useEffect(() => {
    if (!focusId || !ready) return;
    (async () => {
      try {
        if (LIST_MODE === 'cards') {
          const hit = items.find((p) => p.id === String(focusId));
          if (hit) onPickPlace?.(hit);
        } else if (searchRef.current?.__pick) {
          const { Place } = await window.google.maps.importLibrary('places');
          await searchRef.current.__pick(new Place({ id: String(focusId) }));
        }
      } finally { onFocusHandled?.(); }
    })();
  }, [focusId, ready]);

  if (!types) return <FallbackExplorer {...props} />;

  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: C.creamLight }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: C.creamDeep }}>
        <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Back"><ArrowLeft size={20} color={C.ink} /></Pressable>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '800', color: C.ink, flex: 1 }}>{category.label}</Text>
        {LIST_MODE === 'cards' && !!items.length && <Text style={{ fontSize: 12, color: C.brown, fontWeight: '700' }}>{items.length} nearby</Text>}
      </View>

      {!!err && <Text style={{ color: C.red, padding: 16, fontWeight: '700' }}>{err}</Text>}
      {(!ready || loading) && !err && <ActivityIndicator color={C.red} style={{ marginTop: 24 }} />}

      {ready && !err && LIST_MODE === 'cards' && (
        <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
          {!loading && !items.length && <Text style={{ color: C.brown, padding: 8 }}>No {category.label.toLowerCase()} found nearby.</Text>}
          {items.map((p, i) => (
            <PlaceCard
              key={p.id}
              item={p}
              index={i}
              selected={String(selectedId) === p.id}
              fallbackIcon={category.icon}
              onPress={onPickPlace}
              onHover={onHover}
            />
          ))}
          <Text style={{ fontSize: 11, color: C.brown, textAlign: 'center', paddingVertical: 6 }}>Place data from Google Maps</Text>
        </ScrollView>
      )}

      {ready && !err && LIST_MODE === 'kit' && (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <gmp-place-search ref={searchRef} selectable style={{ width: '100%', display: 'block', ...kitTheme }}>
            <gmp-place-all-content></gmp-place-all-content>
            <gmp-place-nearby-search-request ref={nearbyRef} max-result-count="8"></gmp-place-nearby-search-request>
          </gmp-place-search>
        </div>
      )}
    </View>
  );
}