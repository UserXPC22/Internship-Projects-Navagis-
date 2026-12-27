import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { Crosshair } from 'lucide-react-native';
import { searchPlaces } from '../services/places';
import { C } from '../theme';

export default function PlaceSearch({ icon: Icon, color, label, place, onSelect, onPickOnMap, picking }) {
  const [text, setText] = useState(place?.name || '');
  const [results, setResults] = useState([]);
  const [error, setError] = useState(null);

  
  useEffect(() => {
    setText(place?.name || '');
    setResults([]);
  }, [place]);

  
  useEffect(() => {
    if (!text || text === (place?.name || '')) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        setError(null);
        setResults(await searchPlaces(text, ctrl.signal));
      } catch (e) {
        if (e.name !== 'AbortError') setError('Search unavailable right now');
      }
    }, 500);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [text]);

  return (
    <View>
      <View style={{ backgroundColor: C.cream, borderRadius: 8, borderWidth: 1, borderColor: picking ? C.red : C.creamDeep, paddingHorizontal: 10, paddingVertical: 6 }}>
        <Text style={{ fontSize: 10, fontWeight: '800', color: C.brown }}>{label}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon size={14} color={color} />
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="Search a place"
            style={{ flex: 1, paddingVertical: 2, color: C.ink, fontSize: 13, fontWeight: '700', outlineStyle: 'none' }}
          />
          <Pressable onPress={onPickOnMap} accessibilityLabel={`Pick ${label} on map`}>
            <Crosshair size={16} color={picking ? C.red : C.brown} />
          </Pressable>
        </View>
      </View>

      {error && <Text style={{ fontSize: 11, color: C.red, marginTop: 4 }}>{error}</Text>}

      {results.map((r) => (
        <Pressable
          key={r.id}
          onPress={() => { setResults([]); onSelect({ name: r.name, lat: r.lat, lng: r.lng }); }}
          style={{ paddingVertical: 8, paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: C.creamDeep, backgroundColor: C.creamLight }}
        >
          <Text style={{ fontSize: 13, fontWeight: '700', color: C.ink }}>{r.name}</Text>
          <Text style={{ fontSize: 11, color: C.brown }} numberOfLines={1}>{r.address}</Text>
        </Pressable>
      ))}
    </View>
  );
}