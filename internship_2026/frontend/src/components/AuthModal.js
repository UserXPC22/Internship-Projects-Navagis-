import React, { useEffect, useState, useRef } from 'react';
import { Modal, View, Text, TextInput, Pressable, Platform, Animated, Easing } from 'react-native';
import { X, Mail, Lock, User, Eye, EyeOff, CheckCircle2 } from 'lucide-react-native';
import LoadingOverlay from './LoadingOverlay';
import Logo from './Logo';
import { C } from '../theme';

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function AuthField({ icon: Icon, label, right, ...inputProps }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontSize: 11, fontWeight: '800', letterSpacing: 0.6, color: C.brown }}>{label}</Text>
      <View style={{
        flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50, paddingHorizontal: 12,
        backgroundColor: C.cream, borderRadius: 12, borderWidth: 2,
        borderColor: focused ? C.marigold : C.creamDeep,
      }}>
        <Icon size={18} color={C.brown} />
        <TextInput
          {...inputProps}
          placeholderTextColor="#8a8a8a"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{ flex: 1, color: C.ink, fontSize: 15, fontWeight: '600', paddingVertical: 10, outlineStyle: 'none' }}
        />
        {right}
      </View>
    </View>
  );
}

export default function AuthModal({ mode, onSwitch, onClose, onLogin, onSignup }) {
  const isSignup = mode === 'signup';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [error, setError] = useState('');

  
  const scaleAnim = useRef(new Animated.Value(0.85)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setError('');
    setSuccessMsg('');
    Animated.parallel([
      Animated.timing(scaleAnim, { toValue: 1, duration: 250, easing: Easing.out(Easing.back(1.2)), useNativeDriver: false }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: false }),
    ]).start();
  }, [mode]);

  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const h = (e) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [busy, onClose]);

  const submit = async () => {
    if (busy) return;
    const cleanEmail = email.trim();
    if (isSignup && name.trim().length < 2) return setError('Please enter your name.');
    if (!EMAIL_RE.test(cleanEmail)) return setError('Please enter a valid email address.');
    if (isSignup && password.length < 8) return setError('Password must be at least 8 characters.');
    if (!isSignup && !password) return setError('Please enter your password.');
    setError('');
    setBusy(true);

    try {
      if (isSignup) {
        setSuccessMsg('Creating your account...');
        await Promise.all([onSignup(name.trim(), cleanEmail, password), sleep(800)]);
        setSuccessMsg('Signup successful! Welcome aboard \uD83C\uDF89');
        await sleep(700);
      } else {
        await Promise.all([onLogin(cleanEmail, password), sleep(600)]);
      }
    } catch (e) {
      setError(e.message || 'Something went wrong. Please try again.');
      setSuccessMsg('');
      setBusy(false);
    }
  };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => { if (!busy) onClose(); }}>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        
        <Pressable
          onPress={() => { if (!busy) onClose(); }}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(32, 33, 36, 0.55)' }}
        />
        <Animated.View style={{
          width: '100%', maxWidth: 420, backgroundColor: '#ffffff', borderRadius: 24, padding: 28, gap: 16,
          opacity: fadeAnim, transform: [{ scale: scaleAnim }],
          boxShadow: '0 30px 80px rgba(0, 0, 0, 0.35)',
        }}>
          <Pressable onPress={onClose} accessibilityLabel="Close" hitSlop={10} style={{ position: 'absolute', top: 16, right: 16, zIndex: 2 }}>
            <X size={20} color={C.brown} />
          </Pressable>

          <View style={{ alignItems: 'center', gap: 6 }}>
            <Logo size={44} />
            <Text style={{ fontSize: 24, fontWeight: '800', color: C.ink }}>
              {isSignup ? 'Create your account' : 'Welcome back'}
            </Text>
            <Text style={{ fontSize: 13, color: C.brown, textAlign: 'center' }}>
             
            </Text>
          </View>

          {!!successMsg && (
            <View style={{ backgroundColor: 'rgba(47, 133, 90, 0.12)', borderRadius: 10, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <CheckCircle2 size={18} color="#2F855A" />
              <Text style={{ color: '#2F855A', fontSize: 13, fontWeight: '700' }}>{successMsg}</Text>
            </View>
          )}

          {!!error && (
            <View style={{ backgroundColor: 'rgba(197, 48, 48, 0.10)', borderRadius: 10, padding: 10 }}>
              <Text style={{ color: C.red, fontSize: 13, fontWeight: '700' }}>{error}</Text>
            </View>
          )}

          {isSignup && (
            <AuthField
              icon={User} label="FULL NAME" placeholder="Juan Dela Cruz"
              value={name} onChangeText={setName} autoComplete="name" returnKeyType="next"
            />
          )}
          <AuthField
            icon={Mail} label="EMAIL" placeholder="you@example.com"
            value={email} onChangeText={setEmail}
            autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" returnKeyType="next"
          />
          <AuthField
            icon={Lock} label="PASSWORD" placeholder={isSignup ? 'At least 8 characters' : 'Your password'}
            value={password} onChangeText={setPassword}
            secureTextEntry={!showPw} autoCapitalize="none" autoComplete={isSignup ? 'new-password' : 'current-password'}
            onSubmitEditing={submit} returnKeyType="go"
            right={(
              <Pressable onPress={() => setShowPw((s) => !s)} hitSlop={8} accessibilityLabel={showPw ? 'Hide password' : 'Show password'}>
                {showPw ? <EyeOff size={18} color={C.brown} /> : <Eye size={18} color={C.brown} />}
              </Pressable>
            )}
          />

          <Pressable
            onPress={submit}
            disabled={busy}
            style={({ hovered }) => ({
              alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 12,
              backgroundColor: hovered ? '#85101a' : C.red, opacity: busy ? 0.7 : 1,
            })}
          >
            <Text style={{ color: C.cream, fontWeight: '800', fontSize: 15 }}>{isSignup ? 'Create account' : 'Log in'}</Text>
          </Pressable>

          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 }}>
            <Text style={{ fontSize: 13, color: C.brown }}>{isSignup ? 'Already have an account?' : 'New to JeepGO?'}</Text>
            <Pressable onPress={() => onSwitch(isSignup ? 'login' : 'signup')} disabled={busy}>
              <Text style={{ fontSize: 13, fontWeight: '800', color: C.red }}>{isSignup ? 'Log in' : 'Sign up'}</Text>
            </Pressable>
          </View>
        </Animated.View>
        {busy && <LoadingOverlay />}
      </View>
    </Modal>
  );
}