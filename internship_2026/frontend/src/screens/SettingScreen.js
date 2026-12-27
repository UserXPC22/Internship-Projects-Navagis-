import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, Switch, Platform } from 'react-native';
import { Bell, Map, Calculator, User, HelpCircle } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { playAlertSound } from '../services/alertSound';
import { C } from '../theme';

function Section({ title, icon: Icon, children }) {
  return <View style={{ backgroundColor: C.creamLight, borderWidth: 1, borderColor: C.creamDeep, borderRadius: 18, padding: 20, gap: 18 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Icon size={20} color={C.red} />
      <Text style={{ color: C.ink, fontSize: 17, fontWeight: '800' }}>{title}</Text>
    </View>
    {children}
  </View>;
}

function Toggle({ title, description, value, onChange, disabled = false }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, opacity: disabled ? 0.5 : 1 }}>
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={{ color: C.ink, fontSize: 14, fontWeight: '600' }}>{title}</Text>
      <Text style={{ color: C.brown, fontSize: 12, lineHeight: 18 }}>{description}</Text>
    </View>
    <Switch accessibilityLabel={title} value={value} onValueChange={onChange} disabled={disabled}
      trackColor={{ false: C.creamDeep, true: C.green }} thumbColor="#FFFFFF" />
  </View>;
}

function Choices({ label, options, value, onChange, disabled = false }) {
  return <View style={{ gap: 10, opacity: disabled ? 0.5 : 1 }}>
    <Text style={{ color: C.ink, fontSize: 14, fontWeight: '600' }}>{label}</Text>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {options.map(([key, text]) => <Pressable key={key} onPress={() => onChange(key)} disabled={disabled}
        accessibilityRole="radio" accessibilityLabel={text} accessibilityState={{ checked: value === key, disabled }}
        aria-checked={value === key}
        style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', borderRadius: 12,
          borderWidth: 1, borderColor: value === key ? C.red : C.creamDeep,
          backgroundColor: value === key ? C.red : '#FFFFFF' }}>
        <Text style={{ color: value === key ? '#FFFFFF' : C.ink, fontWeight: '600' }}>{text}</Text>
      </Pressable>)}
    </View>
  </View>;
}

export default function SettingsScreen() {
  const { user, openAuth, logout } = useAuth();
  const { preferences, updatePreferences, storageError } = usePreferences();
  const [soundStatus, setSoundStatus] = useState('');
  const toggle = (key) => (value) => updatePreferences({ [key]: value });

  return <ScrollView style={{ flex: 1, backgroundColor: C.cream }} contentContainerStyle={{ padding: 20 }}>
    <View style={{ width: '100%', maxWidth: 720, alignSelf: 'center', gap: 16 }}>
      <View style={{ gap: 6, paddingVertical: 8 }}>
        <Text style={{ fontSize: 28, fontWeight: '800', color: C.ink }}>Settings</Text>
        <Text style={{ color: C.brown, lineHeight: 20 }}>Make JeepGO work for your commute. Preferences are saved on this device.</Text>
        {!!storageError && <Text accessibilityRole="alert" style={{ color: C.red }}>{storageError}</Text>}
      </View>

      <Section title="Map preferences" icon={Map}>
        <Toggle title="Show traffic" description="Display traffic colours on the map. Route estimates are unchanged."
          value={preferences.showTraffic} onChange={toggle('showTraffic')} />
        <Toggle title="Show nearby landmarks" description="Display Google's place labels, including shops, schools and hospitals."
          value={preferences.showLandmarks} onChange={toggle('showLandmarks')} />
        <Toggle title="Follow my location during trips" description="Automatically centre the map when a trip starts. Dragging the map pauses following."
          value={preferences.autoFollow} onChange={toggle('autoFollow')} />
        <Text style={{ color: C.brown, fontSize: 12 }}>Location access is requested when you start a trip; this switch does not grant GPS permission.</Text>
      </Section>

      <Section title="Alert preferences" icon={Bell}>
        <Toggle title="Drop-off reminders" description="Show approaching-stop banners on the active-trip map, not here in Settings."
          value={preferences.alertsEnabled} onChange={toggle('alertsEnabled')} />
        <Choices label="Remind me before each drop-off" options={[[300, '300 m'], [500, '500 m'], [1000, '1 km']]}
          value={preferences.alertDistance} onChange={toggle('alertDistance')} disabled={!preferences.alertsEnabled} />
        <Text style={{ color: C.brown, fontSize: 12 }}>Distance changes apply to the next trip. Reminders need live location updates while the app is open.</Text>
        <Toggle title="Play reminder sound" description={Platform.OS === 'web' ? 'Play a short tone with drop-off reminders. Your browser must allow audio.' : 'Sound is currently available in the web app. Mobile reminders use vibration.'}
          value={preferences.alertSound} onChange={toggle('alertSound')} disabled={!preferences.alertsEnabled || Platform.OS !== 'web'} />
        {Platform.OS === 'web' && <Pressable accessibilityRole="button" disabled={!preferences.alertsEnabled || !preferences.alertSound}
          onPress={async () => setSoundStatus(await playAlertSound() ? 'Test sound played.' : 'Audio is unavailable or blocked by this browser.')}
          style={{ alignSelf: 'flex-start', paddingVertical: 10, opacity: preferences.alertsEnabled && preferences.alertSound ? 1 : 0.4 }}>
          <Text style={{ color: C.red, fontWeight: '700' }}>Test reminder sound</Text>
        </Pressable>}
        {!!soundStatus && <Text accessibilityLiveRegion="polite" style={{ color: C.brown, fontSize: 12 }}>{soundStatus}</Text>}
      </Section>

      <Section title="Fare preference" icon={Calculator}>
        <Choices label="Default passenger category" options={[['regular', 'Regular'], ['student', 'Student'], ['senior', 'Senior'], ['pwd', 'PWD']]}
          value={preferences.passengerType} onChange={toggle('passengerType')} />
        <Text style={{ color: C.brown, fontSize: 12, lineHeight: 18 }}>Used for fare estimates. You can still change the category for an individual trip. This does not verify discount eligibility.</Text>
      </Section>

      <Section title="Quick help" icon={HelpCircle}>
        <Text style={{ color: C.brown, fontSize: 13, lineHeight: 21 }}>Choose a start and destination, select a route, then start your trip to use live guidance. Use the recenter button to follow your location again after moving the map.</Text>
      </Section>

      <Section title="Account" icon={User}>
        <Text style={{ color: C.ink, fontWeight: '700' }}>{user?.full_name || 'Using JeepGO as a guest'}</Text>
        <Text style={{ color: C.brown, fontSize: 13 }}>{user?.email || 'Sign in to save bookmarks and trip history. These preferences also work without an account.'}</Text>
        <Pressable accessibilityRole="button" onPress={user ? logout : () => openAuth('login')}
          style={{ alignSelf: 'flex-start', paddingVertical: 12, paddingHorizontal: 18, borderWidth: 1, borderColor: C.red, borderRadius: 12 }}>
          <Text style={{ color: C.red, fontWeight: '700' }}>{user ? 'Sign out' : 'Sign in'}</Text>
        </Pressable>
      </Section>
    </View>
  </ScrollView>;
}
