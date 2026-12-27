import React from 'react';
import { View, Text, Pressable } from 'react-native';
import { Footprints, Bus, MapPin, TrafficCone } from 'lucide-react-native';
import { C } from '../theme';

const fmtDist = (m) => (m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
const fmtEta = (s) => (s < 60 ? 'under 1 min' : `${Math.round(s / 60)} min`);

function Btn({ label, onPress, solid, small }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ hovered }) => ({
        height: small ? 34 : 40, paddingHorizontal: small ? 14 : 16, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
        borderWidth: 1.5, borderColor: C.red,
        backgroundColor: solid ? (hovered ? '#85101a' : C.red) : hovered ? 'rgba(163, 22, 33, 0.08)' : 'transparent',
      })}
    >
      <Text style={{ fontSize: 13, fontWeight: '800', color: solid ? C.cream : C.red }}>{label}</Text>
    </Pressable>
  );
}


export default function TripPanel({ state, steps, onManualBoard, onManualAlight, onManualArrive, onEnd, onReplan }) {
  if (!state) return null;
  const step = state.step;
  const isRide = step.kind === 'ride';
  const toDest = step.kind === 'walk' && step.phase === 'toDest';
  const nextRoute = steps?.[state.stepIndex + 1]?.route_id;
  const lastLeg = steps ? state.stepIndex >= steps.length - 2 : false;

  let Icon = isRide ? Bus : Footprints;
  let color = isRide ? C.green : '#1A73E8';
  let title = step.label;
  let detail = `${fmtDist(state.remainingM)} \u00B7 about ${fmtEta(state.etaSec)}`;

  if (isRide && state.getReady) {
    color = C.red; title = 'Get ready to get off'; detail = `${fmtDist(state.remainingM)} to your stop`;
  } else if (isRide) {
    detail = `${fmtDist(state.remainingM)} left \u00B7 about ${fmtEta(state.etaSec)}`;
  } else if (state.atBoardingStop && nextRoute) {
    title = `Wait for ${nextRoute} here`; detail = 'Board when it arrives';
  } else if (toDest) {
    Icon = MapPin; color = C.red;
  }

  return (
    <View style={{ paddingHorizontal: 16, paddingBottom: 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.cream, borderWidth: 1, borderColor: C.creamDeep, alignItems: 'center', justifyContent: 'center' }}>
          <Icon size={18} color={color} />
        </View>
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{title}</Text>
          <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: '600', color: C.brown }}>
            {detail}{!toDest ? ` \u00B7 ${fmtDist(state.totalRemainingM)} to go` : ''}
          </Text>
        </View>
        <Btn label="End" onPress={onEnd} small />
      </View>

      <View style={{ height: 6, borderRadius: 3, backgroundColor: C.creamDeep, overflow: 'hidden' }}>
        <View style={{ width: `${Math.round(state.fractionDone * 100)}%`, height: 6, backgroundColor: C.red }} />
      </View>

      {state.offRoute && isRide ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 10, backgroundColor: 'rgba(197, 48, 48, 0.1)' }}>
          <TrafficCone size={16} color={C.red} />
          <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: C.red }}>This doesn't look like your jeepney</Text>
          <Btn label="Re-plan" onPress={onReplan} solid small />
        </View>
      ) : toDest ? (
        <Btn label="I've arrived" onPress={onManualArrive} solid />
      ) : isRide ? (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Btn label="I got off" onPress={onManualAlight} /></View>
          {lastLeg && <View style={{ flex: 1 }}><Btn label="I've arrived" onPress={onManualArrive} solid /></View>}
        </View>
      ) : (
        <Btn label="I'm on the jeepney" onPress={onManualBoard} />
      )}
    </View>
  );
}