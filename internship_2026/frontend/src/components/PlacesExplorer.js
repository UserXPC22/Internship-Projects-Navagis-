import React from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import PlaceCard from './PlaceCard';
import { C } from '../theme';


export default function PlacesExplorer({
  category, items, loading, error, onRetry, onClose, onPickPlace, onHover, selectedId, focusId, onFocusHandled,
}) {
  React.useEffect(() => {
    if (!focusId) return;
    const hit = items.find((p) => String(p.id) === String(focusId));
    if (hit) onPickPlace?.(hit);
    onFocusHandled?.();
  }, [focusId]);

  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: C.creamLight }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderBottomWidth: 1, borderBottomColor: C.creamDeep }}>
        <Pressable onPress={onClose} hitSlop={8} accessibilityLabel="Back"><ArrowLeft size={20} color={C.ink} /></Pressable>
        <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '800', color: C.ink, flex: 1 }}>{category.label}</Text>
        {!!items.length && <Text style={{ fontSize: 12, color: C.brown, fontWeight: '700' }}>{items.length} found</Text>}
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, gap: 14 }}>
        {loading && <ActivityIndicator color={C.red} />}
        {!!error && <Pressable onPress={onRetry}><Text style={{ color: C.red, fontWeight: '700' }}>{error}</Text></Pressable>}
        {!loading && !error && !items.length && <Text style={{ color: C.brown }}>No {category.label.toLowerCase()} found nearby.</Text>}
        {items.map((p, i) => (
          <PlaceCard
            key={p.id}
            item={p}
            index={i}
            selected={String(selectedId) === String(p.id)}
            fallbackIcon={category.icon}
            onPress={onPickPlace}
            onHover={onHover}
          />
        ))}
      </ScrollView>
    </View>
  );
}