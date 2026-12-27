import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View, Text, TextInput, Pressable, ScrollView } from 'react-native';
import { Search, X, Navigation, MapPin, Bus, Crosshair } from 'lucide-react-native';
import { C } from '../theme';


const RADII = [
  { m: 300, label: '300 m' },
  { m: 500, label: '500 m' },
  { m: 1000, label: '1 km' },
];

const walkMin = (m) => Math.max(1, Math.round(m / 80));

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

// Fade + slide-up on mount. Use `delay` to stagger lists.
function FadeIn({ children, delay = 0, distance = 10, duration = 260, style }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const a = Animated.timing(anim, {
      toValue: 1,
      duration,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    a.start();
    return () => a.stop();
    
  }, []);

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  return (
    <Animated.View style={[{ opacity: anim, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
}


function RadiusSelector({ radius, onRadius }) {
  const [width, setWidth] = useState(0);
  const index = Math.max(0, RADII.findIndex((r) => r.m === radius));
  const slide = useRef(new Animated.Value(index)).current;

  useEffect(() => {
    const a = Animated.spring(slide, {
      toValue: index,
      tension: 220,
      friction: 22,
      useNativeDriver: Platform.OS !== 'web',
    });
    a.start();
    return () => a.stop();
  }, [index, slide]);

  const segW = width / RADII.length;
  const translateX = slide.interpolate({
    inputRange: RADII.map((_, i) => i),
    outputRange: RADII.map((_, i) => i * segW),
  });

  return (
    <View style={{
      backgroundColor: C.creamLight,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: C.creamDeep,
      padding: 3,
    }}>
      <View
        style={{ flexDirection: 'row' }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      >
        {width > 0 && (
          <Animated.View style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: 0,
            width: segW,
            borderRadius: 9,
            backgroundColor: C.red,
            transform: [{ translateX }],
          }} />
        )}
        {RADII.map((r) => {
          const on = r.m === radius;
          return (
            <Pressable
              key={r.m}
              onPress={() => onRadius(r.m)}
              style={{ flex: 1, paddingVertical: 7, alignItems: 'center' }}
            >
              <Text style={{
                fontSize: 12,
                fontWeight: '700',
                color: on ? C.cream : C.ink,
                transition: 'color 0.2s ease',
              }}>
                {r.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function useInteractiveCardMotion(hovered, pressed, focused = false) {
  const hoverAnim = useRef(new Animated.Value(0)).current;
  const pressAnim = useRef(new Animated.Value(0)).current;
  const focusBounce = useRef(new Animated.Value(1)).current;
  const prevFocusedRef = useRef(focused);

  useEffect(() => {
    const shouldHover = hovered && !focused;
    const animation = Animated.timing(hoverAnim, {
      toValue: shouldHover ? 1 : 0,
      duration: shouldHover ? 180 : 150,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [hovered, focused, hoverAnim]);

  useEffect(() => {
    const animation = Animated.spring(pressAnim, {
      toValue: pressed ? 1 : 0,
      tension: 280,
      friction: 18,
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [pressed, pressAnim]);

  useEffect(() => {
    if (!prevFocusedRef.current && focused) {
      focusBounce.setValue(0.985);
      Animated.spring(focusBounce, {
        toValue: 1,
        tension: 240,
        friction: 16,
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    }
    prevFocusedRef.current = focused;
  }, [focused, focusBounce]);

  const hoverLift = hoverAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });
  const hoverScale = hoverAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.006] });
  const pressScale = pressAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.98] });
  const pressLift = pressAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  return {
    transform: [
      { translateY: Animated.add(focused ? 0 : hoverLift, pressLift) },
      {
        scale: Animated.multiply(
          Animated.multiply(focused ? 1 : hoverScale, pressScale),
          focusBounce
        ),
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

function CodeBadge({ code, strong }) {
  return (
    <View style={{
      backgroundColor: strong ? C.red : C.creamLight,
      borderWidth: 1,
      borderColor: strong ? C.red : C.creamDeep,
      borderRadius: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
    }}>
      <Text style={{
        fontSize: 11,
        fontWeight: '800',
        color: strong ? '#FFFFFF' : C.ink,
      }}>
        {code}
      </Text>
    </View>
  );
}

function PlaceResultCard({ item, onPress }) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const motionStyle = useInteractiveCardMotion(hovered, pressed, false);
  const hot = hovered || pressed;

  return (
    <Animated.View style={motionStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={{
          backgroundColor: pressed ? '#FDF9F9' : '#FFFFFF',
          borderRadius: 14,
          padding: 14,
          borderWidth: 1.5,
          borderColor: hot ? C.red : C.creamDeep,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 12,
          boxShadow: hot
            ? '0 6px 18px rgba(163, 22, 33, 0.14)'
            : '0 2px 8px rgba(0, 0, 0, 0.03)',
          transition: 'border-color 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <View style={{
          width: 38,
          height: 38,
          borderRadius: 12,
          backgroundColor: 'rgba(163, 22, 33, 0.10)',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <MapPin size={19} color={C.red} />
        </View>
        <View style={{
          flex: 1,
          gap: 3,
        }}>
          <Text style={{
            fontSize: 14,
            fontWeight: '800',
            color: C.ink,
          }}>
            {item.name}
          </Text>
          {!!item.address && (
            <Text
              style={{
                fontSize: 12,
                color: C.brown,
              }}
              numberOfLines={2}
            >
              {item.address}
            </Text>
          )}
        </View>
        <Navigation size={16} color={C.red} />
      </Pressable>
    </Animated.View>
  );
}

function RadiusRouteCard({ route, highlighted, onPress }) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const motionStyle = useInteractiveCardMotion(hovered, pressed, highlighted);
  const isHoveringUnpicked = hovered && !highlighted;

  return (
    <Animated.View style={motionStyle}>
      <Pressable
        onPress={onPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        accessibilityState={{ selected: highlighted }}
        style={{
          backgroundColor: highlighted
            ? '#FBF6F6'
            : pressed
              ? '#FDF9F9'
              : '#FFFFFF',
          borderRadius: 14,
          padding: highlighted ? 12 : 12.5,
          gap: 6,
          borderWidth: highlighted ? 2 : 1.5,
          borderColor: highlighted || isHoveringUnpicked || pressed ? C.red : C.creamDeep,
          boxShadow: highlighted
            ? '0 6px 16px rgba(0, 0, 0, 0.08)'
            : isHoveringUnpicked || pressed
              ? '0 6px 18px rgba(163, 22, 33, 0.14)'
              : '0 2px 8px rgba(0, 0, 0, 0.03)',
          transition: 'border-color 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 10,
        }}>
          <View style={{
            backgroundColor: route.color,
            borderRadius: 8,
            paddingHorizontal: 10,
            paddingVertical: 5,
          }}>
            <Text style={{
              color: '#FFFFFF',
              fontWeight: '800',
              fontSize: 13,
            }}>
              {route.route_id}
            </Text>
          </View>
          <Text
            style={{
              flex: 1,
              fontSize: 13,
              fontWeight: '700',
              color: C.ink,
            }}
            numberOfLines={2}
          >
            {route.route_name}
          </Text>
        </View>
        <Text style={{
          fontSize: 12,
          color: C.brown,
        }}>
          {route.distance_m < 15
            ? 'Passes right at the pin'
            : `${route.distance_m} m away`} &#xB7; {walkMin(route.distance_m)} min walk
        </Text>
      </Pressable>
    </Animated.View>
  );
}

function TerminalCard({ t, focused, onFocus, onGo }) {
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const motionStyle = useInteractiveCardMotion(hovered, pressed, focused);
  const isHoveringUnpicked = hovered && !focused;

  const passing = (t.codes || []).filter(
    (c) => !(t.termini || []).includes(c)
  );
  const shown = passing.slice(0, 8);

  return (
    <Animated.View style={motionStyle}>
      <View
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => setHovered(false)}
        style={{
          backgroundColor: focused ? '#FBF6F6' : '#FFFFFF',
          borderRadius: 14,
          overflow: 'hidden',
          borderWidth: focused ? 2 : 1.5,
          borderColor: focused || isHoveringUnpicked || pressed ? C.red : C.creamDeep,
          boxShadow: focused
            ? '0 6px 16px rgba(0, 0, 0, 0.08)'
            : isHoveringUnpicked || pressed
              ? '0 6px 18px rgba(163, 22, 33, 0.14)'
              : '0 2px 8px rgba(0, 0, 0, 0.03)',
          transition: 'border-color 0.2s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.2s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <Pressable
          onPress={() => onFocus(t.id)}
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
          style={{ padding: focused ? 14 : 14.5, gap: 10 }}
        >
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}>
            <View style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: C.ink,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Bus size={18} color={C.cream} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{
                fontSize: 14,
                fontWeight: '800',
                color: C.ink,
              }}>
                {t.name}
              </Text>
              {!!t.area && (
                <Text style={{
                  fontSize: 12,
                  fontWeight: '500',
                  color: C.brown,
                }}>
                  {t.area}
                </Text>
              )}
            </View>
          </View>
          {t.termini.length > 0 && (
            <View style={{ gap: 6 }}>
              <Text style={{
                fontSize: 10,
                fontWeight: '800',
                letterSpacing: 0.6,
                color: C.brown,
              }}>
                STARTS / ENDS HERE
              </Text>
              <View style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 6,
              }}>
                {t.termini.map((c) => (
                  <CodeBadge key={c} code={c} strong />
                ))}
              </View>
            </View>
          )}
          {shown.length > 0 && (
            <View style={{ gap: 6 }}>
              <Text style={{
                fontSize: 10,
                fontWeight: '800',
                letterSpacing: 0.6,
                color: C.brown,
              }}>
                ALSO PASSES
              </Text>
              <View style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                gap: 6,
              }}>
                {shown.map((c) => (
                  <CodeBadge key={c} code={c} />
                ))}
                {passing.length > shown.length && (
                  <Text style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: C.brown,
                    alignSelf: 'center',
                  }}>
                    +{passing.length - shown.length} more
                  </Text>
                )}
              </View>
            </View>
          )}
          {t.codes.length === 0 && (
            <Text style={{ fontSize: 12, color: C.brown }}>
              No active routes are loaded for this terminal yet.
            </Text>
          )}
        </Pressable>
        <View style={{
          paddingHorizontal: 14,
          paddingBottom: 14,
        }}>
          <Pressable
            onPress={() => onGo(t)}
            style={({ pressed: btnPressed, hovered: btnHovered }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              backgroundColor: btnPressed ? C.marigold : btnHovered ? '#85101a' : C.red,
              paddingVertical: 10,
              paddingHorizontal: 16,
              borderRadius: 10,
              alignSelf: 'stretch',
              transition: 'background-color 0.16s ease',
            })}
          >
            <Navigation size={14} color={C.cream} />
            <Text style={{
              fontSize: 12,
              fontWeight: '800',
              color: C.cream,
            }}>
              View Jeepney Route
            </Text>
          </Pressable>
        </View>
      </View>
    </Animated.View>
  );
}

/* ------------------------------------------------------------------ */
/* Explore panel                                                       */
/* ------------------------------------------------------------------ */

function ExplorePanel({
  picking,
  pin,
  radius,
  routes,
  loading,
  note,
  highlight,
  onRadius,
  onClear,
  onMyLocation,
  onHighlight,
  onPlan,
}) {
  const radiusLabel = (
    RADII.find((r) => r.m === radius) || { label: `${radius} m` }
  ).label;

  // 1. Animate the PIN LOCATION card ONLY when a new pin is dropped/moved
  const pinCardAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!pin) return;
    pinCardAnim.setValue(0);
    const anim = Animated.timing(pinCardAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    anim.start();
    return () => anim.stop();
  }, [pin?.lat, pin?.lng, pinCardAnim]);

  // 2. Smoothly transition ONLY the route list when radius changes or routes finish loading
  const routesListAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!pin) return;
    if (loading) {
      Animated.timing(routesListAnim, {
        toValue: 0.45,
        duration: 120,
        easing: Easing.out(Easing.quad),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    } else {
      routesListAnim.setValue(0.35);
      Animated.timing(routesListAnim, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    }
  }, [loading, radius, pin, routesListAnim]);

  const pinCardShift = pinCardAnim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  const routesListShift = routesListAnim.interpolate({ inputRange: [0.35, 1], outputRange: [5, 0] });

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        gap: 12,
        paddingHorizontal: 6,
        paddingTop: 4,
        paddingBottom: 18,
      }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {(picking || !pin) && (
        <View style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 14,
          padding: 14,
          gap: 10,
          borderWidth: 1.5,
          borderColor: picking ? C.red : C.creamDeep,
          boxShadow: picking
            ? '0 6px 18px rgba(163, 22, 33, 0.14)'
            : '0 2px 8px rgba(0, 0, 0, 0.03)',
        }}>
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }}>
            <MapPin size={18} color={C.red} />
            <Text style={{
              fontSize: 14,
              fontWeight: '800',
              color: C.ink,
            }}>
              {pin
                ? 'Tap the map to move the pin'
                : 'Drop a pin on the map'}
            </Text>
          </View>
          <Text style={{
            fontSize: 12,
            color: C.brown,
            lineHeight: 17,
          }}>
            Tap anywhere on the map to see which jeepney routes pass within walking distance of that spot.
          </Text>
          <Pressable
            onPress={onMyLocation}
            style={({ pressed, hovered }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              paddingVertical: 10,
              borderRadius: 10,
              borderWidth: 1.5,
              borderColor: C.red,
              backgroundColor: pressed ? C.creamDeep : hovered ? 'rgba(163, 22, 33, 0.06)' : 'transparent',
              transition: 'background-color 0.16s ease',
            })}
          >
            <Crosshair size={14} color={C.red} />
            <Text style={{
              fontSize: 12,
              fontWeight: '800',
              color: C.red,
            }}>
              Use my location
            </Text>
          </Pressable>
          {!!note && (
            <Text style={{
              fontSize: 12,
              color: C.red,
              fontWeight: '700',
            }}>
              {note}
            </Text>
          )}
        </View>
      )}

      {pin && (
        <View style={{ gap: 12 }}>
          {/* PIN LOCATION CARD (stays steady when switching 300m / 500m / 1km) */}
          <Animated.View
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 14,
              padding: 14,
              gap: 12,
              borderWidth: 1.5,
              borderColor: C.creamDeep,
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
              opacity: pinCardAnim,
              transform: [{ translateY: pinCardShift }],
            }}
          >
            <View style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
            }}>
              <View style={{
                gap: 2,
                flex: 1,
                paddingRight: 8,
              }}>
                <Text style={{
                  fontSize: 15,
                  fontWeight: '800',
                  letterSpacing: 0.5,
                  color: C.black,
                }}>
                  PIN LOCATION
                </Text>
              </View>
              <Pressable
                onPress={onClear}
                style={({ hovered }) => ({
                  paddingVertical: 2,
                  paddingHorizontal: 6,
                  opacity: hovered ? 0.8 : 1,
                })}
              >
                <Text style={{
                  fontSize: 12,
                  fontWeight: '700',
                  color: C.red,
                }}>
                  Clear
                </Text>
              </Pressable>
            </View>
            <View style={{
              height: 1,
              backgroundColor: C.creamDeep,
            }} />
            <View style={{ gap: 6 }}>
              <Text style={{
                fontSize: 11,
                fontWeight: '800',
                letterSpacing: 0.5,
                color: C.brown,
              }}>
                WALKING RADIUS
              </Text>
              {/* Sliding highlight between 300 m / 500 m / 1 km */}
              <RadiusSelector radius={radius} onRadius={onRadius} />
            </View>
            <Pressable
              onPress={onPlan}
              style={({ pressed, hovered }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                backgroundColor: pressed ? C.marigold : hovered ? '#85101a' : C.red,
                paddingVertical: 11,
                borderRadius: 10,
                marginTop: 2,
                transition: 'background-color 0.16s ease',
              })}
            >
              <Navigation size={14} color={C.cream} />
              <Text style={{
                fontSize: 12,
                fontWeight: '800',
                color: C.cream,
              }}>
                Plan a trip from here
              </Text>
            </Pressable>
          </Animated.View>

          {/* ROUTE LIST ONLY (smoothly fades/settles on radius change) */}
          <Animated.View
            style={{
              gap: 12,
              opacity: routesListAnim,
              transform: [{ translateY: routesListShift }],
            }}
          >
            <View style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 4,
            }}>
              <Text style={{
                flex: 1,
                fontSize: 11,
                fontWeight: '800',
                color: C.brown,
                letterSpacing: 0.5,
              }}>
                {loading
                  ? 'LOOKING FOR ROUTES...'
                  : highlight
                    ? `SHOWING ${highlight} IN FULL`
                    : `${routes.length} ${routes.length === 1 ? 'ROUTE' : 'ROUTES'} WITHIN ${radiusLabel.toUpperCase()} \u00B7 TAP TO FOCUS`}
              </Text>
              {!!highlight && (
                <Pressable
                  onPress={() => onHighlight(null)}
                  hitSlop={6}
                >
                  <Text style={{
                    fontSize: 12,
                    fontWeight: '800',
                    color: C.red,
                  }}>
                    Show all
                  </Text>
                </Pressable>
              )}
            </View>

            {!loading && routes.length === 0 && (
              <FadeIn key={radius}>
                <Text style={{
                  fontSize: 13,
                  color: C.brown,
                }}>
                  No active routes pass within {radiusLabel} of this pin. Try a bigger radius or move the pin.
                </Text>
              </FadeIn>
            )}

            {routes.map((r, i) => {
              const on = highlight === r.route_id;
              return (
                <FadeIn key={`${radius}-${r.route_id}`} delay={Math.min(i, 6) * 45}>
                  <RadiusRouteCard
                    route={r}
                    highlighted={on}
                    onPress={() => onHighlight(on ? null : r.route_id)}
                  />
                </FadeIn>
              );
            })}
          </Animated.View>
        </View>
      )}
    </ScrollView>
  );
}

