import React, { useState, useEffect } from 'react';
import { StatusBar, View } from 'react-native';
import HomeScreen from './src/screens/HomeScreen';
import MapPickerScreen from './src/screens/MapPickerScreen';
import RouteResultsScreen from './src/screens/RouteResultsScreen';
import ResumeBanner from './src/components/ResumeBanner';
import { AuthProvider } from './src/context/AuthContext';
import { PreferencesProvider } from './src/context/PreferencesContext';
import { loadActiveTrip, clearActiveTrip } from './src/services/tripStorage';

export default function App() {
  const [screen, setScreen] = useState('home'); // 'home' | 'map' | 'results'
  const [preset, setPreset] = useState(null);
  const [searchParams, setSearchParams] = useState({ start: null, destination: null });
  const [savedTrip, setSavedTrip] = useState(null);   // an interrupted trip, if there is one (phones only)
  const [resume, setResume] = useState(null);         // the trip being resumed right now

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.title = 'JeepGo';

      // Updates or creates the favicon link element
      let link = document.querySelector("link[rel~='icon']") || document.createElement('link');
      link.rel = 'icon';
      link.type = 'image/png';
      link.href = '/assets/Logo-red-transparent.png';
      document.getElementsByTagName('head')[0].appendChild(link);
    }
  }, []);

  // Look for an interrupted trip when the app opens, and again each time the home screen shows
  useEffect(() => {
    if (screen !== 'home') return;
    loadActiveTrip().then(setSavedTrip);
  }, [screen]);

  const goToResults = (start, destination) => {
    setResume(null);
    setSearchParams({ start, destination });
    setPreset({ start, dest: destination });
    setScreen('results');
  };

  const resumeTrip = () => {
    if (!savedTrip) return;
    const { start, dest } = savedTrip.meta || {};
    setSearchParams({ start, destination: dest });
    setPreset({ start, dest });
    setResume(savedTrip);
    setSavedTrip(null);
    setScreen('results');
  };

  const discardTrip = () => { clearActiveTrip(); setSavedTrip(null); };

  return (
    <AuthProvider>
      <PreferencesProvider>
      <StatusBar barStyle="dark-content" />
      <View style={{ flex: 1 }}>
        {screen === 'map' ? (
          <MapPickerScreen
            onBack={() => setScreen('home')}
            onDone={(r) => goToResults(r.start, r.dest)}
          />
        ) : screen === 'results' ? (
          <RouteResultsScreen
            key={resume ? 'resume' : 'plan'}
            start={searchParams.start}
            dest={searchParams.destination}
            resume={resume}
            onHome={() => { setResume(null); setScreen('home'); }}
          />
        ) : (
          <>
            <HomeScreen
              preset={preset}
              onChooseMap={() => setScreen('map')}
              onSearch={goToResults}
            />
            {savedTrip && <ResumeBanner saved={savedTrip} onResume={resumeTrip} onDiscard={discardTrip} />}
          </>
        )}
      </View>
      </PreferencesProvider>
    </AuthProvider>
  );
}
