import * as Location from 'expo-location';

const toSample = (pos) => ({
  lat: pos.coords.latitude,
  lng: pos.coords.longitude,
  accuracy: pos.coords.accuracy,
  speed: pos.coords.speed,     
  heading: pos.coords.heading,
  t: pos.timestamp,
});


export async function startLocation(onSample, onError, onFix) {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      onError?.('Location permission was denied. Allow it in your phone settings to track your trip.');
      return { stop() {} };
    }

    
    if (onFix) {
      Location.getLastKnownPositionAsync({ maxAge: 60000 }).then((p) => { if (p) onFix(toSample(p)); }).catch(() => {});
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }).then((p) => onFix(toSample(p))).catch(() => {});
    }

    const sub = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.BestForNavigation,
        timeInterval: 1000,   
        distanceInterval: 2,  
      },
      (pos) => onSample(toSample(pos))
    );
    return { stop: () => sub.remove() };
  } catch (e) {
    onError?.('Could not read your location. Turn on location services and try again.');
    return { stop() {} };
  }
}