/* ------------------------------------------------------------------ */
/* Sidebar                                                             */
/* ------------------------------------------------------------------ */

export default function RouteSidebar({
  searchedAreaActive,
  searchQuery,
  onSearchChange,
  onClearSearch,
  onSelectDestination,
  terminals = [],
  focusTerminalId = null,
  onFocusTerminal,
  exploreOn = false,
  pinPicking = false,
  explore = null,
  exploreNote = '',
  onTogglePin,
  onRadius,
  onClearExplore,
  onUseMyLocation,
  onHighlight,
  onPlanFromPin,
  placeSuggestions = [],
  placeSuggestionsLoading = false,
  onSelectExplorePlace,
}) {
  const [hoveredClose, setHoveredClose] = useState(false);
  const [hoveredPin, setHoveredPin] = useState(false);
  const sidebarAnim = useRef(new Animated.Value(0)).current;

  // Body (everything under the divider) animation
  const contentAnim = useRef(new Animated.Value(1)).current;
  const [clearTick, setClearTick] = useState(0);
  const firstRun = useRef(true);

  useEffect(() => {
    sidebarAnim.setValue(0);
    const anim = Animated.timing(sidebarAnim, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    anim.start();
    return () => anim.stop();
  }, [sidebarAnim]);

  const normalizedQuery = (searchQuery || '').toLowerCase().trim();
  const terminalMode = normalizedQuery === 'terminals';
  const showCloseButton =
    searchedAreaActive || !!searchQuery || exploreOn;

  const mode = exploreOn
    ? 'explore'
    : terminalMode
      ? 'terminals'
      : (searchQuery || '').trim().length > 0
        ? 'search'
        : 'idle';

  // Fade the body in whenever the "screen" changes (idleâ†’search, searchâ†’terminals, etc.)
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    contentAnim.setValue(0);
    const a = Animated.timing(contentAnim, {
      toValue: 1,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    a.start();
    return () => a.stop();
  }, [mode, clearTick, contentAnim]);

  // Fade out first, then clear, then the effect above fades the new screen in
  const handleClearPress = () => {
    setHoveredClose(false);
    Animated.timing(contentAnim, {
      toValue: 0,
      duration: 150,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    }).start(() => {
      onClearSearch?.();
      setClearTick((t) => t + 1); // guarantees the fade-in runs even if mode doesn't change
    });
  };

  const tooltip = (text, left) => (
    <View style={{
      position: 'absolute',
      top: 38,
      left,
      backgroundColor: C.ink,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 6,
      zIndex: 999,
      elevation: 10,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 48,
    }}>
      <Text style={{
        color: C.cream,
        fontSize: 11,
        fontWeight: '700',
      }}>
        {text}
      </Text>
    </View>
  );

  const sidebarTranslateY = sidebarAnim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  const contentShift = contentAnim.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });

  return (
    <Animated.View style={{
      flex: 1,
      padding: 16,
      gap: 12,
      backgroundColor: C.creamLight,
      maxWidth: 800,
      alignSelf: 'center',
      width: '100%',
      opacity: sidebarAnim,
      transform: [{ translateY: sidebarTranslateY }],
    }}>
      {/* SEARCH BAR */}
      <View style={{
        gap: 12,
        zIndex: 50,
      }}>
        <Text style={{
          fontSize: 18,
          fontWeight: '800',
          color: C.ink,
        }}>
          Route Exploration
        </Text>
        <View style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#FFFFFF',
          borderRadius: 24,
          borderWidth: 1.5,
          borderColor: pinPicking ? C.red : C.creamDeep,
          paddingLeft: 16,
          paddingRight: 10,
          height: 48,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.08,
          shadowRadius: 4,
          elevation: 2,
        }}>
          <TextInput
            value={searchQuery}
            onChangeText={onSearchChange}
            placeholder="Search a place or type terminals"
            placeholderTextColor={C.brown}
            style={{
              flex: 1,
              color: C.ink,
              fontSize: 14,
              fontWeight: '600',
              outlineStyle: 'none',
              paddingVertical: 0,
            }}
          />
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
          }}>
            <View style={{ position: 'relative' }}>
              <Pressable
                onPress={onTogglePin}
                onHoverIn={() => setHoveredPin(true)}
                onHoverOut={() => setHoveredPin(false)}
                accessibilityLabel="Drop a pin to see nearby routes"
                hitSlop={6}
                style={{
                  padding: 6,
                  borderRadius: 99,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: pinPicking
                    ? C.red
                    : hoveredPin
                      ? C.creamDeep
                      : 'transparent',
                }}
              >
                <MapPin
                  size={18}
                  color={pinPicking ? C.cream : C.red}
                  strokeWidth={2.2}
                />
              </Pressable>
              {hoveredPin && tooltip('Drop a pin', -22)}
            </View>
            {!searchQuery && !exploreOn && (
              <View style={{ padding: 6 }}>
                <Search size={18} color={C.brown} />
              </View>
            )}
            {showCloseButton && (
              <View style={{ position: 'relative' }}>
                <Pressable
                  onPress={handleClearPress}
                  onHoverIn={() => setHoveredClose(true)}
                  onHoverOut={() => setHoveredClose(false)}
                  hitSlop={6}
                  style={({ pressed }) => ({
                    padding: 6,
                    borderRadius: 99,
                    backgroundColor: pressed
                      ? C.creamDeep
                      : 'transparent',
                    alignItems: 'center',
                    justifyContent: 'center',
                  })}
                >
                  <X size={18} color={C.red} strokeWidth={2.2} />
                </Pressable>
                {hoveredClose && tooltip('Close', -12)}
              </View>
            )}
          </View>
        </View>
      </View>

      <View style={{
        height: 1,
        backgroundColor: C.creamDeep,
      }} />

      {/* BODY: fades/slides whenever the screen changes or X is pressed */}
      <Animated.View style={{
        flex: 1,
        minHeight: 0,
        opacity: contentAnim,
        transform: [{ translateY: contentShift }],
      }}>
        {exploreOn ? (
          <View
            style={{
              flex: 1,
              position: 'relative',
              minHeight: 0,
            }}
          >
            <ExplorePanel
              picking={pinPicking}
              pin={explore?.pin || null}
              radius={explore?.radius || 500}
              routes={explore?.routes || []}
              loading={!!explore?.loading}
              note={exploreNote}
              highlight={explore?.highlight || null}
              onRadius={onRadius}
              onClear={onClearExplore}
              onMyLocation={onUseMyLocation}
              onHighlight={onHighlight}
              onPlan={onPlanFromPin}
            />
            
          {!!searchQuery?.trim() && !terminalMode && (
            <FadeIn
              distance={6}
              duration={180}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                zIndex: 100,
                elevation: 30,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: C.creamDeep,
                backgroundColor: C.creamLight,
                overflow: 'hidden',
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.25,
                shadowRadius: 10,
                maxHeight: 300,
              }}
            >
              {placeSuggestionsLoading ? (
                <Text style={{
                  paddingHorizontal: 12,
                  paddingVertical: 14,
                  fontSize: 13,
                  color: C.brown,
                  fontWeight: '600',
                }}>
                  Searching places...
                </Text>
              ) : placeSuggestions.length === 0 ? (
                <Text style={{
                  paddingHorizontal: 12,
                  paddingVertical: 14,
                  fontSize: 13,
                  color: C.brown,
                }}>
                  No places found. Try another search.
                </Text>
              ) : (
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  nestedScrollEnabled
                >
                  
                  {placeSuggestions.slice(0, 5).map((item, index, items) => (
                    <FadeIn
                      key={item.placeId || item.id || `${item.name}-${index}`}
                      delay={index * 35}
                      duration={160}
                      distance={4}
                    >
                      <Pressable
                        onPress={() => onSelectExplorePlace?.(item)}
                        style={({ pressed, hovered }) => ({
                          flexDirection: 'row',
                          alignItems: 'center',
                          paddingVertical: 10,
                          paddingHorizontal: 12,
                          gap: 12,
                          borderBottomWidth: index === items.length - 1 ? 0 : 1,
                          borderBottomColor: C.creamDeep,
                          backgroundColor: pressed || hovered ? C.cream : C.creamLight,
                        })}
                      >
                        <Search size={25} color={C.brown} />

                        <View style={{ flex: 1 }}>
                          <Text
                            numberOfLines={1}
                            style={{ color: C.ink, fontWeight: '700' }}
                          >
                            {item.name}
                          </Text>

                          <Text
                            numberOfLines={1}
                            style={{ color: C.brown, fontSize: 12 }}
                          >
                            {item.address}
                          </Text>
                        </View>
                      </Pressable>
                    </FadeIn>
                  ))}

                </ScrollView>
              )}
            </FadeIn>
          )}

          </View>
        ) : terminalMode ? (
          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              gap: 10,
              paddingHorizontal: 6,
              paddingTop: 4,
              paddingBottom: 18,
            }}
          >
            <Text style={{
              fontSize: 11,
              fontWeight: '800',
              color: C.brown,
              letterSpacing: 0.5,
            }}>
              TERMINAL DIRECTORY &#xB7; {terminals.length}{' '}
              {terminals.length === 1 ? 'TERMINAL' : 'TERMINALS'}
            </Text>
            {terminals.length === 0 ? (
              <Text style={{
                fontSize: 13,
                color: C.brown,
                paddingVertical: 12,
              }}>
                No terminals available yet.
              </Text>
            ) : (
              terminals.map((t, i) => (
                <FadeIn key={t.id} delay={Math.min(i, 6) * 45}>
                  <TerminalCard
                    t={t}
                    focused={focusTerminalId === t.id}
                    onFocus={(id) => onFocusTerminal?.(id)}
                    onGo={(term) =>
                      onSelectDestination?.({
                        ...term,
                        address: term.area,
                      })
                    }
                  />
                </FadeIn>
              ))
            )}
          </ScrollView>
        ) : searchQuery.trim().length > 0 ? (
          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              gap: 10,
              paddingHorizontal: 6,
              paddingTop: 4,
              paddingBottom: 18,
            }}
          >
            <Text style={{
              fontSize: 11,
              fontWeight: '800',
              color: C.brown,
              letterSpacing: 0.5,
            }}>
              {placeSuggestionsLoading
                ? 'SEARCHING PLACES...'
                : `PLACES MATCHING "${searchQuery.toUpperCase()}"`}
            </Text>
            {searchQuery.trim().length < 3 ? (
              <Text style={{
                fontSize: 13,
                color: C.brown,
                paddingVertical: 12,
              }}>
                Type at least 3 characters to search for a place.
              </Text>
            ) : placeSuggestionsLoading ? (
              <Text style={{
                fontSize: 13,
                color: C.brown,
                paddingVertical: 12,
              }}>
                Finding places...
              </Text>
            ) : placeSuggestions.length === 0 ? (
              <Text style={{
                fontSize: 13,
                color: C.brown,
                paddingVertical: 12,
              }}>
                No places found. Try another search.
              </Text>
            ) : (
              placeSuggestions.map((item, index) => (
                <FadeIn
                  key={item.placeId || item.id || `${item.name}-${index}`}
                  delay={Math.min(index, 6) * 45}
                >
                  <PlaceResultCard
                    item={item}
                    onPress={() => onSelectExplorePlace?.(item)}
                  />
                </FadeIn>
              ))
            )}
          </ScrollView>
        ) : (
          <View style={{
            paddingVertical: 48,
            alignItems: 'center',
            gap: 12,
            paddingHorizontal: 20,
          }}>
            <View style={{
              width: 60,
              height: 60,
              borderRadius: 30,
              backgroundColor: 'rgba(163, 22, 33, 0.10)',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <MapPin size={26} color={C.red} />
            </View>
            <Text style={{
              fontSize: 16,
              fontWeight: '800',
              color: C.ink,
              textAlign: 'center',
            }}>
              Explore Routes & Places
            </Text>
            <Text style={{
              fontSize: 13,
              color: C.brown,
              textAlign: 'center',
              maxWidth: 360,
              lineHeight: 18,
            }}>
              Search for a place to discover jeepney routes nearby, or press the pin button and tap anywhere on the map to explore routes around that exact location.
            </Text>
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
}