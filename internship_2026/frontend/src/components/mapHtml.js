export function mapHtml(apiKey) {
 return `
   <!DOCTYPE html>
   <html>
   <head>
     <meta charset="utf-8" />
     <style>
       html, body, #map { height: 100%; margin: 0; padding: 0; }
     </style>
   </head>
   <body>
     <div id="map"></div>
     <script>
       // Send a message to the app: WebView on phones, parent window in the browser iframe
       function postToApp(str) {
         if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(str); }
         else { parent.postMessage(str, '*'); }
       }
       // Reports errors from inside the map frame to the app's console as "[map] error ..."
       window.onerror = function (msg, src, line) {
         postToApp(JSON.stringify({ type: 'error', msg: msg + ' (line ' + line + ')' }));
       };
       // Google calls this function when it rejects the API key
       window.gm_authFailure = function () {
         postToApp(JSON.stringify({ type: 'error', msg: 'Google Maps rejected the API key' }));
       };
     </script>
     <script>
       var map = null;
       var startMarker = null;
       var destMarker = null;
       var pending = [];
       var terminalMarkers = [];
       var poiById = {};
       var poiKey = '';
       var poiSelId = '';
       var infoWindow = null;
       var trafficLayer = null;
       var currentTrafficState = false;
       // ---- Dashboard route: traces smoothly from origin to destination ----
       var routeObjs = [];          // everything currently drawn for the route: { o: google object, t: 'line' | 'walk' | 'marker' }
       var routeAnimCancel = null;
       var lastRouteKey = '';
       var lastFitKey = '';
       // ---- Pin exploration layers ----
       var exploreCircle = null;
       var exploreCircleR = 0;          // radius currently drawn (it animates towards the target)
       var exploreCircleTarget = 0;
       var exploreCircleCancel = null;
       var exploreCenterKey = '';
       var exploreMarker = null;
       var exploreRecs = {};            // route_id -> { lines:[{outline, main}], cur, from, to, ... }
       var exploreStyleCancel = null;
       var exploreKey = '';
       var exploreData = null;          // the last pin-exploration data drawn
       var exploreAnchors = [];         // where each route's code badge belongs (its point closest to the pin)
       var exploreBadgeMap = {};        // key -> badge marker currently on the map
       var exploreHL = '';              // the route that was focused when the camera last moved
       var exploreClosing = false;
       var exploreSession = 0;
       var badgeTimer = null;
       // Live tracking
       var userMarker = null;
       var userCircle = null;
       var passedPolylines = [];
       var follow = false;
       var followInset = 0;
       var firstFixDone = false;
       var LEG_COLORS = ['#A31621', '#3B7A57', '#D69E2E', '#DD6B20'];
       const CUSTOM_MAP_STYLES = [
         { featureType: 'landscape', elementType: 'geometry', stylers: [{ color: '#f5efe6' }] },
         { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#b9d5e3' }] },
         { featureType: 'road.highway', elementType: 'geometry.fill', stylers: [{ color: '#ffffff' }] },
         { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#e6ded1' }] },
         { featureType: 'road.arterial', elementType: 'geometry.fill', stylers: [{ color: '#ffffff' }] },
         { featureType: 'road.arterial', elementType: 'geometry.stroke', stylers: [{ color: '#ebdcd0' }] },
         { featureType: 'road.local', elementType: 'geometry.fill', stylers: [{ color: '#fbf9f5' }] },
         { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#dedecc' }] },
         { featureType: 'poi.park', elementType: 'labels.text', stylers: [{ visibility: 'off' }] },
         { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
         { featureType: 'poi.attraction', stylers: [{ visibility: 'off' }] },
         { featureType: 'poi.medical', stylers: [{ visibility: 'off' }] },
         { featureType: 'poi.place_of_worship', stylers: [{ visibility: 'off' }] },
         { featureType: 'poi.school', stylers: [{ visibility: 'off' }] },
         { elementType: 'labels.text.fill', stylers: [{ color: '#7a6652' }] },
         { elementType: 'labels.text.stroke', stylers: [{ color: '#ffffff' }, { weight: 3 }] }
       ];
       function updateMapStyles(trafficOn) {
         if (!map) return;
         // When traffic is active, clear custom styles so Google's official traffic colors render cleanly
         map.setOptions({ styles: trafficOn ? [] : CUSTOM_MAP_STYLES });
       }
       // ---- Animation helpers ----
       function linear(t) { return t; }
       function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
       function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
       function lerp(a, b, t) { return a + (b - a) * t; }
       // Runs step(easedProgress, linearProgress) every frame for ms milliseconds. Returns a cancel function.
       function tween(ms, ease, step, done) {
         var raf = 0, start = null, dead = false;
         function frame(ts) {
           if (dead) { return; }
           if (start === null) { start = ts; }
           var t = Math.min(1, (ts - start) / ms);
           step(ease(t), t);
           if (t < 1) { raf = requestAnimationFrame(frame); }
           else if (done) { done(); }
         }
         raf = requestAnimationFrame(frame);
         return function () { dead = true; cancelAnimationFrame(raf); };
       }
       // Fade a marker to a target opacity (and optionally run something when it gets there)
       function fadeMarker(m, target, ms, done) {
         if (m.__cancel) { m.__cancel(); }
         var from = m.getOpacity();
         if (from === undefined || from === null) { from = 1; }
         m.__cancel = tween(ms, easeOutCubic, function (e) {
           m.setOpacity(lerp(from, target, e));
         }, function () {
           m.__cancel = null;
           if (done) { done(); }
         });
       }
       // ---- Start / destination markers ----
       function dot(color) {
         return {
           path: google.maps.SymbolPath.CIRCLE, scale: 11,
           fillColor: color, fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 3
         };
       }
       function destPin(color) {
         var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="44" height="57" viewBox="0 0 28 36">' +
           '<path d="M14 1C6.8 1 1 6.8 1 14c0 8.6 13 21 13 21s13-12.4 13-21C27 6.8 21.2 1 14 1z" fill="' + color + '" stroke="#ffffff" stroke-width="2"/>' +
           '<circle cx="14" cy="13" r="5.5" fill="#ffffff"/></svg>';
         return {
           url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
           scaledSize: new google.maps.Size(44, 57),
           anchor: new google.maps.Point(22, 56)
         };
       }
       function setMarker(existing, pos, color, asPin) {
         if (existing) { existing.setMap(null); }
         if (!pos) { return null; }
         return new google.maps.Marker({
           position: { lat: pos.lat, lng: pos.lng }, map: map,
           icon: asPin ? destPin(color) : dot(color), zIndex: asPin ? 3100 : 3000
         });
       }
       // Route code badge on the line
       function createRouteBadgeIcon(routeId, color, below) {
         var w = Math.max(76, 26 + String(routeId).length * 15), h = 38;
         var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
           '<rect x="2" y="2" width="' + (w - 4) + '" height="' + (h - 4) + '" rx="' + ((h - 4) / 2) + '" fill="' + color + '" stroke="#ffffff" stroke-width="3.5"/>' +
           '<text x="' + (w / 2) + '" y="24.5" fill="#ffffff" font-family="Arial, sans-serif" font-size="18" font-weight="bold" text-anchor="middle">' + routeId + '</text>' +
           '</svg>';
         return {
           url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
           scaledSize: new google.maps.Size(w, h),
           anchor: new google.maps.Point(w / 2, below ? -8 : h / 2)
         };
       }
       // ---- Dashboard route ----
       function walkIcon(op) {
         return {
           icon: {
             path: google.maps.SymbolPath.CIRCLE,
             scale: 3.5,            // dot radius in px, so 7px across
             fillColor: '#1A73E8',
             fillOpacity: op,
             strokeColor: '#ffffff',
             strokeOpacity: op,
             strokeWeight: 1.5      // thin white ring so dots stay visible on white roads
           },
           offset: '0',
           repeat: '14px'           // spacing between dot centers
         };
       }
       function addRouteObj(o, t) { routeObjs.push({ o: o, t: t }); return o; }
       function hasRoute() { return routeObjs.length > 0; }
       function clearRouteObjs() {
         if (routeAnimCancel) { routeAnimCancel(); routeAnimCancel = null; }
         routeObjs.forEach(function (it) { it.o.setMap(null); });
         routeObjs = [];
       }
       // Finds the true geographic 50% midpoint along a polyline
       function getRouteMidpoint(coords) {
         if (!coords || !coords.length) return null;
         if (coords.length === 1) return { lat: Number(coords[0][0]), lng: Number(coords[0][1]) };
         var dists = [0];
         var total = 0;
         var cosLat = Math.cos(10.3157 * Math.PI / 180);
         for (var i = 1; i < coords.length; i++) {
           var dy = Number(coords[i][0]) - Number(coords[i - 1][0]);
           var dx = (Number(coords[i][1]) - Number(coords[i - 1][1])) * cosLat;
           total += Math.hypot(dx, dy);
           dists.push(total);
         }
         var half = total / 2;
         for (var j = 1; j < dists.length; j++) {
           if (dists[j] >= half) {
             var segLen = dists[j] - dists[j - 1];
             var t = segLen > 0 ? (half - dists[j - 1]) / segLen : 0;
             return {
               lat: Number(coords[j - 1][0]) + t * (Number(coords[j][0]) - Number(coords[j - 1][0])),
               lng: Number(coords[j - 1][1]) + t * (Number(coords[j][1]) - Number(coords[j - 1][1]))
             };
           }
         }
         var last = coords[coords.length - 1];
         return { lat: Number(last[0]), lng: Number(last[1]) };
       }
    
       function slicePath(fullPath, p) {
         if (p <= 0 || !fullPath.length) return [];
         if (p >= 1 || fullPath.length === 1) return fullPath;
         var exactIdx = p * (fullPath.length - 1);
         var idx = Math.floor(exactIdx);
         var frac = exactIdx - idx;
         var sliced = fullPath.slice(0, idx + 1);
         if (idx + 1 < fullPath.length && frac > 0) {
           var a = fullPath[idx], b = fullPath[idx + 1];
           sliced.push({
             lat: a.lat + (b.lat - a.lat) * frac,
             lng: a.lng + (b.lng - a.lng) * frac
           });
         }
         return sliced;
       }
       function handleRoute(route) {
         var legs = [];
         if (route.legs && route.legs.length) {
           legs = route.legs;
         } else if (route.coords && route.coords.length) {
           legs = [{ coords: route.coords, color: '#3B7A57' }];
         }
         legs = legs.filter(function (l) { return l && l.coords && l.coords.length; });
         var walks = (route.walks || []).filter(function (w) { return w && w.from && w.to; });
         var stops = (route.stops || []).filter(Boolean);
         var traffic = Array.isArray(route.traffic) ? route.traffic : [];
         var legsK = legs.map(function (l) {
           var c = l.coords;
           return (l.route_id || '') + ':' + c.length + ':' + String(c[0]) + ':' + String(c[c.length - 1]);
         }).join('|');
         var walkK = walks.map(function (w) { return [w.from.lat, w.from.lng, w.to.lat, w.to.lng].join(','); }).join('|');
         var stopsK = stops.map(function (s) { return s.lat + ',' + s.lng; }).join('|');
         var routeKey = legsK + '#' + walkK + '#' + stopsK;
         var isNew = routeKey !== lastRouteKey;
         lastRouteKey = routeKey;
         // Remove old route immediately so overlapping semi-transparent strokes don't flash
         clearRouteObjs();
         var bounds = new google.maps.LatLngBounds();
         var any = false;
         var animatedLines = [];
         var animatedBadges = [];
         legs.forEach(function (leg, index) {
           var fullPath = leg.coords.map(function (c) { return { lat: Number(c[0]), lng: Number(c[1]) }; });
           var legColor = leg.color || LEG_COLORS[index % LEG_COLORS.length] || '#3B7A57';
           var initPath = isNew ? [] : fullPath;
           // White outline first, then the colored route line on top
           var outline = addRouteObj(new google.maps.Polyline({
             path: initPath, strokeColor: '#ffffff', strokeOpacity: 1, strokeWeight: 14, zIndex: 1, clickable: false, map: map
           }), 'line');
           var main = addRouteObj(new google.maps.Polyline({
             path: initPath, strokeColor: legColor, strokeOpacity: 1, strokeWeight: 8, zIndex: 2, clickable: false, map: map
           }), 'line');
           if (isNew) {
             animatedLines.push({ outline: outline, main: main, fullPath: fullPath });
           }
           // Route code badge at the true geographic midpoint of the leg
           if (leg.route_id) {
             var mid = getRouteMidpoint(leg.coords);
             if (mid) {
               var badge = addRouteObj(new google.maps.Marker({
                 position: mid,
                 map: map,
                 icon: createRouteBadgeIcon(leg.route_id, legColor),
                 zIndex: 2000 + index,
                 opacity: isNew ? 0 : 1
               }), 'marker');
               if (isNew) {
                 animatedBadges.push(badge);
               }
             }
           }
           fullPath.forEach(function (p) { bounds.extend(p); any = true; });
         });
         // Live traffic: colored pieces drawn on top of the base line
         var trafficLines = [];
         traffic.forEach(function (seg) {
           if (!seg.coords || seg.coords.length < 2) { return; }
           var tLine = addRouteObj(new google.maps.Polyline({
             path: seg.coords.map(function (c) { return { lat: Number(c[0]), lng: Number(c[1]) }; }),
             strokeColor: seg.color,
             strokeOpacity: isNew ? 0 : 1,
             strokeWeight: 8,   // same as the route line; make smaller (e.g. 6) for a thinner stripe
             zIndex: 3,
             clickable: false,
             map: map
           }), 'line');
           if (isNew) { trafficLines.push(tLine); }
         });
         // Walking paths: blue dotted line
         var walkShape = '';
         var walkLines = [];
         walks.forEach(function (w) {
           var a = { lat: Number(w.from.lat), lng: Number(w.from.lng) };
           var b = { lat: Number(w.to.lat), lng: Number(w.to.lng) };
           var wp = (w.coords && w.coords.length > 1)
             ? w.coords.map(function (c) { return { lat: Number(c[0]), lng: Number(c[1]) }; })
             : [a, b];
           walkShape += wp.length + ',';
           var wLine = addRouteObj(new google.maps.Polyline({
             path: wp,
             strokeColor: '#1A73E8',
             strokeOpacity: 0,          // hide the solid base line, only the dots show
             strokeWeight: 1,
             zIndex: 4,
             clickable: false,
             map: map,
             icons: [walkIcon(isNew ? 0 : 1)]
           }), 'walk');
           if (isNew) { walkLines.push(wLine); }
           wp.forEach(function (p) { bounds.extend(p); any = true; });
         });
         var stopMarkers = [];
         stops.forEach(function (s) {
           var sm = addRouteObj(new google.maps.Marker({
             position: { lat: Number(s.lat), lng: Number(s.lng) }, map: map, opacity: isNew ? 0 : 1,
             icon: { path: google.maps.SymbolPath.CIRCLE, scale: 7, fillColor: '#ffffff',
                     fillOpacity: 1, strokeColor: '#202124', strokeWeight: 3 }
           }), 'marker');
           if (isNew) { stopMarkers.push(sm); }
         });
         // Don't pull the camera away while it is following the rider
         var fitKey = routeKey + '#' + walkShape;
         if (any && !follow && fitKey !== lastFitKey) {
           lastFitKey = fitKey;
           map.fitBounds(bounds, 60);
         }
         if (!any) { lastFitKey = ''; }
         // Smooth path-trace reveal when a new route appears
         if (isNew && (animatedLines.length || walkLines.length)) {
           routeAnimCancel = tween(480, easeInOutCubic, function (e) {
             animatedLines.forEach(function (item) {
               var sub = slicePath(item.fullPath, e);
               item.outline.setPath(sub);
               item.main.setPath(sub);
             });
             var badgeOp = Math.max(0, Math.min(1, (e - 0.45) / 0.35));
             animatedBadges.forEach(function (b) { b.setOpacity(badgeOp); });
             var detailOp = Math.max(0, Math.min(1, (e - 0.3) / 0.5));
             walkLines.forEach(function (wl) { wl.set('icons', [walkIcon(detailOp)]); });
             stopMarkers.forEach(function (sm) { sm.setOpacity(detailOp); });
             trafficLines.forEach(function (tl) { tl.setOptions({ strokeOpacity: detailOp }); });
           }, function () {
             routeAnimCancel = null;
             animatedLines.forEach(function (item) {
               item.outline.setPath(item.fullPath);
               item.main.setPath(item.fullPath);
             });
             animatedBadges.forEach(function (b) { b.setOpacity(1); });
             walkLines.forEach(function (wl) { wl.set('icons', [walkIcon(1)]); });
             stopMarkers.forEach(function (sm) { sm.setOpacity(1); });
             trafficLines.forEach(function (tl) { tl.setOptions({ strokeOpacity: 1 }); });
           });
         }
       }
       // ---- Live tracking: blue dot, camera follow, greyed-out travelled route ----
       function userIcon(heading, moving) {
         if (moving && heading != null && heading >= 0) {
           return { path: google.maps.SymbolPath.FORWARD_CLOSED_ARROW, scale: 9, rotation: heading,
             fillColor: '#1A73E8', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 3 };
         }
         return { path: google.maps.SymbolPath.CIRCLE, scale: 16,
           fillColor: '#1A73E8', fillOpacity: 1, strokeColor: '#ffffff', strokeWeight: 5 };
       }
       // Centre on a point, shifted up so it stays visible above the bottom sheet
       function centerOn(pos) {
         var proj = map.getProjection();
         if (!proj || !followInset) { map.panTo(pos); return; }
         var scale = Math.pow(2, map.getZoom());
         var pt = proj.fromLatLngToPoint(new google.maps.LatLng(pos.lat, pos.lng));
         map.panTo(proj.fromPointToLatLng(new google.maps.Point(pt.x, pt.y + (followInset / 2) / scale)));
       }
       // Blue dot (or arrow when moving) plus an accuracy circle
       function drawUser(u) {
         if (!u) {
           if (userMarker) { userMarker.setMap(null); userMarker = null; }
           if (userCircle) { userCircle.setMap(null); userCircle = null; }
           firstFixDone = false;
           return;
         }
         var pos = { lat: u.lat, lng: u.lng };
         var icon = userIcon(u.heading, u.speed > 1.5);
         // Halo = GPS accuracy, but never smaller than 30 m so it stays visible when GPS is precise
         var radius = Math.max(30, Math.min(u.accuracy || 15, 150));
         if (!userMarker) {
           userCircle = new google.maps.Circle({
             map: map, center: pos, radius: radius, clickable: false, zIndex: 4,
             strokeColor: '#1A73E8', strokeOpacity: 0.35, strokeWeight: 1,
             fillColor: '#1A73E8', fillOpacity: 0.18
           });
           userMarker = new google.maps.Marker({ position: pos, map: map, icon: icon, zIndex: 5000, clickable: false });
         } else {
           userMarker.setPosition(pos);
           userMarker.setIcon(icon);
           userCircle.setCenter(pos);
           userCircle.setRadius(radius);
         }
         // First time the rider appears while following: zoom in close, then centre on them
         if (follow && !firstFixDone) {
           firstFixDone = true;
           map.setZoom(Math.max(map.getZoom(), 17));
         }
         if (follow) { centerOn(pos); }
       }
       function setFollow(on, zoom) {
         follow = on;
         if (on) {
           if (zoom) { map.setZoom(zoom); }
           if (userMarker) {
             centerOn({ lat: userMarker.getPosition().lat(), lng: userMarker.getPosition().lng() });
           }
         }
       }
       // Grey out the part of the route the rider has already travelled
       function drawPassed(lines) {
         passedPolylines.forEach(function (p) { p.setMap(null); });
         passedPolylines = [];
         (lines || []).forEach(function (line) {
           if (!line || line.length < 2) { return; }
           passedPolylines.push(new google.maps.Polyline({
             path: line.map(function (c) { return { lat: c[0], lng: c[1] }; }),
             strokeColor: '#9aa0a6',
             strokeOpacity: 1,
             strokeWeight: 8,
             zIndex: 6,
             clickable: false,
             map: map
           }));
         });
       }
       // ---- Terminal pins ----
       function terminalIcon(active) {
         var fill = active ? '#A31621' : '#202124';
         var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="34" height="42" viewBox="0 0 34 42">' +
           '<path d="M17 1C8.7 1 2 7.6 2 15.8 2 26.5 17 41 17 41s15-14.5 15-25.2C32 7.6 25.3 1 17 1z" fill="' + fill + '" stroke="#ffffff" stroke-width="2"/>' +
           '<rect x="9" y="8" width="16" height="12" rx="3" fill="#ffffff"/>' +
           '<rect x="11" y="10" width="12" height="5" rx="1" fill="' + fill + '"/>' +
           '<circle cx="13" cy="22" r="1.8" fill="#ffffff"/><circle cx="21" cy="22" r="1.8" fill="#ffffff"/>' +
           '</svg>';
         return {
           url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
           scaledSize: new google.maps.Size(34, 42),
           anchor: new google.maps.Point(17, 41)
         };
       }
       function terminalInfo(t) {
         var box = document.createElement('div');
         box.style.cssText = 'font-family: Arial, sans-serif; max-width: 240px; padding: 2px;';
         function line(text, css) {
           var d = document.createElement('div');
           d.style.cssText = css;
           d.textContent = text;
           box.appendChild(d);
         }
         line(t.name, 'font-weight:800;font-size:14px;color:#202124;');
         if (t.area) { line(t.area, 'font-size:12px;color:#7a6652;margin-top:2px;'); }
         if (t.termini && t.termini.length) {
           line('Starts / ends here: ' + t.termini.join(', '), 'font-size:12px;color:#A31621;font-weight:700;margin-top:8px;');
         }
         var passing = (t.codes || []).filter(function (c) { return (t.termini || []).indexOf(c) === -1; });
         if (passing.length) {
           var more = passing.length > 10 ? ' +' + (passing.length - 10) + ' more' : '';
           line('Also passes: ' + passing.slice(0, 10).join(', ') + more, 'font-size:12px;color:#202124;margin-top:4px;');
         }
         var btn = document.createElement('button');
         btn.textContent = 'Set as destination';
         btn.style.cssText = 'margin-top:10px;width:100%;padding:8px 10px;border:0;border-radius:8px;background:#A31621;color:#fff;font-weight:800;font-size:12px;cursor:pointer;';
         btn.onclick = function () {
           postToApp(JSON.stringify({ type: 'terminal', id: t.id }));
         };
         box.appendChild(btn);
         return box;
       }
       function openTerminal(marker, t) {
         if (!infoWindow) { infoWindow = new google.maps.InfoWindow(); }
         infoWindow.setContent(terminalInfo(t));
         infoWindow.open({ map: map, anchor: marker });
       }
       // ---- Place pins (restaurants, hotels, ...) from the sidebar's place list ----
       // Pins appear instantly, pop when selected, and grow when hovered in the sidebar.
       function poiState(d) { return d.selected ? 'selected' : (d.hovered ? 'hover' : 'normal'); }
       function poiTarget(d) { return d.selected ? 1.35 : (d.hovered ? 1.3 : 1); }
       function poiIcon(state, scale) {
         var fill = state === 'selected' ? '#5C0A12' : (state === 'hover' ? '#D42A39' : '#A31621');
         var w = Math.max(2, Math.round(30 * scale));
         var h = Math.max(2, Math.round(38 * scale));
         var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 36 46">' +
           '<path d="M18 1C9 1 2 8 2 16.8 2 28.5 18 45 18 45s16-16.5 16-28.2C34 8 27 1 18 1z" fill="' + fill + '" stroke="#ffffff" stroke-width="2.5"/>' +
           '<circle cx="18" cy="17" r="6.5" fill="#ffffff"/></svg>';
         return {
           url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
           scaledSize: new google.maps.Size(w, h),
           anchor: new google.maps.Point(w / 2, h - 1)
         };
       }
       // Smoothly resize a pin. overshoot = springy "pop" used when a pin is selected.
       function tweenPoi(rec, target, overshoot) {
         if (rec.raf) { cancelAnimationFrame(rec.raf); }
         var from = rec.scale;
         var start = null;
         var dur = overshoot ? 420 : 170;
         function step(ts) {
           if (start === null) { start = ts; }
           var t = Math.min(1, (ts - start) / dur);
           var e;
           if (overshoot) { var c1 = 2.4; var c3 = c1 + 1; e = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
           else { e = 1 - Math.pow(1 - t, 3); }
           rec.scale = from + (target - from) * e;
           rec.marker.setIcon(poiIcon(poiState(rec.data), rec.scale));
           if (t < 1) { rec.raf = requestAnimationFrame(step); }
           else { rec.raf = 0; rec.scale = target; rec.marker.setIcon(poiIcon(poiState(rec.data), target)); }
         }
         rec.raf = requestAnimationFrame(step);
       }
       function showPoi(rec, on) {
         if (on && !rec.shown) { rec.marker.setMap(map); rec.shown = true; }
         else if (!on && rec.shown) { rec.marker.setMap(null); rec.shown = false; }
       }
       // Every pin is always shown (no grouping)
       function renderPoiClusters() {
         Object.keys(poiById).forEach(function (id) {
           var rec = poiById[id];
           if (rec.ready) { showPoi(rec, true); }
         });
       }
       function drawPois(items) {
         items = (items || []).filter(function (p) { return typeof p.lat === 'number' && typeof p.lng === 'number'; });
         var key = items.map(function (p) { return p.id; }).join('|');
         var changed = key !== poiKey;
         poiKey = key;
         var seen = {};
         var pb = new google.maps.LatLngBounds();
         var sel = null;
         items.forEach(function (p) {
           seen[p.id] = true;
           pb.extend({ lat: p.lat, lng: p.lng });
           if (p.selected) { sel = p; }
           var rec = poiById[p.id];
           if (!rec) {
             var marker = new google.maps.Marker({
               position: { lat: p.lat, lng: p.lng }, map: null,
               icon: poiIcon(poiState(p), 0.05), zIndex: 1200, title: p.name || ''
             });
             // New pins start tiny and all pop up together (springy), no dropping or staggering
             rec = { marker: marker, data: p, scale: 0.05, raf: 0, shown: false, ready: true };
             tweenPoi(rec, poiTarget(p), true);
             marker.addListener('click', function () {
               postToApp(JSON.stringify({ type: 'poi', id: p.id }));
             });
             poiById[p.id] = rec;
           } else {
             var prev = rec.data;
             rec.data = p;
             rec.marker.setPosition({ lat: p.lat, lng: p.lng });
             if (poiState(prev) !== poiState(p)) {
               if (p.selected && !prev.selected) { rec.scale = 0.8; tweenPoi(rec, poiTarget(p), true); }
               else { tweenPoi(rec, poiTarget(p), false); }
             }
           }
           rec.marker.setZIndex(p.selected ? 2600 : (p.hovered ? 2200 : 1200));
         });
         Object.keys(poiById).forEach(function (id) {
           if (!seen[id]) {
             var r = poiById[id];
             if (r.raf) { cancelAnimationFrame(r.raf); }
             r.marker.setMap(null);
             delete poiById[id];
           }
         });
         renderPoiClusters();
         // Only pan when the selection actually changes (hovering other cards re-sends the list)
         if (sel) { if (String(sel.id) !== poiSelId) { map.panTo({ lat: sel.lat, lng: sel.lng }); } }
         else if (changed && items.length) { map.fitBounds(pb, 80); }
         poiSelId = sel ? String(sel.id) : '';
       }
       // ---- Pin radius ("explore") ----
       function pinIcon() {
         var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="46" viewBox="0 0 36 46">' +
           '<path d="M18 1C9 1 2 8 2 16.8 2 28.5 18 45 18 45s16-16.5 16-28.2C34 8 27 1 18 1z" fill="#A31621" stroke="#ffffff" stroke-width="2.5"/>' +
           '<circle cx="18" cy="17" r="6.5" fill="#ffffff"/></svg>';
         return {
           url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
           scaledSize: new google.maps.Size(36, 46),
           anchor: new google.maps.Point(18, 45)
         };
       }
       // Bounds of a circle without needing an actual (animating) Circle object
       function circleBounds(c, r) {
         var dLat = r / 110540;
         var dLng = r / (111320 * Math.cos(c.lat * Math.PI / 180));
         var b = new google.maps.LatLngBounds();
         b.extend({ lat: c.lat - dLat, lng: c.lng - dLng });
         b.extend({ lat: c.lat + dLat, lng: c.lng + dLng });
         return b;
       }
       // The point of a route (any of its lines) that is closest to the pin
       function nearestOnLines(lines, c) {
         var kx = 111320 * Math.cos(c.lat * Math.PI / 180);
         var ky = 110540;
         var best = null;
         lines.forEach(function (line) {
           for (var i = 0; i < line.length - 1; i++) {
             var ax = (line[i][1] - c.lng) * kx, ay = (line[i][0] - c.lat) * ky;
             var bx = (line[i + 1][1] - c.lng) * kx, by = (line[i + 1][0] - c.lat) * ky;
             var dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
             var t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
             var px = ax + t * dx, py = ay + t * dy, d = Math.hypot(px, py);
             if (!best || d < best.d) { best = { d: d, lat: c.lat + py / ky, lng: c.lng + px / kx }; }
           }
         });
         return best;
       }
       // "5 routes" pill that stands in for several badges that would overlap
       function clusterIcon(count, below) {
         var label = count + ' routes';
         var w = 34 + label.length * 9, h = 38;
         var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' +
           '<rect x="2" y="2" width="' + (w - 4) + '" height="' + (h - 4) + '" rx="' + ((h - 4) / 2) + '" fill="#202124" stroke="#ffffff" stroke-width="3.5"/>' +
           '<text x="' + (w / 2) + '" y="24.5" fill="#ffffff" font-family="Arial, sans-serif" font-size="17" font-weight="bold" text-anchor="middle">' + label + '</text>' +
           '</svg>';
         return {
           url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
           scaledSize: new google.maps.Size(w, h),
           anchor: new google.maps.Point(w / 2, below ? -8 : h / 2)
         };
       }
       // Badges that are already on the map stay put; new ones fade in and old ones fade out
       function reconcileBadges(desired) {
         var next = {};
         desired.forEach(function (it) {
           if (exploreBadgeMap[it.key]) {
             next[it.key] = exploreBadgeMap[it.key];
             delete exploreBadgeMap[it.key];
           } else {
             var m = it.make();
             m.setOpacity(0);
             fadeMarker(m, 1, 260);
             next[it.key] = m;
           }
         });
         Object.keys(exploreBadgeMap).forEach(function (k) {
           var m = exploreBadgeMap[k];
           fadeMarker(m, 0, 160, function () { m.setMap(null); });
         });
         exploreBadgeMap = next;
       }
       // Code badges for the explored routes. Zoomed in, each route gets its own badge. Zoomed out, badges that
       // would overlap are grouped into one "N routes" pill (tap it to zoom in). With a focused route, only that
       // route keeps its badge, so the map stays clean.
       function refreshExploreBadges() {
         if (!map) { return; }
         var desired = [];
         if (exploreData && exploreData.center && exploreAnchors.length) {
           var proj = map.getProjection();
           if (!proj) { google.maps.event.addListenerOnce(map, 'idle', refreshExploreBadges); return; }
           var scale = Math.pow(2, map.getZoom());
           var px = function (pos) {
             var wp = proj.fromLatLngToPoint(new google.maps.LatLng(pos.lat, pos.lng));
             return { x: wp.x * scale, y: wp.y * scale };
           };
           var pin = px(exploreData.center);
           var hl = exploreData.highlight || null;
           // a badge right at the pin is drawn just below it, so it doesn't hide under the pin icon
           var belowPin = function (p) { return Math.hypot(p.x - pin.x, p.y - pin.y) < 48; };
           var posKey = function (pos) { return pos.lat.toFixed(5) + ',' + pos.lng.toFixed(5); };
           var addSingle = function (it, p) {
             var below = belowPin(p);
             desired.push({
               key: 'S|' + it.id + '|' + posKey(it.pos) + '|' + (below ? 1 : 0) + '|' + (it.id === hl ? 1 : 0),
               make: function () {
                 return new google.maps.Marker({
                   position: it.pos, map: map, clickable: false,
                   icon: createRouteBadgeIcon(it.id, it.color, below), zIndex: it.id === hl ? 3600 : 2600
                 });
               }
             });
           };
           var addGroup = function (c) {
             var lat = 0, lng = 0;
             c.items.forEach(function (it) { lat += it.pos.lat; lng += it.pos.lng; });
             var pos = { lat: lat / c.items.length, lng: lng / c.items.length };
             var below = belowPin({ x: c.x, y: c.y });
             var ids = c.items.map(function (it) { return it.id; });
             desired.push({
               key: 'G|' + ids.join(',') + '|' + posKey(pos) + '|' + (below ? 1 : 0),
               make: function () {
                 var m = new google.maps.Marker({
                   position: pos, map: map, clickable: true, zIndex: 3500,
                   icon: clusterIcon(c.items.length, below),
                   title: ids.join(', ')
                 });
                 m.addListener('click', function () {
                   map.setZoom(Math.min(20, map.getZoom() + 2));
                   map.panTo(pos);
                 });
                 return m;
               }
             });
           };
           if (hl) {
             exploreAnchors.forEach(function (it) { if (it.id === hl) { addSingle(it, px(it.pos)); } });
           } else {
             var clusters = [];
             exploreAnchors.forEach(function (it) {
               var p = px(it.pos);
               var hit = null;
               for (var i = 0; i < clusters.length; i++) {
                 if (Math.abs(clusters[i].x - p.x) < 72 && Math.abs(clusters[i].y - p.y) < 34) { hit = clusters[i]; break; }
               }
               if (hit) {
                 hit.items.push(it);
                 hit.x = (hit.x * (hit.items.length - 1) + p.x) / hit.items.length;
                 hit.y = (hit.y * (hit.items.length - 1) + p.y) / hit.items.length;
               } else {
                 clusters.push({ x: p.x, y: p.y, items: [it] });
               }
             });
             clusters.forEach(function (c) {
               if (c.items.length === 1) { addSingle(c.items[0], { x: c.x, y: c.y }); } else { addGroup(c); }
             });
           }
         }
         reconcileBadges(desired);
       }
       function scheduleBadges() {
         clearTimeout(badgeTimer);
         badgeTimer = setTimeout(refreshExploreBadges, 60);
       }
       // Route line styles: normal, dimmed (another route is focused), and lit (this one is focused)
       function exploreStyle(kind) {
         if (kind === 'lit') { return { w: 12, o: 1, ow: 1 }; }
         if (kind === 'dim') { return { w: 3, o: 0.25, ow: 0 }; }
         return { w: 7, o: 0.9, ow: 0 };
       }
       function applyRec(rec) {
         var c = rec.cur;
         rec.lines.forEach(function (l) {
           l.main.setOptions({ strokeWeight: c.w, strokeOpacity: c.o });
           l.outline.setOptions({ strokeOpacity: c.ow });
         });
       }
       function removeRec(rec) {
         rec.lines.forEach(function (l) { l.outline.setMap(null); l.main.setMap(null); });
       }
       // One shared animation moves every route from its current look to its new look
       function runExploreStyleTween() {
         if (exploreStyleCancel) { exploreStyleCancel(); exploreStyleCancel = null; }
         var recs = Object.keys(exploreRecs).map(function (id) { return exploreRecs[id]; });
         if (!recs.length) { return; }
         var base = 450;
         var maxDelay = 0;
         recs.forEach(function (rec) { if (rec.delay > maxDelay) { maxDelay = rec.delay; } });
         var dur = base + maxDelay;
         exploreStyleCancel = tween(dur, linear, function (e, t) {
           var el = t * dur;
           recs.forEach(function (rec) {
             var lt = Math.max(0, Math.min(1, (el - rec.delay) / base));
             var k = easeOutCubic(lt);
             rec.cur.w = lerp(rec.from.w, rec.to.w, k);
             rec.cur.o = lerp(rec.from.o, rec.to.o, k);
             rec.cur.ow = lerp(rec.from.ow, rec.to.ow, k);
             applyRec(rec);
           });
         }, function () {
           exploreStyleCancel = null;
           recs.forEach(function (rec) {
             if (rec.dying) { removeRec(rec); delete exploreRecs[rec.id]; }
           });
         });
       }
       // Grows or shrinks the radius circle smoothly. A new pin grows from nothing.
       function animateCircle(toR, ms, isNew) {
         if (exploreCircleCancel) { exploreCircleCancel(); exploreCircleCancel = null; }
         var circle = exploreCircle;
         var fromR = isNew ? 0 : exploreCircleR;
         exploreCircleCancel = tween(ms, easeOutCubic, function (e) {
           exploreCircleR = lerp(fromR, toR, e);
           circle.setRadius(Math.max(0.1, exploreCircleR));
           if (isNew) {
             var f = Math.min(1, e * 2.5);
             circle.setOptions({ strokeOpacity: 0.9 * f, fillOpacity: 0.06 * f });
           }
         }, function () { exploreCircleCancel = null; });
       }
       // Pin removed: the circle shrinks away, routes and badges fade out
       function closeExplore() {
         if (exploreClosing) { return; }
         var hasAny = exploreCircle || exploreMarker || Object.keys(exploreRecs).length || Object.keys(exploreBadgeMap).length;
         exploreData = null;
         exploreAnchors = [];
         exploreKey = '';
         exploreHL = '';
         exploreCenterKey = '';
         exploreCircleTarget = 0;
         if (!hasAny) { return; }
         exploreClosing = true;
         var sess = ++exploreSession;
         Object.keys(exploreRecs).forEach(function (id) {
           var rec = exploreRecs[id];
           rec.dying = true;
           rec.delay = 0;
           rec.from = { w: rec.cur.w, o: rec.cur.o, ow: rec.cur.ow };
           rec.to = { w: rec.cur.w, o: 0, ow: 0 };
         });
         runExploreStyleTween();
         refreshExploreBadges();
         if (exploreCircle) {
           if (exploreCircleCancel) { exploreCircleCancel(); exploreCircleCancel = null; }
           var circle = exploreCircle;
           var fromR = exploreCircleR;
           exploreCircleCancel = tween(320, easeInOutCubic, function (e) {
             exploreCircleR = lerp(fromR, 0, e);
             circle.setRadius(Math.max(0.1, exploreCircleR));
             circle.setOptions({ strokeOpacity: 0.9 * (1 - e), fillOpacity: 0.06 * (1 - e) });
           }, function () { exploreCircleCancel = null; });
         }
         if (exploreMarker) { fadeMarker(exploreMarker, 0, 220); }
         setTimeout(function () {
           if (sess !== exploreSession) { return; }
           exploreClosing = false;
           if (exploreCircle) { exploreCircle.setMap(null); exploreCircle = null; }
           if (exploreMarker) { exploreMarker.setMap(null); exploreMarker = null; }
           exploreCircleR = 0;
         }, 480);
       }
       // Draws the radius circle, every route that passes inside it IN FULL, and the pin.
       // A focused route is bold with a white outline; the others are thin and faded.
       // Everything that is already on the map is kept and animated to its new look instead of being redrawn.
       function drawExplore(d) {
         if (!d || !d.center) { closeExplore(); return; }
         if (exploreClosing) { exploreClosing = false; exploreSession++; }
         exploreData = d;
         var center = { lat: d.center.lat, lng: d.center.lng };
         var hl = d.highlight || null;
         // Radius circle: grows from the pin for a new pin, animates between sizes when the slider changes
         var ckey = center.lat + ',' + center.lng;
         var newCenter = ckey !== exploreCenterKey;
         exploreCenterKey = ckey;
         if (!exploreCircle) {
           exploreCircle = new google.maps.Circle({
             map: map, center: center, radius: 0.1, clickable: false,
             strokeColor: '#A31621', strokeOpacity: 0, strokeWeight: 2,
             fillColor: '#A31621', fillOpacity: 0
           });
           exploreCircleR = 0;
           newCenter = true;
         } else if (newCenter) {
           exploreCircle.setCenter(center);
         }
         if (newCenter) {
           exploreCircle.setOptions({ strokeOpacity: 0, fillOpacity: 0 });
           exploreCircleR = 0;
           animateCircle(d.radius, 750, true);
         } else if (d.radius !== exploreCircleTarget) {
           exploreCircle.setOptions({ strokeOpacity: 0.9, fillOpacity: 0.06 });
           animateCircle(d.radius, 450, false);
         }
         exploreCircleTarget = d.radius;
         // Routes: new ones fade in (slightly staggered), others move to their normal / dim / lit look,
         // and the ones that left the circle fade out
         var routes = d.routes || [];
         var total = routes.length;
         var seen = {};
         var newCount = 0;
         routes.forEach(function (r, i) {
           var lit = hl === r.route_id;
           var dim = hl && !lit;
           var target = exploreStyle(lit ? 'lit' : dim ? 'dim' : 'normal');
           var lines = r.lines || [];
           var sig = r.color + '|' + lines.length + '|' + (lines[0] && lines[0][0] ? String(lines[0][0]) : '');
           var rec = exploreRecs[r.route_id];
           if (rec && rec.sig !== sig) { removeRec(rec); delete exploreRecs[r.route_id]; rec = null; }
           if (!rec) {
             rec = {
               id: r.route_id, sig: sig, lines: [], dying: false,
               cur: { w: target.w, o: 0, ow: 0 }, from: null, to: null,
               delay: Math.min(newCount * 35, 280)
             };
             newCount++;
             lines.forEach(function (line) {
               var path = line.map(function (c) { return { lat: c[0], lng: c[1] }; });
               var outline = new google.maps.Polyline({
                 path: path, map: map, clickable: false,
                 strokeColor: '#ffffff', strokeOpacity: 0, strokeWeight: 20, zIndex: 49
               });
               var main = new google.maps.Polyline({
                 path: path, map: map, clickable: false,
                 strokeColor: r.color, strokeOpacity: 0, strokeWeight: target.w, zIndex: 10
               });
               rec.lines.push({ outline: outline, main: main });
             });
             exploreRecs[r.route_id] = rec;
           } else {
             rec.delay = 0;
           }
           rec.dying = false;
           var z = lit ? 50 : dim ? 5 : 10 + (total - i);
           rec.lines.forEach(function (l) { l.main.setOptions({ zIndex: z }); });
           rec.from = { w: rec.cur.w, o: rec.cur.o, ow: rec.cur.ow };
           rec.to = target;
           seen[r.route_id] = true;
         });
         Object.keys(exploreRecs).forEach(function (id) {
           if (seen[id]) { return; }
           var rec = exploreRecs[id];
           rec.dying = true;
           rec.delay = 0;
           rec.from = { w: rec.cur.w, o: rec.cur.o, ow: rec.cur.ow };
           rec.to = { w: rec.cur.w, o: 0, ow: 0 };
         });
         runExploreStyleTween();
         // Where each route's code badge belongs: the point of the route closest to the pin
         exploreAnchors = [];
         routes.forEach(function (r) {
           var near = nearestOnLines(r.lines || [], center);
           if (near) { exploreAnchors.push({ id: r.route_id, color: r.color, pos: { lat: near.lat, lng: near.lng } }); }
         });
         // The pin itself drops onto the map when it is first placed or moved
         if (!exploreMarker) {
           exploreMarker = new google.maps.Marker({
             position: center, map: map, clickable: false, zIndex: 4000, icon: pinIcon(),
             animation: google.maps.Animation.DROP
           });
         } else {
           if (exploreMarker.__cancel) { exploreMarker.__cancel(); exploreMarker.__cancel = null; }
           exploreMarker.setOpacity(1);
           if (newCenter) {
             exploreMarker.setPosition(center);
             exploreMarker.setAnimation(google.maps.Animation.DROP);
           }
         }
         // Camera: zoom to the circle when the pin or radius changes. When a route gets focused, show all of it.
         var key = center.lat + ',' + center.lng + ',' + d.radius;
         var hlKey = hl || '';
         if (key !== exploreKey) {
           exploreKey = key;
           exploreHL = hlKey;
           map.fitBounds(circleBounds(center, d.radius), 40);
         } else if (hlKey !== exploreHL) {
           exploreHL = hlKey;
           if (hl) {
             var rb = new google.maps.LatLngBounds();
             rb.extend(center);
             routes.forEach(function (r) {
               if (r.route_id !== hl) { return; }
               (r.lines || []).forEach(function (line) { line.forEach(function (c) { rb.extend({ lat: c[0], lng: c[1] }); }); });
             });
             map.fitBounds(rb, { top: 90, right: 40, bottom: 40 + followInset, left: 40 });
           }
         }
         refreshExploreBadges();
       }
       // The app sends messages to this frame; this decides what to draw for each kind
       function handle(data) {
         if (data.type === 'route' && data.route) {
           handleRoute(data.route);
         } else if (data.type === 'inset') {
           followInset = data.value || 0;
           if (follow && userMarker) {
             centerOn({ lat: userMarker.getPosition().lat(), lng: userMarker.getPosition().lng() });
           }
         } else if (data.type === 'user') {
           drawUser(data.user);
         } else if (data.type === 'follow') {
           setFollow(!!data.on, data.zoom);
         } else if (data.type === 'passed') {
           drawPassed(data.lines);
         } else if (data.type === 'markers') {
           startMarker = setMarker(startMarker, data.start, '#2F855A', false);
           destMarker = setMarker(destMarker, data.dest, '#A31621', true);
           if (data.start && data.dest && !hasRoute()) {
             var b = new google.maps.LatLngBounds();
             b.extend(data.start); b.extend(data.dest);
             map.fitBounds(b, 80);
           } else if (data.start && !data.dest) {
             map.panTo(data.start);
           } else if (data.dest && !data.start) {
             map.panTo(data.dest);
           }
         } else if (data.type === 'terminals') {
           terminalMarkers.forEach(function (m) { m.setMap(null); });
           terminalMarkers = [];
           if (infoWindow) { infoWindow.close(); }
           var items = data.items || [];
           var tb = new google.maps.LatLngBounds();
           var focusMarker = null;
           var focusItem = null;
           items.forEach(function (t) {
             var isFocus = data.focus === t.id;
             var m = new google.maps.Marker({
               position: { lat: t.lat, lng: t.lng }, map: map,
               icon: terminalIcon(isFocus), zIndex: isFocus ? 3000 : 1500, title: t.name
             });
             m.addListener('click', function () { openTerminal(m, t); });
             terminalMarkers.push(m);
             tb.extend({ lat: t.lat, lng: t.lng });
             if (isFocus) { focusMarker = m; focusItem = t; }
           });
           if (focusMarker) {
             map.panTo(focusMarker.getPosition());
             map.setZoom(16);
             openTerminal(focusMarker, focusItem);
           } else if (items.length) {
             map.fitBounds(tb, 80);
           }
         } else if (data.type === 'pois') {
           drawPois(data.items);
         } else if (data.type === 'explore') {
           drawExplore(data.data);
         } else if (data.type === 'traffic') {
           currentTrafficState = !!data.on;
           updateMapStyles(currentTrafficState);
           // Google's live traffic overlay: it colours roads green, orange or red
           if (data.on) {
             if (!trafficLayer) { trafficLayer = new google.maps.TrafficLayer(); }
             trafficLayer.setMap(map);
           } else if (trafficLayer) {
             trafficLayer.setMap(null);
           }
         } else if (data.type === 'fly') {
           map.panTo({ lat: data.lat, lng: data.lng });
           map.setZoom(15);
         }
       }
       function initMap() {
         map = new google.maps.Map(document.getElementById('map'), {
           center: { lat: 10.3157, lng: 123.8854 },
           zoom: 13,
           clickableIcons: false,
           mapTypeControl: false,
           styles: CUSTOM_MAP_STYLES
         });
         map.addListener('click', function (ev) {
           postToApp(JSON.stringify({ type: 'pick', lat: ev.latLng.lat(), lng: ev.latLng.lng() }));
         });
         map.addListener('idle', function () {
           var c = map.getCenter();
           postToApp(JSON.stringify({ type: 'move', lat: c.lat(), lng: c.lng() }));
         });
         // Zoomed out: group overlapping route badges. Zoomed in: show them one by one.
         map.addListener('zoom_changed', scheduleBadges);
         // If the user drags the map, stop following and tell the app (it shows a recenter button)
         map.addListener('dragstart', function () {
           if (follow) {
             follow = false;
             postToApp(JSON.stringify({ type: 'followOff' }));
           }
         });
         // Anything the app sent before the map was ready gets drawn now
         pending.forEach(handle);
         pending = [];
       }
       window.addEventListener('message', function (e) {
         try {
           var data = JSON.parse(e.data);
           if (!map) { pending.push(data); return; }
           handle(data);
         } catch (err) {
           postToApp(JSON.stringify({ type: 'error', msg: String(err) }));
         }
       });
     </script>
     <script async src="https://maps.googleapis.com/maps/api/js?key=${apiKey}&loading=async&callback=initMap"></script>
   </body>
   </html>
 `;
}
